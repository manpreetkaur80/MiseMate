// Moving-average baseline. No machine learning; every number is traceable.
import Order from '../../../models/Order.js';
import MenuItem from '../../../models/MenuItem.js';
import Ingredient from '../../../models/Ingredient.js';
import InventoryBatch from '../../../models/InventoryBatch.js';
import { ORDER_STATUS } from '../../../shared/constants/orderStatus.js';
import { ingredientNeeds, round, usableBatchFilter } from '../../../shared/services/inventoryEngine.service.js';
import { addDays, dayKey, startOfDay } from '../../../shared/utils/dates.js';

export const MIN_DAYS_WITH_SALES = 3;

export async function forecast({ window = 14, horizon = 7 } = {}) {
  const windowDays = [7, 14, 30].includes(Number(window)) ? Number(window) : 14;
  const horizonDays = [1, 3, 7].includes(Number(horizon)) ? Number(horizon) : 7;
  const today = dayKey();
  const windowStart = addDays(today, -windowDays);

  // Complete days only: today is excluded. Only SERVED orders count as sales.
  const [orders, first] = await Promise.all([
    Order.find({ status: ORDER_STATUS.SERVED, createdAt: { $gte: startOfDay(windowStart), $lt: startOfDay(today) } }).lean(),
    Order.findOne({ status: ORDER_STATUS.SERVED }).sort({ createdAt: 1 }).lean(),
  ]);

  // Average over days since trading began, so a new restaurant is not diluted by empty days.
  let daysCovered = 0;
  if (first) {
    const from = dayKey(first.createdAt) > windowStart ? dayKey(first.createdAt) : windowStart;
    daysCovered = Math.max(0, Math.round((Date.parse(today) - Date.parse(from)) / 86400000));
  }
  const daysWithSales = new Set(orders.map((o) => dayKey(o.createdAt))).size;

  const base = {
    windowDays, horizonDays, daysCovered, daysWithSales,
    ordersUsed: orders.length,
    periodStart: today, periodEnd: addDays(today, horizonDays - 1),
    method: `Average daily quantity of SERVED orders over the last ${daysCovered} full day(s), multiplied by ${horizonDays}.`,
    hasDemoData: orders.some((o) => o.isDemo),
    enoughData: daysWithSales >= MIN_DAYS_WITH_SALES,
    minDaysWithSales: MIN_DAYS_WITH_SALES,
    dishes: [], ingredients: [], dishesWithoutRecipe: [],
  };
  if (!base.enoughData) return base;

  const sold = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      const id = String(item.menuItemId);
      const row = sold.get(id) ?? { menuItemId: id, name: item.name, sold: 0 };
      row.sold += item.quantity;
      sold.set(id, row);
    }
  }
  // Dishes removed from the menu will not sell again.
  const active = new Set((await MenuItem.find({ isActive: true }).distinct('_id')).map(String));
  base.dishes = [...sold.values()]
    .filter((d) => active.has(d.menuItemId))
    .map((d) => ({ ...d, predicted: Math.ceil(round((d.sold / daysCovered) * horizonDays)) }))
    .sort((a, b) => b.predicted - a.predicted);

  const { needs, missing } = await ingredientNeeds(base.dishes.map((d) => ({ menuItemId: d.menuItemId, quantity: d.predicted })));
  base.dishesWithoutRecipe = base.dishes.filter((d) => missing.includes(d.menuItemId)).map((d) => d.name);

  const [ingredients, batches] = await Promise.all([
    Ingredient.find({ _id: { $in: [...needs.keys()] } }).lean(),
    InventoryBatch.find(usableBatchFilter()).lean(),
  ]);
  base.ingredients = ingredients.map((ing) => {
    const id = String(ing._id);
    const required = needs.get(id);
    const stock = round(batches.filter((b) => String(b.ingredientId) === id).reduce((s, b) => s + b.quantityRemaining, 0));
    return {
      ingredientId: id, name: ing.name, unit: ing.unit, required, stock,
      reorderLevel: ing.reorderLevel,
      balance: round(stock - required),
      shortage: round(Math.max(0, required - stock)),
      // Buy enough to cover demand and still hold the reorder level afterwards.
      suggestedPurchase: round(Math.max(0, required + ing.reorderLevel - stock)),
    };
  }).sort((a, b) => b.shortage - a.shortage || a.name.localeCompare(b.name));
  return base;
}
