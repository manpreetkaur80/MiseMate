// Run from the client folder: node --test src/features/waste-plus/csv.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv } from './csv.js';

test('text that a spreadsheet would run as a formula is neutralised', () => {
  for (const bad of ['=1+1', '+SUM(A1)', '-2+3', '@cmd', '  =1', '\t=1', '\r=1', '＝1']) assert.ok(csvCell(bad).startsWith('"\''), JSON.stringify(bad));
});

test('normal values are kept, quotes and commas are escaped', () => {
  assert.equal(csvCell(5), '"5"');
  assert.equal(csvCell(null), '""');
  assert.equal(toCsv([['Paneer, fresh', 'the "good" one']]), '"Paneer, fresh","the ""good"" one"');
});
