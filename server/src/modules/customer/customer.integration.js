// End-to-end API check, including the real Admin routes. Needs a throwaway database ending in "_test" (it is dropped).
//   TEST_MONGO_URI="..." node --test src/modules/customer/customer.integration.js
// Not named *.test.js on purpose: "npm test" would run it at the same time as admin.test.js on one database.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const uri = process.env.TEST_MONGO_URI;

test('customer API with admin data', { skip: !uri && 'TEST_MONGO_URI not set' }, async (t) => {
  process.env.JWT_SECRET ||= 'test-secret';
  assert.match(new URL(uri).pathname, /_test$/, 'refusing to drop a database not ending in _test');
  const express = (await import('express')).default;
  const cookieParser = (await import('cookie-parser')).default;
  const mongoose = (await import('mongoose')).default;
  const bcrypt = (await import('bcryptjs')).default;
  const { default: app } = await import('../../app.js');
  const { default: routes } = await import('./customer.routes.js');
  const { connectDb } = await import('../../config/db.js');
  const { errorHandler } = await import('../../middleware/error.middleware.js');
  const User = (await import('../../models/User.js')).default;
  const Order = (await import('../../models/Order.js')).default;

  await connectDb(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  // Mounts the customer router in front of the app, so this passes before and after integrate.mjs.
  const root = express();
  root.use('/api/customer', express.json(), cookieParser(), routes, errorHandler);
  root.use(app);
  const server = root.listen(0);
  t.after(async () => { server.close(); await mongoose.disconnect(); });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  let cookie = '';
  const call = async (method, path, body) => {
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body && JSON.stringify(body),
    });
    if (res.headers.get('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
    return { status: res.status, ...(await res.json()) };
  };

  await User.create({ name: 'A', email: 'a@x.io', role: 'ADMIN', passwordHash: await bcrypt.hash('password123', 4) });
  assert.equal((await call('POST', '/auth/login', { email: 'a@x.io', password: 'password123' })).status, 200);
  await call('PATCH', '/admin/restaurant', { name: 'Test House', taxPercent: 5 });
  const category = (await call('POST', '/admin/categories', { name: 'Main Course' })).data;
  const dish = (await call('POST', '/admin/menu', { name: 'Dal', price: 200, categoryId: category._id })).data;
  const table = (await call('POST', '/admin/tables', { tableNumber: 1, capacity: 4 })).data;
  const reserved = (await call('POST', '/admin/tables', { tableNumber: 2, capacity: 2, status: 'RESERVED' })).data;
  const menu = async () => (await call('GET', '/customer/menu')).data;
  const order = (extra = {}) => ({
    customerName: 'Asha Patel', customerPhone: '98765 43210', tableId: table._id,
    requestId: crypto.randomUUID(), items: [{ menuItemId: dish._id, quantity: 2 }], ...extra,
  });

  await t.test('admin changes reach the customer menu', async () => {
    assert.equal((await menu()).items[0].price, 200);
    await call('PATCH', `/admin/menu/${dish._id}`, { price: 250, description: 'New', image: 'https://example.com/d.jpg' });
    const item = (await menu()).items[0];
    assert.deepEqual([item.price, item.description, item.image], [250, 'New', 'https://example.com/d.jpg']);
    const other = (await call('POST', '/admin/categories', { name: 'Specials' })).data;
    await call('PATCH', `/admin/menu/${dish._id}`, { categoryId: other._id });
    assert.equal((await menu()).items[0].categorySlug, 'specials');
    await call('PATCH', `/admin/categories/${other._id}`, { isActive: false });
    assert.equal((await menu()).items.length, 0);
    await call('PATCH', `/admin/categories/${other._id}`, { isActive: true });
  });

  await t.test('only orderable tables are offered, without QR tokens', async () => {
    const tables = (await call('GET', '/customer/tables')).data;
    assert.deepEqual(tables.filter((x) => x.available).map((x) => x.tableNumber), [1]);
    assert.equal(tables[0].qrToken, undefined);
    assert.equal((await call('GET', `/customer/tables?qr=${table.qrToken}`)).data.length, 1);
    assert.equal((await call('GET', '/customer/tables?qr=wrong')).data.length, 0);
    assert.equal((await call('POST', '/customer/orders', order({ tableId: reserved._id }))).status, 409);
  });

  await t.test('server prices the order, stores it once and hides private data', async () => {
    const body = order({ total: 1, items: [{ menuItemId: dish._id, quantity: 2, unitPrice: 1, notes: 'Less spicy' }] });
    const [a, b] = await Promise.all([call('POST', '/customer/orders', body), call('POST', '/customer/orders', body)]);
    assert.equal(a.status, 201);
    assert.equal(a.data.trackingToken, b.data.trackingToken);
    assert.equal(await Order.countDocuments(), 1);
    assert.deepEqual([a.data.subtotal, a.data.tax, a.data.total, a.data.status], [500, 25, 525, 'PLACED']);
    const seen = await call('GET', `/customer/orders/${a.data.trackingToken}`);
    assert.equal(seen.data.items[0].notes, 'Less spicy');
    assert.ok(!JSON.stringify(seen.data).includes('9876543210'));
    const adminView = (await call('GET', '/admin/orders')).data;
    assert.equal(adminView[0].customerPhone, '9876543210');
    assert.equal(adminView[0].tableId.tableNumber, 1);
    for (const status of ['ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED']) {
      // Stands in for the waiter and kitchen APIs, which are not built yet.
      await Order.updateOne({}, { status });
      assert.equal((await call('GET', `/customer/orders/${a.data.trackingToken}`)).data.status, status);
    }
    assert.equal((await call('GET', `/customer/orders/${a.data.orderNumber}`)).status, 404);
  });

  const free = async (phone) => (await call('POST', '/customer/tables', { phone })).data.find((x) => x.tableNumber === 1).available;

  await t.test('a table in use accepts only the same phone number', async () => {
    await Order.updateOne({}, { status: 'SERVED' });
    assert.equal(await free(), false);
    assert.equal(await free('+91 98765 43210'), true);
    const stranger = order({ customerName: 'Someone Else', customerPhone: '9000000000' });
    assert.equal((await call('POST', '/customer/orders', stranger)).status, 409);
    assert.equal((await call('POST', '/customer/orders', order({ qrToken: table.qrToken, customerPhone: '9000000000' }))).status, 409);
    assert.equal((await call('POST', '/customer/orders', order({ customerPhone: '+919876543210' }))).status, 201);
    await Order.updateMany({}, { status: 'CANCELLED' });
    assert.equal(await free(), true);
    const [a1, b1] = await Promise.all(['9111111111', '9222222222'].map((customerPhone) => call('POST', '/customer/orders', order({ customerPhone }))));
    assert.deepEqual([a1.status, b1.status].sort(), [201, 409]);
    await Order.deleteMany({ orderNumber: { $ne: (await Order.findOne().sort({ createdAt: 1 })).orderNumber } });
    await Order.updateMany({}, { status: 'CANCELLED' });
  });

  await t.test('reservations: no double booking, held for the guest, claimed by ordering', async () => {
    const Reservation = (await import('../../models/Reservation.js')).default;
    const { dayKey, addDays } = await import('../../shared/utils/dates.js');
    const slot = { date: addDays(dayKey(), 1), time: '19:00', partySize: 2 };
    const book = (extra = {}) => call('POST', '/customer/reservations', {
      ...slot, tableId: table._id, customerName: 'Ravi Kumar', customerPhone: '9333333333', requestId: crypto.randomUUID(), ...extra,
    });
    const [x, y] = await Promise.all([book(), book({ customerPhone: '9444444444' })]);
    assert.deepEqual([x.status, y.status].sort(), [201, 409]);
    assert.equal((await book({ time: '20:00', customerPhone: '9555555555' })).status, 409);
    assert.equal((await book({ time: '23:00' })).status, 400);
    assert.equal((await book({ date: addDays(dayKey(), -1) })).status, 400);
    const open = (await call('POST', '/customer/reservations/availability', slot)).data;
    assert.ok(!open.some((o) => o.tableNumber === 1));

    // Move the booking to "starting in 20 minutes".
    const winner = x.status === 201 ? '9333333333' : '9444444444';
    await Reservation.updateOne({}, { startAt: new Date(Date.now() + 20 * 60000), endAt: new Date(Date.now() + 110 * 60000) });
    assert.equal(await free(), false);
    assert.equal(await free(winner), true);
    assert.equal((await call('POST', '/customer/orders', order({ customerPhone: '9000000000' }))).status, 409);
    assert.equal((await call('POST', '/customer/orders', order({ customerPhone: winner }))).status, 201);
    assert.equal((await Reservation.findOne()).status, 'SEATED');

    // Waiter serves, bills and takes payment: the table and booking are released.
    const placed = await Order.findOne({ customerPhone: winner });
    await Order.updateOne({ _id: placed._id }, { status: 'SERVED' });
    const bill = (await call('POST', '/waiter/bills', { orderId: String(placed._id) })).data;
    assert.equal((await call('PATCH', `/waiter/bills/${bill.id}/payment`, { method: 'CASH' })).status, 200);
    assert.equal((await Reservation.findOne()).status, 'COMPLETED');
    assert.equal(await free(), true);
    await Order.deleteOne({ _id: placed._id });
  });

  await t.test('an unclaimed booking expires and a waiter can manage bookings', async () => {
    const Reservation = (await import('../../models/Reservation.js')).default;
    const base = { tableId: table._id, customerName: 'Late Guest', customerPhone: '9666666666', phoneKey: '9666666666', partySize: 2 };
    await Reservation.create({ ...base, startAt: new Date(Date.now() - 45 * 60000), endAt: new Date(Date.now() + 45 * 60000), tokenHash: 'a' });
    assert.equal(await free(), true);
    const due = await Reservation.create({ ...base, startAt: new Date(Date.now() + 10 * 60000), endAt: new Date(Date.now() + 100 * 60000), tokenHash: 'b' });
    assert.equal((await call('GET', '/waiter/reservations')).data.length, 1);
    assert.equal((await call('GET', '/waiter/tables')).data.find((x) => x.tableNumber === 1).status, 'RESERVED');
    assert.equal((await call('PATCH', `/waiter/reservations/${due._id}/seat`)).status, 200);
    assert.equal(await free(), false);
    await call('PATCH', `/waiter/tables/${table._id}/status`, { status: 'AVAILABLE' });
    assert.equal(await free(), true);
  });

  await t.test('bad or stale orders are rejected', async () => {
    for (const bad of [{ customerName: '' }, { customerPhone: '12' }, { items: [] }, { tableId: '' },
      { items: [{ menuItemId: dish._id, quantity: 0 }] }, { items: [{ menuItemId: dish._id, quantity: 1.5 }] }]) {
      assert.equal((await call('POST', '/customer/orders', order(bad))).status, 400, JSON.stringify(bad));
    }
    assert.equal((await call('POST', '/customer/orders', order({ expectedTotal: 420 }))).status, 409);
    await call('PATCH', `/admin/menu/${dish._id}`, { isAvailable: false });
    assert.equal((await menu()).items[0].isAvailable, false);
    assert.equal((await call('POST', '/customer/orders', order())).status, 409);
    await call('DELETE', `/admin/menu/${dish._id}`);
    assert.equal((await menu()).items.length, 0);
    assert.equal((await call('GET', `/customer/menu/${dish._id}`)).status, 404);
    assert.equal((await call('POST', '/customer/orders', order())).status, 409);
    assert.equal(await Order.countDocuments(), 1);
  });
});
