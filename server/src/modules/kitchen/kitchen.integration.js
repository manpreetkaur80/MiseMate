// End-to-end kitchen check through the real customer, waiter and kitchen APIs, including sockets.
// Needs a throwaway database ending in "_test" (it is dropped).
//   TEST_MONGO_URI="..." node --test src/modules/kitchen/kitchen.integration.js
// Not named *.test.js on purpose, like the customer one: "npm test" would run it on the same database at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';

const uri = process.env.TEST_MONGO_URI;

test('kitchen module', { skip: !uri && 'TEST_MONGO_URI not set' }, async (t) => {
  process.env.JWT_SECRET ||= 'test-secret';
  assert.match(new URL(uri).pathname, /_test$/, 'refusing to drop a database not ending in _test');
  const mongoose = (await import('mongoose')).default;
  const bcrypt = (await import('bcryptjs')).default;
  const { default: app } = await import('../../app.js');
  const { connectDb } = await import('../../config/db.js');
  const { initSocket } = await import('../../shared/services/socket.service.js');
  const User = (await import('../../models/User.js')).default;
  const Order = (await import('../../models/Order.js')).default;
  const Txn = (await import('../../models/InventoryTransaction.js')).default;

  await connectDb(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const server = http.createServer(app);
  const io = initSocket(server, 'http://localhost');
  await new Promise((done) => server.listen(0, done));
  t.after(async () => { io.close(); server.close(); await mongoose.disconnect(); });
  const origin = `http://127.0.0.1:${server.address().port}`;

  const call = async (method, path, body, cookie) => {
    const res = await fetch(`${origin}/api${path}`, {
      method, headers: { 'content-type': 'application/json', ...(cookie && { cookie }) }, body: body && JSON.stringify(body),
    });
    return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0], ...(await res.json()) };
  };
  const cookies = {};
  for (const role of ['ADMIN', 'WAITER', 'KITCHEN']) {
    const email = `${role.toLowerCase()}@x.io`;
    await User.create({ name: role, email, role, passwordHash: await bcrypt.hash('password123', 4) });
    const res = await call('POST', '/auth/login', { email, password: 'password123' });
    assert.equal(res.data.role, role);
    cookies[role] = res.cookie;
  }
  const as = (role) => (method, path, body) => call(method, path, body, cookies[role]);
  const admin = as('ADMIN'); const waiter = as('WAITER'); const kitchen = as('KITCHEN');

  const category = (await admin('POST', '/admin/categories', { name: 'Mains' })).data;
  const dish = (await admin('POST', '/admin/menu', { name: 'Dal', price: 200, categoryId: category._id })).data;
  const rice = (await admin('POST', '/admin/inventory/ingredients', { name: 'Lentils', unit: 'kg' })).data;
  await admin('POST', '/admin/inventory/batches', { ingredientId: rice._id, quantity: 10, purchaseCostPerUnit: 90, requestId: crypto.randomUUID() });
  await admin('POST', '/admin/recipes', { menuItemId: dish._id, ingredients: [{ ingredientId: rice._id, quantityPerItem: 0.5 }] });
  const table = (await admin('POST', '/admin/tables', { tableNumber: 7, capacity: 4 })).data;
  const stock = async () => (await admin('GET', '/admin/inventory')).data[0].usable;

  // A minimal socket.io client over long polling, so the server test needs no extra package.
  async function listen(cookie) {
    const url = `${origin}/socket.io/?EIO=4&transport=polling`;
    const headers = { cookie };
    const { sid } = JSON.parse((await (await fetch(url, { headers })).text()).slice(1));
    await fetch(`${url}&sid=${sid}`, { method: 'POST', headers, body: '40' });
    const events = [];
    return {
      async read() {
        const text = await (await fetch(`${url}&sid=${sid}`, { headers, signal: AbortSignal.timeout(2000) })).text();
        for (const packet of text.split('\x1e')) if (packet.startsWith('42')) events.push(JSON.parse(packet.slice(2)));
      },
      async until(name) {
        while (!events.some(([n]) => n === name)) await this.read();
        return events;
      },
      events,
    };
  }

  const placed = (await call('POST', '/customer/orders', {
    customerName: 'Asha Patel', customerPhone: '9876543210', tableId: table._id, requestId: crypto.randomUUID(),
    items: [{ menuItemId: dish._id, quantity: 2, notes: 'No chilli' }],
  })).data;
  const id = String((await Order.findOne())._id);
  const track = async () => (await call('GET', `/customer/orders/${placed.trackingToken}`)).data.status;
  const set = (status, who = kitchen) => who('PATCH', `/kitchen/orders/${id}/status`, { status });
  const queue = async () => (await kitchen('GET', '/kitchen/orders')).data;

  await t.test('only kitchen and admin may use kitchen APIs', async () => {
    for (const [method, path] of [['GET', '/kitchen/dashboard'], ['GET', '/kitchen/orders'], ['PATCH', `/kitchen/orders/${id}/status`]]) {
      const body = method === 'PATCH' ? { status: 'PREPARING' } : undefined;
      assert.equal((await call(method, path, body)).status, 401, `${path} without login`);
      assert.equal((await waiter(method, path, body)).status, 403, `${path} as waiter`);
    }
    assert.equal((await admin('GET', '/kitchen/orders')).status, 200);
    assert.equal((await kitchen('GET', '/admin/dashboard')).status, 403);
    assert.equal((await kitchen('GET', '/waiter/orders')).status, 403);
    assert.equal((await kitchen('POST', `/waiter/orders/${id}/send-to-kitchen`)).status, 403);
  });

  await t.test('an order the waiter has not sent is not a ticket and cannot be cooked', async () => {
    assert.deepEqual(await queue(), []);
    for (const status of ['PREPARING', 'READY']) assert.equal((await set(status)).status, 409);
    assert.equal(await track(), 'PLACED');
  });

  await t.test('sent order arrives as a ticket without private or price data', async () => {
    const socket = await listen(cookies.KITCHEN);
    await waiter('POST', `/waiter/orders/${id}/send-to-kitchen`);
    await socket.until('order:confirmed');
    const [ticket] = await queue();
    assert.equal(ticket.id, id);
    assert.deepEqual([ticket.status, ticket.tableNumber, ticket.source], ['ACCEPTED', 7, 'WEBSITE']);
    assert.deepEqual(ticket.items, [{ name: 'Dal', quantity: 2, notes: 'No chilli' }]);
    const text = JSON.stringify([ticket, (await kitchen('GET', '/kitchen/dashboard')).data]);
    for (const secret of ['Asha', '9876543210', 'Price', 'total', 'Token']) assert.ok(!text.includes(secret), secret);
    assert.equal(await stock(), 9);
  });

  await t.test('invalid input and skipped steps are rejected', async () => {
    assert.equal((await set('READY')).status, 409);
    for (const status of ['SERVED', 'CANCELLED', 'ACCEPTED', 'PLACED', 'preparing', { $ne: null }]) {
      assert.equal((await set(status)).status, 400, JSON.stringify(status));
    }
    assert.equal((await kitchen('PATCH', '/kitchen/orders/abc/status', { status: 'PREPARING' })).status, 400);
    const missing = await kitchen('PATCH', `/kitchen/orders/${'a'.repeat(24)}/status`, { status: 'PREPARING' });
    assert.deepEqual([missing.status, missing.error.code, missing.success], [404, 'NOT_FOUND', false]);
    assert.equal((await kitchen('GET', '/kitchen/orders?status=PLACED')).status, 400);
    assert.equal((await kitchen('GET', '/kitchen/orders?status=READY&status=SERVED')).status, 400);
    assert.equal(await track(), 'ACCEPTED');
  });

  await t.test('preparing then ready reach waiter and customer, once each', async () => {
    const socket = await listen(cookies.WAITER);
    const before = await Order.findById(id).lean();
    const [a, b] = await Promise.all([set('PREPARING'), set('PREPARING')]);
    assert.deepEqual([a.status, b.status], [200, 200]);
    assert.equal(await track(), 'PREPARING');
    assert.equal((await waiter('PATCH', `/waiter/orders/${id}`, { status: 'CANCELLED' })).status, 409);
    assert.equal((await set('READY', admin)).status, 200);
    assert.equal((await set('READY')).message, 'Order is already READY');
    assert.equal((await set('PREPARING')).status, 409);
    await socket.until('order:ready');
    assert.deepEqual(socket.events.filter(([n]) => n === 'order:statusUpdated').map(([, p]) => p.status), ['PREPARING', 'READY']);
    assert.equal(socket.events.filter(([n]) => n === 'order:ready').length, 1);
    assert.equal(await track(), 'READY');
    assert.equal((await waiter('GET', '/waiter/dashboard')).data.readyToServe, 1);
    const after = await Order.findById(id).lean();
    for (const field of ['subtotal', 'tax', 'total', 'customerName', 'customerPhone']) assert.equal(after[field], before[field], field);
    assert.deepEqual(after.items, before.items);
    assert.equal(await stock(), 9);
    assert.equal(await Txn.countDocuments({ type: 'CONSUMPTION' }), 1);
  });

  await t.test('served and cancelled orders cannot be changed by the kitchen', async () => {
    await waiter('PATCH', `/waiter/orders/${id}/served`);
    for (const status of ['PREPARING', 'READY']) assert.equal((await set(status)).status, 409);
    assert.deepEqual(await queue(), []);
    assert.equal((await kitchen('GET', '/kitchen/orders?status=SERVED')).data.length, 1);
    assert.equal(await track(), 'SERVED');
    await Order.updateOne({ _id: id }, { status: 'CANCELLED' });
    for (const status of ['PREPARING', 'READY']) assert.equal((await set(status)).status, 409);
  });

  await t.test('dashboard counts, delay rule and oldest-first order', async () => {
    const make = (number, status, minutesAgo) => Order.collection.insertOne({
      restaurantId: new mongoose.Types.ObjectId(table.restaurantId), tableId: new mongoose.Types.ObjectId(table._id),
      orderNumber: number, status, source: 'WAITER', items: [{ name: 'Dal', quantity: 1 }],
      createdAt: new Date(Date.now() - minutesAgo * 60000), updatedAt: new Date(),
    });
    await make('NEW', 'ACCEPTED', 2); await make('OLD', 'PREPARING', 45); await make('DONE', 'READY', 45); await make('WAIT', 'PLACED', 45);
    const d = (await kitchen('GET', '/kitchen/dashboard')).data;
    assert.deepEqual([d.incoming, d.preparing, d.ready, d.delayed, d.delayMinutes], [1, 1, 1, 1, 20]);
    assert.deepEqual((await queue()).map((o) => o.orderNumber).slice(0, 3).sort(), ['DONE', 'NEW', 'OLD']);
    assert.equal((await queue()).at(-1).orderNumber, 'NEW');
  });
});
