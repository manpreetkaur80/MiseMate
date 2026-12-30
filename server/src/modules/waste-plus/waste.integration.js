// End-to-end check of the waste add-on. Needs a throwaway replica-set database ending in "_test" (it is dropped).
//   PowerShell:  $env:TEST_MONGO_URI="..."; node --test src/modules/waste-plus/waste.integration.js
// Not named *.test.js on purpose, like the kitchen and customer ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const uri = process.env.TEST_MONGO_URI;

test('waste add-on', { skip: !uri && 'TEST_MONGO_URI not set' }, async (t) => {
  process.env.JWT_SECRET ||= 'test-secret';
  assert.match(new URL(uri).pathname, /_test$/, 'refusing to drop a database not ending in _test');
  const mongoose = (await import('mongoose')).default;
  const bcrypt = (await import('bcryptjs')).default;
  const { default: app } = await import('../../app.js');
  const { connectDb } = await import('../../config/db.js');
  const { addDays, dayKey } = await import('../../shared/utils/dates.js');
  const { startExpiryJob } = await import('./expiry.job.js');
  const { recordExpired } = await import('./expiry.service.js');
  const load = async (name) => (await import(`../../models/${name}.js`)).default;
  const [User, Order, Batch, Txn, Waste] = await Promise.all(['User', 'Order', 'InventoryBatch', 'InventoryTransaction', 'WasteRecord'].map(load));
  const { StaffWasteReport, DisposalLog } = await import('./models.js');

  await connectDb(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const server = app.listen(0);
  t.after(async () => { server.close(); await mongoose.disconnect(); });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, body, cookie) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(cookie && { cookie }) }, body: body && JSON.stringify(body) });
    return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0], ...(await res.json()) };
  };
  const cookies = {};
  for (const role of ['ADMIN', 'WAITER', 'KITCHEN']) {
    const email = `${role.toLowerCase()}@x.io`;
    await User.create({ name: role, email, role, passwordHash: await bcrypt.hash('password123', 4) });
    cookies[role] = (await call('POST', '/auth/login', { email, password: 'password123' })).cookie;
  }
  const as = (role) => (method, path, body) => call(method, path, body, cookies[role]);
  const admin = as('ADMIN'); const waiter = as('WAITER'); const kitchen = as('KITCHEN');

  const category = (await admin('POST', '/admin/categories', { name: 'Mains' })).data;
  const dish = (await admin('POST', '/admin/menu', { name: 'Kheer', price: 120, categoryId: category._id })).data;
  await admin('POST', '/admin/menu', { name: 'Lassi', price: 80, categoryId: category._id });
  const milk = (await admin('POST', '/admin/inventory/ingredients', { name: 'Milk', unit: 'L', reorderLevel: 2 })).data;
  await admin('POST', '/admin/recipes', { menuItemId: dish._id, ingredients: [{ ingredientId: milk._id, quantityPerItem: 0.5 }] });
  const table = (await admin('POST', '/admin/tables', { tableNumber: 1, capacity: 4 })).data;
  const buy = (quantity, offset, supplier = 'Dairy Co') => admin('POST', '/admin/inventory/batches', {
    ingredientId: milk._id, quantity, purchaseCostPerUnit: 60, supplier, requestId: crypto.randomUUID(),
    ...(offset !== null && { expiryDate: addDays(dayKey(), offset) }),
  });
  await buy(3, -2); await buy(1, 1); await buy(2, null);

  const overview = async (q = '') => (await admin('GET', `/waste-plus/admin/overview${q}`)).data;

  await t.test('every new endpoint needs login, admin data needs ADMIN', async () => {
    const adminOnly = [['GET', '/admin/overview'], ['GET', '/admin/reports'], ['GET', '/admin/disposals'], ['POST', '/admin/disposals'], ['POST', '/admin/expire']];
    const staff = [['GET', '/dishes'], ['GET', '/reports'], ['POST', '/reports']];
    for (const [method, path] of [...adminOnly, ...staff]) {
      assert.equal((await call(method, `/waste-plus${path}`, method === 'POST' ? {} : undefined)).status, 401, path);
    }
    for (const [method, path] of adminOnly) {
      for (const who of [waiter, kitchen]) assert.equal((await who(method, `/waste-plus${path}`, method === 'POST' ? {} : undefined)).status, 403, path);
    }
    for (const who of [waiter, kitchen, admin]) assert.equal((await who('GET', '/waste-plus/reports')).status, 200);
    assert.equal(await Batch.countDocuments({ quantityRemaining: { $gt: 0 } }), 3, 'refused calls changed nothing');
  });

  await t.test('before any sales: alerts, and purchases restore reorder levels only', async () => {
    const o = await overview('?days=999&cover=2&buffer=junk');
    assert.deepEqual([o.days, o.cover, o.buffer, o.enoughData], [30, 3, 10, false]);
    assert.deepEqual(o.alerts.map((a) => [a.level, a.quantity, a.value, a.dishes]), [['EXPIRED', 3, 180, ['Kheer']], ['WITHIN_2', 1, 60, ['Kheer']]]);
    assert.deepEqual(o.purchases, []); // 3 L usable is above the reorder level of 2
    assert.equal(o.summary.wasteCost, null);
    assert.ok(o.advice.some((a) => a.text.includes('Lassi')));
  });

  await t.test('WASTE_AUTO_EXPIRE=false stops the automatic runs', async () => {
    process.env.WASTE_AUTO_EXPIRE = 'false';
    assert.equal(startExpiryJob(), null);
    delete process.env.WASTE_AUTO_EXPIRE;
    assert.equal(await Waste.countDocuments(), 0);
  });

  await t.test('expired stock is recorded and removed exactly once', async () => {
    const results = await Promise.all([admin('POST', '/waste-plus/admin/expire'), admin('POST', '/waste-plus/admin/expire'), recordExpired()]);
    assert.equal(results[0].data.failed, 0);
    await recordExpired();
    const records = await Waste.find().lean();
    assert.equal(records.length, 1);
    assert.deepEqual([records[0].reason, records[0].quantity, records[0].estimatedCost, records[0].removedFromStock], ['EXPIRED', 3, 180, true]);
    assert.equal(await Txn.countDocuments({ type: 'WASTE' }), 1);
    const inv = (await admin('GET', '/admin/inventory')).data[0];
    assert.deepEqual([inv.usable, inv.expired], [3, 0]);
  });

  await t.test('a repeated job start does not double count, and returned stock is recorded again', async () => {
    const job = startExpiryJob(3600000);
    await recordExpired();
    clearInterval(job);
    assert.equal(await Waste.countDocuments(), 1);
    const old = await Batch.findOne({ expiryDate: { $lt: new Date(Date.now() - 86400000) } });
    await admin('POST', '/admin/inventory/adjustments', { ingredientId: milk._id, batchId: String(old._id), quantity: 0.5, note: 'found', requestId: crypto.randomUUID() });
    assert.equal((await recordExpired()).recorded, 1);
    assert.equal((await recordExpired()).recorded, 0);
    assert.equal(await Waste.countDocuments(), 2);
  });

  await t.test('after 3 days of sales: demand, purchase quantity, cost and supplier', async () => {
    const order = (n, daysAgo, status, quantity) => Order.create({
      restaurantId: table.restaurantId, orderNumber: n, tableId: table._id, status,
      items: [{ menuItemId: dish._id, name: 'Kheer', quantity, unitPrice: 120 }], subtotal: 1, total: 1,
      createdAt: new Date(Date.now() - daysAgo * 86400000),
    });
    for (const d of [1, 2, 3]) await order(`S${d}`, d, 'SERVED', 4); // 2 L a day
    await order('C1', 2, 'CANCELLED', 500); await order('P1', 2, 'PREPARING', 500); await order('TODAY', 0, 'SERVED', 500);
    const o = await overview('?cover=3&buffer=0');
    assert.equal(o.enoughData, true);
    const [p] = o.purchases;
    // Use 6 L. Stock 3 L (1 L expires tomorrow, used first). Unmet 3 + reorder level 2 = 5.
    assert.deepEqual([p.expectedUse, p.usable, p.buy, p.cost, p.supplier], [6, 3, 5, 300, 'Dairy Co']);
    assert.equal(o.summary.expiryLoss, 210);
    assert.equal(await Batch.countDocuments({ quantityRemaining: { $gt: 0 } }), 2, 'planning never changes stock or orders stock');
  });

  const reportBody = (extra) => ({ type: 'PLATE_LEFTOVER', quantity: 2, unit: 'portions', menuItemId: dish._id, requestId: crypto.randomUUID(), ...extra });

  await t.test('staff reports: cost from recipe, no stock change, no duplicates, no cost shown to staff', async () => {
    const before = JSON.stringify(await Batch.find().sort({ _id: 1 }).lean());
    const body = reportBody();
    const [a, b] = await Promise.all([kitchen('POST', '/waste-plus/reports', body), kitchen('POST', '/waste-plus/reports', body)]);
    assert.deepEqual([a.status, b.status, a.data.id === b.data.id], [201, 201, true]);
    await kitchen('POST', '/waste-plus/reports', body);
    assert.equal(await StaffWasteReport.countDocuments(), 1);
    assert.equal(a.data.estimatedCost, undefined);
    assert.equal(a.data.itemName, 'Kheer');
    await waiter('POST', '/waste-plus/reports', { type: 'OTHER', itemName: 'Bread basket', quantity: 3, unit: 'pieces', requestId: crypto.randomUUID() });
    assert.equal((await kitchen('GET', '/waste-plus/reports')).data.length, 1);
    assert.equal((await waiter('GET', '/waste-plus/reports')).data[0].itemName, 'Bread basket');
    const all = (await admin('GET', '/waste-plus/admin/reports')).data;
    assert.deepEqual(all.map((r) => [r.role, r.estimatedCost]), [['WAITER', null], ['KITCHEN', 60]]);
    assert.equal(JSON.stringify(all).includes('password'), false);
    assert.equal(JSON.stringify(await Batch.find().sort({ _id: 1 }).lean()), before);
    assert.equal(await Waste.countDocuments(), 2);
    assert.deepEqual((await kitchen('GET', '/waste-plus/dishes')).data.map((d) => Object.keys(d)), [['id', 'name'], ['id', 'name']]);
  });

  await t.test('bad reports are refused', async () => {
    for (const extra of [
      { quantity: 0 }, { quantity: -1 }, { quantity: 'abc' }, { quantity: true }, { quantity: 1e9 }, { type: 'X' }, { unit: 'buckets' },
      { menuItemId: undefined }, { itemName: 'both' }, { menuItemId: { $ne: null } }, { menuItemId: 'abc' }, { menuItemId: 'a'.repeat(24) },
      { requestId: '' }, { requestId: { $ne: null } }, { note: 'x'.repeat(501) }, { menuItemId: undefined, itemName: { a: 1 } },
    ]) {
      assert.equal((await waiter('POST', '/waste-plus/reports', reportBody(extra))).status, 400, JSON.stringify(extra).slice(0, 60));
    }
  });

  await t.test('donation needs a partner and a safety check', async () => {
    const body = (extra) => ({ method: 'DONATED', itemName: 'Sealed rice bags', quantity: 2, unit: 'kg', partnerName: 'Food bank', safetyChecked: true, requestId: crypto.randomUUID(), ...extra });
    for (const extra of [{ partnerName: '' }, { partnerName: '   ' }, { safetyChecked: false }, { safetyChecked: 'true' }, { method: 'SOLD' }, { itemName: '' }]) {
      assert.equal((await admin('POST', '/waste-plus/admin/disposals', body(extra))).status, 400, JSON.stringify(extra));
    }
    const good = body();
    await Promise.all([admin('POST', '/waste-plus/admin/disposals', good), admin('POST', '/waste-plus/admin/disposals', good)]);
    assert.equal((await admin('POST', '/waste-plus/admin/disposals', body({ method: 'USED_OIL', partnerName: '', safetyChecked: false }))).status, 201);
    assert.equal(await DisposalLog.countDocuments(), 2);
    assert.equal((await admin('GET', '/waste-plus/admin/disposals')).data.length, 2);
  });
});
