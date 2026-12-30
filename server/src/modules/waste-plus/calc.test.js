// Run with: npm test (no database needed for this file).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as calc from './calc.js';
import { addDays, startOfDay } from '../../shared/utils/dates.js';

const today = '2026-03-18'; // a Wednesday
// Same shape as a date typed into the app: midnight UTC of that day.
const date = (offset) => new Date(`${addDays(today, offset)}T00:00:00Z`);
const batch = (quantityRemaining, offset) => ({ quantityRemaining, expiryDate: offset === null ? null : date(offset) });

test('expiry levels', () => {
  const levels = [-3, -1, 0, 1, 2, 3, 5, 6].map((n) => calc.expiryLevel(date(n), today));
  assert.deepEqual(levels, ['EXPIRED', 'EXPIRED', 'TODAY', 'WITHIN_2', 'WITHIN_2', 'WITHIN_5', 'WITHIN_5', null]);
  assert.equal(calc.expiryLevel(null, today), null);
  assert.equal(calc.expiryLevel(startOfDay(today), today), 'TODAY');
});

test('covered days: full days only, starting at the first sale', () => {
  assert.deepEqual(calc.coveredDays(today, null), []);
  assert.deepEqual(calc.coveredDays(today, today), []);
  assert.deepEqual(calc.coveredDays(today, addDays(today, -2)), [addDays(today, -2), addDays(today, -1)]);
  assert.equal(calc.coveredDays(today, '2025-01-01').length, 28);
});

test('demand uses the same weekday when there are two, else the daily average', () => {
  const days = calc.coveredDays(today, addDays(today, -14));
  const usage = new Map([[addDays(today, -7), new Map([['a', 10]])], [addDays(today, -14), new Map([['a', 6]])], [addDays(today, -1), new Map([['a', 4]])]]);
  assert.equal(calc.dailyDemand('a', today, days, usage), 8); // two Wednesdays
  assert.equal(calc.dailyDemand('a', addDays(today, -1 + 7), days, usage), 2); // two Tuesdays: 4 and 0
  const short = calc.coveredDays(today, addDays(today, -7));
  assert.equal(calc.dailyDemand('a', today, short, usage), 2); // one Wednesday: (10 + 4) / 7
  assert.equal(calc.dailyDemand('a', today, [], usage), 0);
});

test('stock is used earliest expiry first and ignored once expired', () => {
  const { stock, unmet } = calc.simulate([batch(5, null), batch(5, 0), batch(5, -1)], [3, 3, 3], today);
  assert.equal(unmet, 1); // day 1 uses 3 of the batch expiring today, its other 2 are lost
  assert.deepEqual(stock.map((b) => b.left), [5, 2, 0]);
});

test('purchase: unmet demand plus the larger of reorder level and buffer', () => {
  const base = { batches: [batch(5, null)], demand: [10, 10, 10], today, unit: 'kg', enoughData: true };
  assert.equal(calc.purchasePlan({ ...base, reorderLevel: 2, bufferPercent: 10 }).buy, 28); // 25 + 3
  assert.equal(calc.purchasePlan({ ...base, reorderLevel: 8, bufferPercent: 10 }).buy, 33); // 25 + 8
  assert.equal(calc.purchasePlan({ ...base, reorderLevel: 0, bufferPercent: 0 }).buy, 25);
  const plenty = calc.purchasePlan({ ...base, batches: [batch(100, null)], reorderLevel: 2 });
  assert.deepEqual([plenty.buy, plenty.expectedUse, plenty.usable], [0, 30, 100]);
});

test('purchase: stock expiring inside the period does not count as kept', () => {
  const plan = calc.purchasePlan({ batches: [batch(10, 0)], demand: [1], today, unit: 'kg', reorderLevel: 4, enoughData: true });
  assert.equal(plan.buy, 4);
});

test('purchase with little history restores reorder levels only; pieces are whole', () => {
  const plan = calc.purchasePlan({ batches: [batch(1.5, null), batch(9, -1)], demand: [50], today, unit: 'kg', reorderLevel: 4, bufferPercent: 30, enoughData: false });
  assert.deepEqual(plan, { expectedUse: null, usable: 1.5, buy: 2.5 });
  assert.equal(calc.purchasePlan({ batches: [], demand: [2.2], today, unit: 'pieces', enoughData: true }).buy, 3);
  assert.equal(calc.purchasePlan({ batches: [batch(0.1, null)], demand: [0.3], today, unit: 'kg', enoughData: true }).buy, 0.2);
});

const waste = (estimatedCost, reason = 'SPOILED', extra = {}) => ({ estimatedCost, reason, removedFromStock: true, ...extra });

test('summary is calculated from money', () => {
  const s = calc.summarize({ records: [waste(100, 'EXPIRED'), waste(100)], consumed: 600, previousRecords: [waste(400)], previousConsumed: 0 });
  assert.deepEqual(
    [s.wasteCost, s.previousCost, s.expiryLoss, s.wasteShare, s.utilization, s.reduction],
    [200, 400, 100, 25, 75, 50],
  );
});

test('summary: waste already consumed by an order is not counted twice', () => {
  const s = calc.summarize({ records: [waste(100, 'OTHER', { removedFromStock: false })], consumed: 400, previousRecords: [], previousConsumed: 0 });
  assert.deepEqual([s.wasteShare, s.utilization], [25, 75]);
});

test('summary shows null (a dash) when there is no data', () => {
  const none = calc.summarize({ records: [], consumed: 0, previousRecords: [], previousConsumed: 0 });
  for (const key of ['wasteCost', 'previousCost', 'expiryLoss', 'wasteShare', 'utilization', 'reduction']) assert.equal(none[key], null, key);
  const unknown = calc.summarize({ records: [waste(null)], consumed: 100, previousRecords: [waste(null)], previousConsumed: 0 });
  assert.deepEqual([unknown.wasteCost, unknown.wasteShare, unknown.reduction, unknown.missingCost], [null, null, null, 1]);
  const unused = calc.summarize({ records: [waste(50)], consumed: 0, previousRecords: [], previousConsumed: 0 });
  assert.deepEqual([unused.wasteCost, unused.wasteShare, unused.utilization], [50, null, null]);
  const clean = calc.summarize({ records: [], consumed: 500, previousRecords: [], previousConsumed: 0 });
  assert.deepEqual([clean.wasteCost, clean.wasteShare, clean.utilization, clean.reduction], [0, 0, 100, null]);
});

test('advice follows the rules', () => {
  const lines = calc.advise({
    alerts: [{ level: 'EXPIRED', name: 'Milk', quantity: 1, unit: 'L' }, { level: 'WITHIN_2', name: 'Paneer', quantity: 2, unit: 'kg' }],
    unused: [{ name: 'Tomato', quantity: 3, unit: 'kg' }], summary: { reduction: -20 }, missingRecipes: ['Lassi'], days: 30,
  }).map((a) => a.text).join('\n');
  for (const part of ['Do not use expired stock: 1 L of Milk', 'Use soon: 2 kg of Paneer', 'expire unused', '3 kg of Tomato', 'up 20%', 'Lassi']) assert.ok(lines.includes(part), part);
  assert.deepEqual(calc.advise({ alerts: [], unused: [], summary: { reduction: null }, missingRecipes: [], days: 7 }), []);
});
