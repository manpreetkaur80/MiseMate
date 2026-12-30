import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import Restaurant from '../../models/Restaurant.js';
import Table from '../../models/Table.js';
import User from '../../models/User.js';
import MenuCategory from '../../models/MenuCategory.js';
import MenuItem from '../../models/MenuItem.js';
import Order from '../../models/Order.js';
import Payment from '../../models/Payment.js';
import Bill from '../../models/Bill.js';
import Ingredient from '../../models/Ingredient.js';
import InventoryBatch from '../../models/InventoryBatch.js';
import InventoryTransaction from '../../models/InventoryTransaction.js';
import Recipe from '../../models/Recipe.js';
import WasteRecord from '../../models/WasteRecord.js';
import Review from '../../models/Review.js';
import { soldOutIds } from '../../shared/services/soldOut.service.js';
import { ORDER_STATUS } from '../../shared/constants/orderStatus.js';
import { PAYMENT_STATUS } from '../../shared/constants/paymentStatus.js';
import { TABLE_STATUS } from '../../shared/constants/tableStatus.js';
import { env } from '../../config/env.js';
import { badRequest, conflict, notFoundError } from '../../shared/utils/http.js';
import { addDays, dayKey, startOfDay } from '../../shared/utils/dates.js';
import { removeStock, round, runInTransaction } from '../../shared/services/inventoryEngine.service.js';
import { emit } from '../../shared/services/socket.service.js';
import { forecast } from './analytics/demandForecast.service.js';
import { wasteSummary } from './analytics/wasteTracker.service.js';

const found = (doc, what) => { if (!doc) throw notFoundError(`${what} not found`); return doc; };
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || crypto.randomUUID();

/** Single-restaurant MVP: create the settings record on first use. */
export async function getRestaurant() {
  return (await Restaurant.findOne()) ?? Restaurant.create({ name: 'My Restaurant' });
}

export async function updateRestaurant({ email, mapLink, instagram, facebook, youtube, x, whatsapp, ...data }) {
  if (data.taxPercent > 100) throw badRequest('Tax cannot exceed 100%');
  const restaurant = await getRestaurant();
  restaurant.set(data);
  if (email !== undefined) restaurant.set('contactDetails.email', email);
  if (mapLink !== undefined) restaurant.set('contactDetails.mapLink', mapLink);
  for (const [key, value] of Object.entries({ instagram, facebook, youtube, x, whatsapp })) {
    if (value !== undefined) restaurant.set(`socialLinks.${key}`, value);
  }
  return restaurant.save();
}

// ---------- Categories and menu ----------
export const listCategories = () => MenuCategory.find().sort({ sortOrder: 1, name: 1 });

export async function createCategory(data) {
  const { _id } = await getRestaurant();
  return MenuCategory.create({ ...data, slug: slugify(data.name), restaurantId: _id });
}

export async function updateCategory(id, data) {
  if (data.name) data.slug = slugify(data.name);
  return found(await MenuCategory.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }), 'Category');
}

export async function listMenu() {
  const items = await MenuItem.find().populate('categoryId', 'name').sort({ isActive: -1, name: 1 }).lean();
  const soldOut = await soldOutIds(items.map((i) => i._id));
  return items.map((i) => ({ ...i, soldOut: soldOut.has(String(i._id)) }));
}

// ---------- Reviews ----------
export const listReviews = () => Review.find().sort({ createdAt: -1 }).limit(200).populate('orderId', 'orderNumber');
export async function updateReview(id, data) {
  return found(await Review.findByIdAndUpdate(id, data, { returnDocument: 'after' }), 'Review');
}

export async function createMenuItem(data) {
  found(await MenuCategory.findById(data.categoryId), 'Category');
  const { _id } = await getRestaurant();
  return MenuItem.create({ ...data, slug: slugify(data.name), restaurantId: _id });
}

export async function updateMenuItem(id, data) {
  if (data.categoryId) found(await MenuCategory.findById(data.categoryId), 'Category');
  if (data.name) data.slug = slugify(data.name);
  return found(await MenuItem.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }), 'Menu item');
}

/** Deactivate, never delete: past orders still refer to the item. */
export const deactivateMenuItem = (id) => updateMenuItem(id, { isActive: false, isAvailable: false });

// ---------- Inventory ----------
export async function listInventory() {
  const [ingredients, batches] = await Promise.all([
    Ingredient.find().sort({ name: 1 }).lean(),
    InventoryBatch.find({ quantityRemaining: { $gt: 0 } }).sort({ expiryDate: 1, receivedAt: 1 }).lean(),
  ]);
  const today = startOfDay(dayKey());
  return ingredients.map((ing) => {
    const own = batches
      .filter((b) => String(b.ingredientId) === String(ing._id))
      .map((b) => ({ ...b, isExpired: Boolean(b.expiryDate && b.expiryDate < today) }));
    const sum = (list) => round(list.reduce((s, b) => s + b.quantityRemaining, 0));
    const usable = sum(own.filter((b) => !b.isExpired));
    return { ...ing, usable, expired: sum(own.filter((b) => b.isExpired)), isLow: usable <= ing.reorderLevel, batches: own };
  });
}

export const createIngredient = (data) => Ingredient.create(data);

export async function updateIngredient(id, data) {
  const ingredient = found(await Ingredient.findById(id), 'Ingredient');
  if (data.unit && data.unit !== ingredient.unit) {
    const used = (await InventoryBatch.exists({ ingredientId: id })) || (await Recipe.exists({ 'ingredients.ingredientId': id }));
    if (used) throw conflict('The unit cannot change once stock or recipes use this ingredient');
  }
  ingredient.set(data);
  return ingredient.save();
}

/** requestId makes a double click or retry harmless. */
async function alreadyRecorded(key, session) {
  return InventoryTransaction.findOne({ idempotencyKey: key }).session(session);
}

export async function createBatch({ quantity, requestId, ...data }, userId) {
  const key = `purchase:${requestId}`;
  const batch = await runInTransaction(async (session) => {
    const previous = await alreadyRecorded(key, session);
    if (previous) return InventoryBatch.findById(previous.batchId).session(session);
    const ingredient = found(await Ingredient.findById(data.ingredientId).session(session), 'Ingredient');
    const [created] = await InventoryBatch.create([{ ...data, quantityReceived: quantity, quantityRemaining: quantity }], { session });
    await InventoryTransaction.create([{
      ingredientId: ingredient._id, batchId: created._id, type: 'PURCHASE', quantity, unit: ingredient.unit,
      unitCost: created.purchaseCostPerUnit, referenceType: 'BATCH', referenceId: String(created._id),
      idempotencyKey: key, createdBy: userId,
    }], { session });
    return created;
  });
  emit('inventory:updated', { ingredientId: data.ingredientId });
  return batch;
}

export async function createAdjustment({ ingredientId, batchId, quantity, note, requestId }, userId) {
  const key = `adjust:${requestId}`;
  await runInTransaction(async (session) => {
    if (await InventoryTransaction.exists({ idempotencyKey: { $regex: `^${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(:|$)` } }).session(session)) return;
    const ingredient = found(await Ingredient.findById(ingredientId).session(session), 'Ingredient');
    if (quantity < 0) {
      await removeStock({
        ingredientId, batchId, quantity: -quantity, type: 'ADJUSTMENT', referenceType: 'ADJUSTMENT',
        referenceId: requestId, key, note, userId, session,
      });
      return;
    }
    // Added stock: cost is unknown unless it goes back into an existing batch.
    let batch;
    if (batchId) {
      batch = found(await InventoryBatch.findOne({ _id: batchId, ingredientId }).session(session), 'Batch');
      batch.quantityRemaining = round(batch.quantityRemaining + quantity);
      await batch.save({ session });
    } else {
      [batch] = await InventoryBatch.create([{ ingredientId, quantityReceived: quantity, quantityRemaining: quantity, supplier: 'Adjustment' }], { session });
    }
    await InventoryTransaction.create([{
      ingredientId, batchId: batch._id, type: 'ADJUSTMENT', quantity, unit: ingredient.unit,
      unitCost: batch.purchaseCostPerUnit, referenceType: 'ADJUSTMENT', referenceId: requestId,
      note, idempotencyKey: key, createdBy: userId,
    }], { session });
  });
  emit('inventory:updated', { ingredientId });
}

export const listTransactions = () =>
  InventoryTransaction.find().sort({ createdAt: -1 }).limit(200)
    .populate('ingredientId', 'name').populate('createdBy', 'name');

// ---------- Recipes ----------
export const listRecipes = () =>
  Recipe.find().populate('menuItemId', 'name').populate('ingredients.ingredientId', 'name unit');

async function assertIngredients(lines) {
  const count = await Ingredient.countDocuments({ _id: { $in: lines.map((l) => l.ingredientId) } });
  if (count !== lines.length) throw badRequest('An ingredient in the recipe does not exist');
}

export async function createRecipe(data) {
  found(await MenuItem.findById(data.menuItemId), 'Menu item');
  await assertIngredients(data.ingredients);
  return Recipe.create(data);
}

export async function updateRecipe(id, data) {
  await assertIngredients(data.ingredients);
  return found(await Recipe.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }), 'Recipe');
}

// ---------- Waste ----------
export const listWaste = () =>
  WasteRecord.find().sort({ createdAt: -1 }).limit(200)
    .populate('ingredientId', 'name').populate('menuItemId', 'name').populate('recordedBy', 'name');

export async function createWaste(data, userId) {
  const { ingredientId, menuItemId, batchId, quantity, unit, reason, note, requestId } = data;
  const removeFromStock = data.removeFromStock ?? true;

  const record = await runInTransaction(async (session) => {
    const previous = await WasteRecord.findOne({ requestId }).session(session);
    if (previous) return previous;

    // Lines of ingredient stock this waste represents.
    let lines;
    let recordUnit;
    if (ingredientId) {
      const ingredient = found(await Ingredient.findById(ingredientId).session(session), 'Ingredient');
      if (unit && unit !== ingredient.unit) throw badRequest(`${ingredient.name} is measured in ${ingredient.unit}`);
      recordUnit = ingredient.unit;
      lines = [{ ingredientId, quantity }];
    } else {
      found(await MenuItem.findById(menuItemId).session(session), 'Menu item');
      const recipe = await Recipe.findOne({ menuItemId }).session(session);
      if (!recipe && removeFromStock) throw badRequest('This dish has no recipe. Add one, or untick "Remove from stock".');
      recordUnit = 'pieces';
      lines = (recipe?.ingredients ?? []).map((l) => ({ ingredientId: String(l.ingredientId), quantity: round(l.quantityPerItem * quantity) }));
    }

    let cost = 0;
    let uncosted = 0;
    for (const line of lines) {
      if (removeFromStock) {
        const result = await removeStock({
          ...line, batchId, type: 'WASTE', referenceType: 'WASTE', referenceId: requestId,
          key: `waste:${requestId}:${line.ingredientId}`, userId, session,
        });
        cost += result.cost;
        uncosted += result.uncosted;
      } else {
        // Stock already left (e.g. consumed by an order): estimate from the latest recorded cost.
        const latest = await InventoryBatch.findOne(batchId ? { _id: batchId, ingredientId: line.ingredientId } : { ingredientId: line.ingredientId, purchaseCostPerUnit: { $ne: null } })
          .sort({ receivedAt: -1 }).session(session);
        if (latest?.purchaseCostPerUnit == null) uncosted += line.quantity;
        else cost += line.quantity * latest.purchaseCostPerUnit;
      }
    }
    const nothingKnown = !lines.length || (cost === 0 && uncosted > 0);
    const [created] = await WasteRecord.create([{
      ingredientId, menuItemId, batchId, quantity, unit: recordUnit, reason, note, requestId,
      removedFromStock: removeFromStock,
      estimatedCost: nothingKnown ? null : round(cost),
      costIsPartial: !nothingKnown && uncosted > 0,
      recordedBy: userId,
    }], { session });
    return created;
  });
  emit('waste:recorded', { id: record._id });
  return record;
}

// ---------- Tables ----------
export const listTables = () => Table.find().sort({ tableNumber: 1 });

export async function createTable(data) {
  const { _id } = await getRestaurant();
  return Table.create({ ...data, restaurantId: _id, qrToken: crypto.randomBytes(16).toString('hex') });
}

export async function updateTable(id, data) {
  return found(await Table.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }), 'Table');
}

// ---------- Staff ----------
export const listStaff = () => User.find().sort({ role: 1, name: 1 });

export async function createStaff({ password, ...data }) {
  const user = await User.create({ ...data, passwordHash: await bcrypt.hash(password, 12) });
  const { passwordHash, ...safe } = user.toObject();
  return safe;
}

export async function updateStaff(id, { password, ...data }, currentUserId) {
  if (String(id) === String(currentUserId) && (data.isActive === false || (data.role && data.role !== 'ADMIN'))) {
    throw badRequest('You cannot disable or demote your own account');
  }
  if (password) data.passwordHash = await bcrypt.hash(password, 12);
  return found(await User.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }), 'Staff member');
}

// ---------- Orders, dashboard, reports ----------
export function listOrders({ status, from, to } = {}) {
  const filter = {};
  if (Object.values(ORDER_STATUS).includes(status)) filter.status = status;
  const valid = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  if (valid(from)) filter.createdAt = { $gte: startOfDay(from) };
  if (valid(to)) filter.createdAt = { ...filter.createdAt, $lt: startOfDay(addDays(to, 1)) };
  return Order.find(filter).sort({ createdAt: -1 }).limit(300).populate('tableId', 'tableNumber');
}

const paidSince = (since) => [
  { $match: { status: PAYMENT_STATUS.PAID, createdAt: { $gte: since } } },
  { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: env.timezone } }, revenue: { $sum: '$amount' }, payments: { $sum: 1 } } },
  { $sort: { _id: 1 } },
];

const bestSellers = (since, limit = 5) => Order.aggregate([
  { $match: { status: ORDER_STATUS.SERVED, createdAt: { $gte: since } } },
  { $unwind: '$items' },
  { $group: { _id: '$items.menuItemId', name: { $last: '$items.name' }, quantity: { $sum: '$items.quantity' }, sales: { $sum: { $multiply: ['$items.quantity', '$items.unitPrice'] } } } },
  { $sort: { quantity: -1, name: 1 } },
  { $limit: limit },
]);

export async function dashboard() {
  const today = startOfDay(dayKey());
  const week = startOfDay(addDays(dayKey(), -6));
  const [todaysOrders, revenue, occupiedTables, totalTables, pendingOrders, inventory, recentWaste, sellers, demand, demo] = await Promise.all([
    Order.countDocuments({ createdAt: { $gte: today }, status: { $ne: ORDER_STATUS.CANCELLED } }),
    Payment.aggregate(paidSince(today)),
    Table.countDocuments({ status: TABLE_STATUS.OCCUPIED }),
    Table.countDocuments(),
    Order.countDocuments({ status: { $in: ['PLACED', 'ACCEPTED', 'PREPARING', 'READY'] } }),
    listInventory(),
    WasteRecord.find().sort({ createdAt: -1 }).limit(5).populate('ingredientId', 'name').populate('menuItemId', 'name'),
    bestSellers(startOfDay(addDays(dayKey(), -29))),
    forecast({ window: 14, horizon: 7 }),
    Order.exists({ isDemo: true }),
  ]);
  const waste = await wasteSummary({ since: week });
  return {
    todaysOrders,
    todaysRevenue: round(revenue.reduce((s, r) => s + r.revenue, 0)),
    occupiedTables, totalTables, pendingOrders,
    lowStock: inventory.filter((i) => i.isLow).map(({ _id, name, unit, usable, reorderLevel }) => ({ _id, name, unit, usable, reorderLevel })),
    recentWaste, weekWasteCost: waste.totalCost,
    bestSellers: sellers,
    forecast: { enoughData: demand.enoughData, horizonDays: demand.horizonDays, shortages: demand.ingredients.filter((i) => i.shortage > 0) },
    hasDemoData: Boolean(demo),
  };
}

export async function reports({ days } = {}) {
  const n = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
  const since = startOfDay(addDays(dayKey(), -(n - 1)));
  const [daily, sellers, statusCounts, methods, unpaid, demo] = await Promise.all([
    Payment.aggregate(paidSince(since)),
    bestSellers(since, 10),
    Order.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Payment.aggregate([{ $match: { status: PAYMENT_STATUS.PAID, createdAt: { $gte: since } } }, { $group: { _id: '$method', amount: { $sum: '$amount' } } }]),
    Bill.countDocuments({ paymentStatus: PAYMENT_STATUS.UNPAID }),
    Order.exists({ isDemo: true, createdAt: { $gte: since } }),
  ]);
  return {
    days: n, daily, bestSellers: sellers, statusCounts, methods, unpaidBills: unpaid,
    totalRevenue: round(daily.reduce((s, d) => s + d.revenue, 0)),
    hasDemoData: Boolean(demo),
  };
}
