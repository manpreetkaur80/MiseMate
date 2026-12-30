// Pure calculations for the waste add-on: no database, so every rule can be unit tested.
import { addDays, dayKey, startOfDay } from '../../shared/utils/dates.js';
import { round } from '../../shared/services/inventoryEngine.service.js';

export const HISTORY_DAYS = 28;
export const MIN_DAYS_WITH_SALES = 3;

const sum = (list) => round(list.reduce((s, n) => s + n, 0));
export const daysBetween = (fromKey, toKey) => Math.round((Date.parse(toKey) - Date.parse(fromKey)) / 86400000);
const weekday = (key) => new Date(`${key}T00:00:00Z`).getUTCDay();

/** Same rule as the stock engine: a batch can be used up to and including its expiry day. */
export const usableOn = (batch, key) => !batch.expiryDate || batch.expiryDate >= startOfDay(key);

/** EXPIRED, TODAY, WITHIN_2, WITHIN_5, or null when there is nothing to warn about. */
export function expiryLevel(expiryDate, today) {
  if (!expiryDate) return null;
  if (!usableOn({ expiryDate }, today)) return 'EXPIRED';
  const left = daysBetween(today, dayKey(expiryDate));
  if (left <= 0) return 'TODAY';
  if (left <= 2) return 'WITHIN_2';
  return left <= 5 ? 'WITHIN_5' : null;
}

/**
 * Full days of history: the last HISTORY_DAYS, but not before the first sale,
 * so a new restaurant is not diluted by days before it opened. Today is excluded.
 */
export function coveredDays(today, firstSaleKey) {
  if (!firstSaleKey) return [];
  const days = [];
  for (let i = HISTORY_DAYS; i >= 1; i -= 1) {
    const key = addDays(today, -i);
    if (key >= firstSaleKey) days.push(key);
  }
  return days;
}

/** Expected use on one day. usage: Map(dayKey -> Map(ingredientId -> quantity)). */
export function dailyDemand(ingredientId, targetKey, days, usage) {
  if (!days.length) return 0;
  const same = days.filter((d) => weekday(d) === weekday(targetKey));
  const pool = same.length >= 2 ? same : days;
  return pool.reduce((s, d) => s + (usage.get(d)?.get(ingredientId) ?? 0), 0) / pool.length;
}

/** Use stock day by day, earliest expiry first. demand[0] is today. */
export function simulate(batches, demand, today) {
  const far = 8.64e15;
  const stock = batches.map((b) => ({ ...b, left: b.quantityRemaining }))
    .sort((a, b) => (a.expiryDate?.getTime() ?? far) - (b.expiryDate?.getTime() ?? far) || (a.receivedAt ?? 0) - (b.receivedAt ?? 0));
  let unmet = 0;
  demand.forEach((amount, i) => {
    const key = addDays(today, i);
    let need = amount;
    for (const batch of stock) {
      if (need <= 0) break;
      if (!usableOn(batch, key)) continue;
      const take = Math.min(batch.left, need);
      batch.left -= take;
      need -= take;
    }
    unmet += need;
  });
  return { stock, unmet: round(unmet) };
}

/**
 * Buy = unmet demand + what is needed to still hold the larger of the reorder level
 * or the safety buffer (a share of the period's demand) after the period.
 */
export function purchasePlan({ batches, demand, today, unit, reorderLevel = 0, bufferPercent = 0, enoughData }) {
  const usable = sum(batches.filter((b) => usableOn(b, today)).map((b) => b.quantityRemaining));
  // Round up so the order is never short; "pieces" are whole.
  const up = (n) => (unit === 'pieces' ? Math.ceil(round(n)) : Math.ceil(round(n) * 1000 - 1e-6) / 1000) || 0; // never -0
  if (!enoughData) return { expectedUse: null, usable, buy: up(Math.max(0, reorderLevel - usable)) };

  const expectedUse = sum(demand);
  const { stock, unmet } = simulate(batches, demand, today);
  const after = addDays(today, demand.length);
  const left = sum(stock.filter((b) => usableOn(b, after)).map((b) => b.left));
  const keep = Math.max(reorderLevel, (expectedUse * bufferPercent) / 100);
  return { expectedUse, usable, buy: up(unmet + Math.max(0, keep - left)) };
}

const totalCost = (records) => {
  const known = records.filter((r) => r.estimatedCost != null);
  return records.length && !known.length ? null : sum(known.map((r) => r.estimatedCost));
};
const percent = (n) => Math.round(n * 1000) / 10;

/**
 * Money only, never mixed units. null means "no data" and is shown as a dash.
 * consumed = cost of stock used by orders; records = waste records of the period.
 */
export function summarize({ records, consumed, previousRecords, previousConsumed }) {
  const costOf = (list, used) => (!list.length && !(used > 0) ? null : totalCost(list));
  const wasteCost = costOf(records, consumed);
  const previousCost = costOf(previousRecords, previousConsumed);
  const expiryLoss = wasteCost == null ? null : totalCost(records.filter((r) => r.reason === 'EXPIRED'));
  // Waste with removedFromStock=false is already inside "consumed", so it is not added twice.
  const removed = totalCost(records.filter((r) => r.removedFromStock !== false)) ?? 0;
  const outgoing = (consumed > 0 ? consumed : 0) + removed;
  // With no recorded stock use there is nothing to compare the waste with.
  const share = wasteCost != null && consumed > 0 ? Math.min(1, wasteCost / outgoing) : null;
  return {
    wasteCost,
    previousCost,
    expiryLoss,
    wasteShare: share == null ? null : percent(share),
    utilization: share == null ? null : percent(1 - share),
    reduction: wasteCost != null && previousCost > 0 ? percent((previousCost - wasteCost) / previousCost) : null,
    entries: records.length,
    missingCost: records.filter((r) => r.estimatedCost == null || r.costIsPartial).length,
  };
}

const amount = (x) => `${round(x.quantity)} ${x.unit} of ${x.name}`;
const few = (list) => `${list.slice(0, 4).join(', ')}${list.length > 4 ? ` and ${list.length - 4} more` : ''}`;

/** Short rule-based advice. alerts: expiry rows; unused: [{ name, quantity, unit }]. */
export function advise({ alerts, unused, summary, missingRecipes, days }) {
  const out = [];
  const expired = alerts.filter((a) => a.level === 'EXPIRED');
  const soon = alerts.filter((a) => a.level === 'TODAY' || a.level === 'WITHIN_2');
  if (expired.length) out.push({ tone: 'danger', text: `Do not use expired stock: ${few(expired.map(amount))}.` });
  if (soon.length) out.push({ tone: 'warn', text: `Use soon: ${few(soon.map(amount))}.` });
  if (unused.length) out.push({ tone: 'warn', text: `Likely to expire unused at the current sales rate: ${few(unused.map(amount))}. Buy less of these or plan a dish around them.` });
  const r = summary.reduction;
  if (r != null) {
    if (r >= 5) out.push({ tone: '', text: `Waste cost is down ${r}% on the previous ${days} days.` });
    else if (r <= -5) out.push({ tone: 'danger', text: `Waste cost is up ${-r}% on the previous ${days} days. Check the waste tracker for the top reasons.` });
    else out.push({ tone: '', text: `Waste cost is about the same as the previous ${days} days.` });
  }
  if (missingRecipes.length) out.push({ tone: 'warn', text: `Add recipes for ${few(missingRecipes)}. Their ingredients are not in the purchase plan.` });
  return out;
}
