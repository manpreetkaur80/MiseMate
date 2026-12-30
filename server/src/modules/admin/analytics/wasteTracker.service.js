import WasteRecord from '../../../models/WasteRecord.js';
import { round } from '../../../shared/services/inventoryEngine.service.js';
import { addDays, dayKey, startOfDay } from '../../../shared/utils/dates.js';

const weekStart = (key) => addDays(key, -((new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7));

export async function wasteSummary({ days = 30, since } = {}) {
  const n = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
  const from = since ?? startOfDay(addDays(dayKey(), -(n - 1)));
  const records = await WasteRecord.find({ createdAt: { $gte: from } })
    .populate('ingredientId', 'name').populate('menuItemId', 'name').lean();

  const group = (keyOf) => {
    const map = new Map();
    for (const r of records) {
      const key = keyOf(r);
      const row = map.get(key) ?? { key, entries: 0, cost: 0 };
      row.entries += 1;
      row.cost = round(row.cost + (r.estimatedCost ?? 0));
      map.set(key, row);
    }
    return [...map.values()];
  };
  // Quantities are only added together within the same item and unit.
  const items = new Map();
  for (const r of records) {
    const name = r.ingredientId?.name ?? r.menuItemId?.name ?? 'Deleted item';
    const key = `${name}|${r.unit}`;
    const row = items.get(key) ?? { name, unit: r.unit, quantity: 0, entries: 0, cost: 0 };
    row.quantity = round(row.quantity + r.quantity);
    row.entries += 1;
    row.cost = round(row.cost + (r.estimatedCost ?? 0));
    items.set(key, row);
  }
  const byDate = (a, b) => a.key.localeCompare(b.key);
  return {
    entries: records.length,
    totalCost: round(records.reduce((s, r) => s + (r.estimatedCost ?? 0), 0)),
    unknownCostEntries: records.filter((r) => r.estimatedCost == null || r.costIsPartial).length,
    daily: group((r) => dayKey(r.createdAt)).sort(byDate),
    weekly: group((r) => weekStart(dayKey(r.createdAt))).sort(byDate),
    byReason: group((r) => r.reason).sort((a, b) => b.entries - a.entries),
    byItem: [...items.values()].sort((a, b) => b.entries - a.entries || b.cost - a.cost),
  };
}
