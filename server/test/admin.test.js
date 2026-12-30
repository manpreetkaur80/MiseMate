// Needs a throwaway database whose name ends in "_test" (it is dropped).
// TEST_MONGO_URI="mongodb://127.0.0.1:27017/misemate_test?replicaSet=rs0" npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const uri = process.env.TEST_MONGO_URI;

test('admin API', { skip: !uri && 'TEST_MONGO_URI not set' }, async (t) => {
  process.env.JWT_SECRET ||= 'test-secret';
  const mongoose = (await import('mongoose')).default;
  const bcrypt = (await import('bcryptjs')).default;
  const { default: app } = await import('../src/app.js');
  const { connectDb } = await import('../src/config/db.js');
  const User = (await import('../src/models/User.js')).default;
  const Order = (await import('../src/models/Order.js')).default;
  const engine = await import('../src/shared/services/inventoryEngine.service.js');

  assert.match(new URL(uri).pathname, /_test$/, 'refusing to drop a database not ending in _test');
  await connectDb(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const server = app.listen(0);
  t.after(async () => { server.close(); await mongoose.disconnect(); });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  for (const [email, role] of [['a@x.io', 'ADMIN'], ['w@x.io', 'WAITER']]) {
    await User.create({ name: role, email, role, passwordHash: await bcrypt.hash('password123', 4) });
  }
  const call = async (method, path, body, cookie) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(cookie && { cookie }) }, body: body && JSON.stringify(body) });
    return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0], ...(await res.json()) };
  };
  const login = async (email) => (await call('POST', '/auth/login', { email, password: 'password123' })).cookie;
  const admin = await login('a@x.io');
  const as = (m, p, b) => call(m, p, b, admin);

  await t.test('access control', async () => {
    assert.equal((await call('GET', '/admin/dashboard')).status, 401);
    assert.equal((await call('GET', '/admin/dashboard', null, await login('w@x.io'))).status, 403);
    assert.equal((await call('POST', '/auth/login', { email: 'a@x.io', password: 'nope-nope' })).status, 401);
    assert.equal((await call('POST', '/auth/login', { email: { $ne: null }, password: 'x' })).status, 400);
    assert.equal((await as('GET', '/admin/staff')).data[0].passwordHash, undefined);
  });

  let dish; let rice;
  await t.test('menu and recipes', async () => {
    const cat = (await as('POST', '/admin/categories', { name: 'Mains' })).data;
    dish = (await as('POST', '/admin/menu', { name: 'Biryani', price: 250, categoryId: cat._id })).data;
    assert.equal((await as('POST', '/admin/menu', { name: 'Bad', price: -1, categoryId: cat._id })).status, 400);
    assert.equal((await as('PATCH', `/admin/menu/${dish._id}`, { price: 275 })).data.price, 275);
    rice = (await as('POST', '/admin/inventory/ingredients', { name: 'Rice', unit: 'kg', reorderLevel: 2 })).data;
    assert.equal((await as('POST', '/admin/recipes', { menuItemId: dish._id, ingredients: [{ ingredientId: rice._id, quantityPerItem: 0.2 }] })).status, 201);
  });

  const stock = async () => (await as('GET', '/admin/inventory')).data[0].usable;

  await t.test('batches, waste and adjustments apply exactly once', async () => {
    const batch = { ingredientId: rice._id, quantity: 10, purchaseCostPerUnit: 100, requestId: crypto.randomUUID() };
    await as('POST', '/admin/inventory/batches', batch);
    await as('POST', '/admin/inventory/batches', batch);
    assert.equal(await stock(), 10);
    const waste = { ingredientId: rice._id, quantity: 1.5, reason: 'SPOILED', requestId: crypto.randomUUID() };
    assert.equal((await as('POST', '/admin/waste', waste)).data.estimatedCost, 150);
    await as('POST', '/admin/waste', waste);
    assert.equal(await stock(), 8.5);
    assert.equal((await as('POST', '/admin/waste', { ...waste, quantity: -1, requestId: 'n' })).status, 400);
    assert.equal((await as('POST', '/admin/waste', { ...waste, quantity: 100, requestId: 'big' })).status, 409);
    const adj = { ingredientId: rice._id, quantity: -0.5, note: 'count', requestId: crypto.randomUUID() };
    await as('POST', '/admin/inventory/adjustments', adj);
    await as('POST', '/admin/inventory/adjustments', adj);
    assert.equal(await stock(), 8);
    assert.equal((await as('GET', '/admin/analytics/waste')).data.totalCost, 150);
  });

  const table = async () => (await as('POST', '/admin/tables', { tableNumber: 1, capacity: 4 })).data;

  await t.test('order consumption and reversal happen once', async () => {
    const tb = await table();
    const order = await Order.create({ restaurantId: tb.restaurantId, orderNumber: 'T-1', tableId: tb._id, items: [{ menuItemId: dish._id, name: 'Biryani', quantity: 5, unitPrice: 250 }], subtotal: 1250, total: 1250, status: 'ACCEPTED' });
    await engine.consumeForOrder(order);
    await engine.consumeForOrder(order);
    assert.equal(await stock(), 7);
    await engine.reverseForOrder(order._id);
    await engine.reverseForOrder(order._id);
    assert.equal(await stock(), 8);
  });

  await t.test('forecast needs history, then ignores cancelled orders', async () => {
    let f = (await as('GET', '/admin/analytics/demand-forecast')).data;
    assert.equal(f.enoughData, false);
    const tb = (await as('GET', '/admin/tables')).data[0];
    const order = (n, daysAgo, status, quantity) => Order.create({ restaurantId: tb.restaurantId, orderNumber: n, tableId: tb._id, items: [{ menuItemId: dish._id, name: 'Biryani', quantity, unitPrice: 250 }], subtotal: 1, total: 1, status, createdAt: new Date(Date.now() - daysAgo * 86400000) });
    await order('F1', 1, 'SERVED', 30); await order('F2', 2, 'SERVED', 30); await order('F3', 3, 'SERVED', 30);
    await order('F4', 2, 'CANCELLED', 500);
    f = (await as('GET', '/admin/analytics/demand-forecast?window=14&horizon=7')).data;
    assert.equal(f.daysCovered, 3);
    assert.equal(f.dishes[0].predicted, 210);
    assert.deepEqual([f.ingredients[0].required, f.ingredients[0].shortage, f.ingredients[0].suggestedPurchase], [42, 34, 36]);
  });

  await t.test('dashboard and reports load', async () => {
    assert.equal((await as('GET', '/admin/dashboard')).status, 200);
    assert.equal((await as('GET', '/admin/reports?days=7')).status, 200);
    assert.equal((await as('GET', '/admin/orders?status=SERVED')).data.length, 3);
  });
});
