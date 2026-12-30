// The only code allowed to change stock. Every change writes an InventoryTransaction.
import mongoose from 'mongoose';
import Ingredient from '../../models/Ingredient.js';
import InventoryBatch from '../../models/InventoryBatch.js';
import InventoryTransaction from '../../models/InventoryTransaction.js';
import Recipe from '../../models/Recipe.js';
import { badRequest, conflict } from '../utils/http.js';
import { dayKey, startOfDay } from '../utils/dates.js';

export const round = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;

export const usableBatchFilter = () => ({
  quantityRemaining: { $gt: 0 },
  $or: [{ expiryDate: null }, { expiryDate: { $gte: startOfDay(dayKey()) } }],
});

export const runInTransaction = (fn) => mongoose.connection.transaction(fn);

/**
 * Remove stock, earliest expiry first. Call inside runInTransaction.
 * With batchId, only that batch is used (it may be expired).
 */
export async function removeStock({ ingredientId, quantity, type, referenceType, referenceId, key, userId, batchId, note, session }) {
  const ingredient = await Ingredient.findById(ingredientId).session(session);
  if (!ingredient) throw badRequest('Ingredient not found');

  const filter = batchId
    ? { _id: batchId, ingredientId, quantityRemaining: { $gt: 0 } }
    : { ingredientId, ...usableBatchFilter() };
  const batches = await InventoryBatch.find(filter).session(session);
  const far = 8.64e15;
  batches.sort((a, b) => (a.expiryDate?.getTime() ?? far) - (b.expiryDate?.getTime() ?? far) || a.receivedAt - b.receivedAt);

  const available = round(batches.reduce((s, b) => s + b.quantityRemaining, 0));
  if (available < quantity) {
    throw conflict(`Not enough ${ingredient.name}: ${available} ${ingredient.unit} available, ${quantity} needed`);
  }

  let left = quantity;
  let cost = 0;
  let uncosted = 0;
  for (const batch of batches) {
    if (left <= 0) break;
    const take = Math.min(batch.quantityRemaining, left);
    batch.quantityRemaining = round(batch.quantityRemaining - take);
    await batch.save({ session });
    if (batch.purchaseCostPerUnit == null) uncosted += take;
    else cost += take * batch.purchaseCostPerUnit;
    await InventoryTransaction.create([{
      ingredientId, batchId: batch._id, type, quantity: -take, unit: ingredient.unit,
      unitCost: batch.purchaseCostPerUnit, referenceType, referenceId, note, createdBy: userId,
      idempotencyKey: `${key}:${batch._id}`,
    }], { session });
    left = round(left - take);
  }
  return { cost: round(cost), uncosted: round(uncosted), unit: ingredient.unit };
}

/** Sum of ingredient needs for [{ menuItemId, quantity }]. Dishes without a recipe are reported. */
export async function ingredientNeeds(items, session = null) {
  const recipes = await Recipe.find({ menuItemId: { $in: items.map((i) => i.menuItemId) } }).session(session);
  const byItem = new Map(recipes.map((r) => [String(r.menuItemId), r]));
  const needs = new Map();
  const missing = [];
  for (const item of items) {
    const recipe = byItem.get(String(item.menuItemId));
    if (!recipe) { missing.push(String(item.menuItemId)); continue; }
    for (const line of recipe.ingredients) {
      const id = String(line.ingredientId);
      needs.set(id, round((needs.get(id) || 0) + line.quantityPerItem * item.quantity));
    }
  }
  return { needs, missing };
}

/**
 * Team policy: stock is consumed ONCE, when an order becomes ACCEPTED.
 * The waiter module calls consumeForOrder(order) when sending to the kitchen.
 */
export async function consumeForOrder(order, userId) {
  return runInTransaction(async (session) => {
    const done = await InventoryTransaction.exists({ referenceType: 'ORDER', referenceId: String(order._id) }).session(session);
    if (done) return { skipped: true };
    const { needs, missing } = await ingredientNeeds(order.items, session);
    for (const [ingredientId, quantity] of needs) {
      if (quantity <= 0) continue;
      await removeStock({
        ingredientId, quantity, type: 'CONSUMPTION', referenceType: 'ORDER',
        referenceId: String(order._id), key: `order:${order._id}:${ingredientId}`, userId, session,
      });
    }
    return { skipped: false, missing };
  });
}

/** Put stock back once, for an order cancelled before preparation started. */
export async function reverseForOrder(orderId, userId) {
  return runInTransaction(async (session) => {
    const rows = await InventoryTransaction.find({ referenceType: 'ORDER', referenceId: String(orderId), type: 'CONSUMPTION' }).session(session);
    let reversed = 0;
    for (const row of rows) {
      const key = `reversal:${row._id}`;
      if (await InventoryTransaction.exists({ idempotencyKey: key }).session(session)) continue;
      await InventoryBatch.updateOne({ _id: row.batchId }, { $inc: { quantityRemaining: -row.quantity } }, { session });
      await InventoryTransaction.create([{
        ingredientId: row.ingredientId, batchId: row.batchId, type: 'REVERSAL', quantity: -row.quantity,
        unit: row.unit, unitCost: row.unitCost, referenceType: 'ORDER', referenceId: String(orderId),
        createdBy: userId, idempotencyKey: key,
      }], { session });
      reversed += 1;
    }
    return { reversed };
  });
}
