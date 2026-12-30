// Auto sold out: worked out from stock each time, never saved. Restocking brings a dish back by itself,
// and the Admin's own "available" switch is never overwritten.
import Ingredient from '../../models/Ingredient.js';
import InventoryBatch from '../../models/InventoryBatch.js';
import { ingredientNeeds, round, usableBatchFilter } from './inventoryEngine.service.js';

async function usableStock(ingredientIds) {
  const batches = await InventoryBatch.find({ ingredientId: { $in: ingredientIds }, ...usableBatchFilter() }).lean();
  const stock = new Map();
  for (const b of batches) stock.set(String(b.ingredientId), round((stock.get(String(b.ingredientId)) || 0) + b.quantityRemaining));
  return stock;
}

/** Ids of dishes whose recipe cannot make even one portion. Dishes without a recipe are never listed. */
export async function soldOutIds(menuItemIds) {
  const needs = await Promise.all(menuItemIds.map((id) => ingredientNeeds([{ menuItemId: id, quantity: 1 }])));
  const stock = await usableStock([...new Set(needs.flatMap((n) => [...n.needs.keys()]))]);
  return new Set(menuItemIds.filter((id, i) => [...needs[i].needs].some(([ing, qty]) => qty > (stock.get(ing) || 0))).map(String));
}

/** Name of the first ingredient that cannot cover the whole order, or null. */
export async function shortIngredient(lines) {
  const { needs } = await ingredientNeeds(lines);
  const stock = await usableStock([...needs.keys()]);
  const short = [...needs].find(([ing, qty]) => qty > (stock.get(ing) || 0));
  if (!short) return null;
  const ingredient = await Ingredient.findById(short[0]).lean();
  return ingredient?.name || 'an ingredient';
}
