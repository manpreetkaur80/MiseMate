import Ingredient from '../../models/Ingredient.js';
import InventoryBatch from '../../models/InventoryBatch.js';
import InventoryTransaction from '../../models/InventoryTransaction.js';
import MenuItem from '../../models/MenuItem.js';
import Order from '../../models/Order.js';
import Recipe from '../../models/Recipe.js';
import WasteRecord from '../../models/WasteRecord.js';
import { ORDER_STATUS } from '../../shared/constants/orderStatus.js';
import { ingredientNeeds, round } from '../../shared/services/inventoryEngine.service.js';
import { badRequest } from '../../shared/utils/http.js';
import { addDays, dayKey, startOfDay } from '../../shared/utils/dates.js';
import * as calc from './calc.js';
import { DisposalLog, StaffWasteReport } from './models.js';

const pick = (value, allowed, fallback) => (allowed.includes(Number(value)) ? Number(value) : fallback);

/** Latest known purchase price and latest supplier of each ingredient. */
async function lastPurchases(ingredientIds) {
  const batches = await InventoryBatch.find({ ingredientId: { $in: ingredientIds } }).sort({ receivedAt: -1, _id: -1 }).lean();
  const out = new Map();
  for (const b of batches) {
    const id = String(b.ingredientId);
    const row = out.get(id) ?? { price: null, supplier: '' };
    if (row.price == null && b.purchaseCostPerUnit != null) row.price = b.purchaseCostPerUnit;
    // Stock-count corrections are saved with supplier "Adjustment", which is not a supplier.
    if (!row.supplier && b.supplier && b.supplier !== 'Adjustment') row.supplier = b.supplier;
    out.set(id, row);
  }
  return out;
}

/** Ingredient use per day, from SERVED orders of the last 28 full days. */
async function salesHistory(today) {
  const from = addDays(today, -calc.HISTORY_DAYS);
  const [orders, first, activeIds] = await Promise.all([
    Order.find({ status: ORDER_STATUS.SERVED, createdAt: { $gte: startOfDay(from), $lt: startOfDay(today) } }).lean(),
    Order.findOne({ status: ORDER_STATUS.SERVED }).sort({ createdAt: 1 }).lean(),
    MenuItem.find({ isActive: true }).distinct('_id'),
  ]);
  const active = new Set(activeIds.map(String));
  const recipes = new Map((await Recipe.find().lean()).map((r) => [String(r.menuItemId), r.ingredients]));
  const usage = new Map();
  for (const order of orders) {
    const key = dayKey(order.createdAt);
    const used = usage.get(key) ?? new Map();
    usage.set(key, used);
    for (const item of order.items) {
      if (!active.has(String(item.menuItemId))) continue;
      for (const line of recipes.get(String(item.menuItemId)) ?? []) {
        const id = String(line.ingredientId);
        used.set(id, (used.get(id) ?? 0) + line.quantityPerItem * item.quantity);
      }
    }
  }
  return {
    usage,
    days: calc.coveredDays(today, first ? dayKey(first.createdAt) : null),
    daysWithSales: usage.size,
    hasDemoData: orders.some((o) => o.isDemo),
  };
}

/** Cost of stock used by orders, net of cancelled orders put back. */
async function consumedCost(from, to) {
  const [row] = await InventoryTransaction.aggregate([
    { $match: { type: { $in: ['CONSUMPTION', 'REVERSAL'] }, unitCost: { $ne: null }, createdAt: { $gte: from, $lt: to } } },
    { $group: { _id: null, value: { $sum: { $multiply: ['$quantity', '$unitCost'] } } } },
  ]);
  return row ? round(-row.value) : 0;
}

export async function overview(query = {}) {
  const days = pick(query.days, [7, 30, 90], 30);
  const cover = pick(query.cover, [1, 3, 7], 3);
  const buffer = pick(query.buffer, [0, 10, 20, 30], 10);
  const today = dayKey();
  const from = startOfDay(addDays(today, -(days - 1)));
  const previousFrom = startOfDay(addDays(today, -(2 * days - 1)));
  const end = startOfDay(addDays(today, 1));

  const [history, ingredients, batches, records, previousRecords, consumed, previousConsumed, dishes, recipes] = await Promise.all([
    salesHistory(today),
    Ingredient.find().sort({ name: 1 }).lean(),
    InventoryBatch.find({ quantityRemaining: { $gt: 0 } }).lean(),
    WasteRecord.find({ createdAt: { $gte: from, $lt: end } }).lean(),
    WasteRecord.find({ createdAt: { $gte: previousFrom, $lt: from } }).lean(),
    consumedCost(from, end),
    consumedCost(previousFrom, from),
    MenuItem.find({ isActive: true }).sort({ name: 1 }).lean(),
    Recipe.find().lean(),
  ]);
  const enoughData = history.daysWithSales >= calc.MIN_DAYS_WITH_SALES;
  const last = await lastPurchases(ingredients.map((i) => i._id));
  const dishName = new Map(dishes.map((d) => [String(d._id), d.name]));
  const demandFor = (id, length) => Array.from({ length }, (_, i) => calc.dailyDemand(id, addDays(today, i), history.days, history.usage));

  const purchases = [];
  const alerts = [];
  const unused = [];
  for (const ing of ingredients) {
    const id = String(ing._id);
    const own = batches.filter((b) => String(b.ingredientId) === id);
    const plan = calc.purchasePlan({
      batches: own, demand: demandFor(id, cover), today, unit: ing.unit,
      reorderLevel: ing.reorderLevel, bufferPercent: buffer, enoughData,
    });
    if (plan.buy > 0) {
      const { price = null, supplier = '' } = last.get(id) ?? {};
      purchases.push({
        ingredientId: id, name: ing.name, unit: ing.unit, ...plan,
        cost: price == null ? null : round(plan.buy * price), supplier,
      });
    }

    const usedIn = recipes.filter((r) => r.ingredients.some((l) => String(l.ingredientId) === id))
      .map((r) => dishName.get(String(r.menuItemId))).filter(Boolean).sort();
    for (const b of own) {
      const level = calc.expiryLevel(b.expiryDate, today);
      if (!level) continue;
      alerts.push({
        batchId: String(b._id), name: ing.name, unit: ing.unit, quantity: b.quantityRemaining, level, expiryDate: b.expiryDate,
        value: b.purchaseCostPerUnit == null ? null : round(b.quantityRemaining * b.purchaseCostPerUnit), dishes: usedIn,
      });
    }
    if (enoughData) {
      // Six days covers every batch in the "within 5 days" warning window.
      const left = calc.simulate(own, demandFor(id, 6), today).stock
        .filter((b) => ['TODAY', 'WITHIN_2', 'WITHIN_5'].includes(calc.expiryLevel(b.expiryDate, today)))
        .reduce((s, b) => s + b.left, 0);
      if (round(left) > 0) unused.push({ name: ing.name, unit: ing.unit, quantity: round(left) });
    }
  }
  alerts.sort((a, b) => a.expiryDate - b.expiryDate || a.name.localeCompare(b.name));

  const summary = calc.summarize({ records, consumed, previousRecords, previousConsumed });
  const withRecipe = new Set(recipes.filter((r) => r.ingredients.length).map((r) => String(r.menuItemId)));
  const missingRecipes = dishes.filter((d) => !withRecipe.has(String(d._id))).map((d) => d.name);
  return {
    days, cover, buffer, summary, alerts, purchases,
    advice: calc.advise({ alerts, unused, summary, missingRecipes, days }),
    enoughData, daysWithSales: history.daysWithSales, hasDemoData: history.hasDemoData,
  };
}

// ---------- Staff reports ----------
export const dishList = async () =>
  (await MenuItem.find({ isActive: true }).sort({ name: 1 }).lean()).map((d) => ({ id: String(d._id), name: d.name }));

async function estimate(menuItemId, portions) {
  const { needs } = await ingredientNeeds([{ menuItemId, quantity: portions }]);
  const last = await lastPurchases([...needs.keys()]);
  let cost = 0;
  let known = 0;
  for (const [id, qty] of needs) {
    const price = last.get(id)?.price;
    if (price == null) continue;
    cost += qty * price;
    known += 1;
  }
  return known ? { estimatedCost: round(cost), costIsPartial: known < needs.size } : {};
}

/** Creates once per (user, requestId). A repeat returns the first record. */
async function createOnce(Model, createdBy, requestId, build) {
  const key = { createdBy, requestId };
  const previous = await Model.findOne(key);
  if (previous) return previous;
  try {
    return await Model.create({ ...(await build()), ...key });
  } catch (err) {
    if (err.code === 11000) return Model.findOne(key);
    throw err;
  }
}

// Staff never receive cost figures: those are Admin data.
const forStaff = (r) => ({
  id: String(r._id), createdAt: r.createdAt, type: r.type, itemName: r.itemName,
  quantity: r.quantity, unit: r.unit, note: r.note ?? '',
});

export async function createReport({ requestId, menuItemId, ...data }, user) {
  const record = await createOnce(StaffWasteReport, user._id, requestId, async () => {
    if (!menuItemId) return { ...data, role: user.role };
    const dish = await MenuItem.findOne({ _id: menuItemId, isActive: true }).lean();
    if (!dish) throw badRequest('That dish is not on the menu');
    const cost = data.unit === 'portions' ? await estimate(menuItemId, data.quantity) : {};
    return { ...data, ...cost, menuItemId, itemName: dish.name, role: user.role };
  });
  return forStaff(record);
}

export const myReports = async (user) =>
  (await StaffWasteReport.find({ createdBy: user._id }).sort({ createdAt: -1 }).limit(20).lean()).map(forStaff);

export const allReports = () =>
  StaffWasteReport.find().sort({ createdAt: -1 }).limit(500).populate('createdBy', 'name').lean();

// ---------- Donation and disposal ----------
export const listDisposals = () =>
  DisposalLog.find().sort({ createdAt: -1 }).limit(500).populate('createdBy', 'name').lean();

export const createDisposal = ({ requestId, ...data }, user) =>
  createOnce(DisposalLog, user._id, requestId, () => data);
