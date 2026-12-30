import crypto from 'node:crypto';
import Restaurant from '../../models/Restaurant.js';
import Table from '../../models/Table.js';
import MenuCategory from '../../models/MenuCategory.js';
import MenuItem from '../../models/MenuItem.js';
import Order from '../../models/Order.js';
import Bill from '../../models/Bill.js';
import Payment from '../../models/Payment.js';
import { ORDER_STATUS as S } from '../../shared/constants/orderStatus.js';
import { TABLE_STATUS as T } from '../../shared/constants/tableStatus.js';
import { PAYMENT_STATUS as P } from '../../shared/constants/paymentStatus.js';
import { ROLES } from '../../shared/constants/roles.js';
import { ApiError, conflict, notFoundError } from '../../shared/utils/http.js';
import { consumeForOrder, reverseForOrder, runInTransaction } from '../../shared/services/inventoryEngine.service.js';
import { emit } from '../../shared/services/socket.service.js';
import Reservation, { RESERVATION_STATUS as R } from '../../models/Reservation.js';
import { RULES, activeHolds, completeSeated, lockTable } from '../../shared/services/tableHold.service.js';
import { objectId } from './waiter.validation.js';
import { priceNow, totalSaved } from '../../shared/utils/offers.js';
import { shortIngredient, soldOutIds } from '../../shared/services/soldOut.service.js';

export const MAX_WAITER_DISCOUNT = 10; // percent; an Admin may go higher

const paise = (amount) => Math.round(amount * 100);
const money = (value) => value / 100;
const found = (doc, what) => { if (!doc) throw notFoundError(`${what} not found`); return doc; };
const notify = (event, payload) => emit(event, payload, [ROLES.ADMIN, ROLES.WAITER, ROLES.KITCHEN]);

/*
 * An order stays "open" until it is cancelled, or served AND paid.
 * Tables and dashboard counts are all built on this one rule.
 */
async function openOrders(filter = {}) {
  const orders = await Order.find({ ...filter, status: { $ne: S.CANCELLED } }).sort({ createdAt: 1 }).lean();
  const paid = await Bill.find({ orderId: { $in: orders.map((o) => o._id) }, paymentStatus: P.PAID }).lean();
  const settled = new Set(paid.map((b) => String(b.orderId)));
  return orders.filter((o) => !settled.has(String(o._id)));
}

async function withDetails(orders) {
  const [tables, bills] = await Promise.all([
    Table.find({ _id: { $in: orders.map((o) => o.tableId) } }).lean(),
    Bill.find({ orderId: { $in: orders.map((o) => o._id) } }).lean(),
  ]);
  const tableById = new Map(tables.map((t) => [String(t._id), t]));
  const billByOrder = new Map(bills.map((b) => [String(b.orderId), b]));
  // Only what the waiter screen needs: no phone numbers.
  return orders.map((o) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    tableId: String(o.tableId),
    tableNumber: tableById.get(String(o.tableId))?.tableNumber,
    customerName: o.customerName,
    source: o.source,
    status: o.status,
    items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, notes: i.notes })),
    subtotal: o.subtotal,
    createdAt: o.createdAt,
    billId: billByOrder.has(String(o._id)) ? String(billByOrder.get(String(o._id))._id) : null,
  }));
}

const one = async (id) => (await withDetails([await Order.findById(id).lean()]))[0];

export async function listOrders(scope) {
  const orders = scope === 'all'
    ? await Order.find().sort({ createdAt: -1 }).limit(100).lean()
    : await openOrders();
  return withDetails(orders);
}

export async function listTables() {
  const [tables, open, holds] = await Promise.all([Table.find().sort({ tableNumber: 1 }).lean(), openOrders(), activeHolds()]);
  const detailed = await withDetails(open);
  return tables.map((t) => {
    const orders = detailed.filter((o) => o.tableId === String(t._id));
    return {
      id: String(t._id),
      tableNumber: t.tableNumber,
      capacity: t.capacity,
      // A website order makes the table occupied even before anyone updates the table record.
      status: orders.length ? T.OCCUPIED
        : holds.some((h) => String(h.tableId) === String(t._id)) && t.status === T.AVAILABLE ? T.RESERVED : t.status,
      orders,
    };
  });
}

export async function getDashboard() {
  const [tables, unpaid] = await Promise.all([listTables(), Bill.find({ paymentStatus: P.UNPAID }).lean()]);
  const open = tables.flatMap((t) => t.orders);
  return {
    activeTables: tables.filter((t) => t.status === T.OCCUPIED).length,
    availableTables: tables.filter((t) => t.status === T.AVAILABLE).length,
    awaitingAttention: open.filter((o) => o.status === S.PLACED).length,
    readyToServe: open.filter((o) => o.status === S.READY).length,
    pendingBills: unpaid.length + open.filter((o) => o.status === S.SERVED && !o.billId).length,
  };
}

export async function setTableStatus(id, status) {
  const table = found(await Table.findById(objectId(id)), 'Table');
  if (status !== T.OCCUPIED && (await openOrders({ tableId: table._id })).length) {
    throw conflict(`Table ${table.tableNumber} still has an active order or unpaid bill`);
  }
  table.status = status;
  await table.save();
  if (status === T.AVAILABLE) await completeSeated(table._id); // the reserved party has left
  notify('table:statusUpdated', { tableId: id, status });
  return { id, status };
}

// Same visibility rules as the customer menu: not removed, available, in a visible category.
async function orderableDishes(filter = {}) {
  const categories = await MenuCategory.find({ isActive: true }).lean();
  const dishes = await MenuItem.find({ ...filter, isActive: true, isAvailable: true, categoryId: { $in: categories.map((c) => c._id) } })
    .sort({ name: 1 }).lean();
  const soldOut = await soldOutIds(dishes.map((d) => d._id));
  return dishes.filter((d) => !soldOut.has(String(d._id)));
}

export async function listMenu() {
  return (await orderableDishes()).map((i) => ({ id: String(i._id), name: i.name, price: priceNow(i) }));
}

// Names, prices and tax always come from the database, never from the browser.
async function priceItems(items, restaurantId) {
  const dishes = await orderableDishes({ _id: { $in: items.map((i) => i.menuItemId) }, restaurantId });
  const byId = new Map(dishes.map((d) => [String(d._id), d]));
  let subtotal = 0;
  const lines = items.map((i) => {
    const dish = byId.get(i.menuItemId);
    if (!dish) throw conflict('One of the items is no longer available');
    const unitPrice = priceNow(dish);
    subtotal += paise(unitPrice) * i.quantity;
    return { menuItemId: dish._id, name: dish.name, quantity: i.quantity, unitPrice, originalPrice: dish.price, notes: i.notes };
  });
  const short = await shortIngredient(lines);
  if (short) throw conflict(`Not enough ${short} in stock for this order`);
  const restaurant = await Restaurant.findById(restaurantId).lean();
  const tax = Math.round((subtotal * (restaurant?.taxPercent || 0)) / 100);
  return { items: lines, subtotal: money(subtotal), tax: money(tax), discount: 0, total: money(subtotal + tax) };
}

export async function createOrder({ requestId, tableId, customerName, items }) {
  // The order number comes from requestId, and it is unique, so a retry cannot create a second order.
  const orderNumber = `POS-${crypto.createHash('sha256').update(requestId).digest('hex').slice(0, 10).toUpperCase()}`;
  const previous = await Order.findOne({ orderNumber }).lean();
  if (previous) return one(previous._id);

  const table = found(await Table.findById(tableId), 'Table');
  const priced = await priceItems(items, table.restaurantId);
  let order;
  try {
    order = await Order.create({
      ...priced, orderNumber, restaurantId: table.restaurantId, tableId: table._id,
      customerName, source: 'WAITER', status: S.PLACED,
    });
  } catch (error) {
    const twin = error.code === 11000 && (await Order.findOne({ orderNumber }).lean());
    if (twin) return one(twin._id);
    throw error;
  }
  table.status = T.OCCUPIED;
  await table.save();
  notify('order:created', { id: String(order._id), orderNumber });
  return one(order._id);
}

/* Changes an order only if it is still in an allowed status (safe against double clicks and other screens). */
async function changeOrder(id, from, update, action) {
  const updated = await Order.findOneAndUpdate(
    { _id: objectId(id), status: { $in: from } }, update, { returnDocument: 'after' },
  );
  if (updated) return updated;
  const current = found(await Order.findById(id), 'Order');
  if (update.status && current.status === update.status) return current; // already done
  throw conflict(`Cannot ${action} an order that is ${current.status}`);
}

/* Team policy: ingredients are deducted once, when the order becomes ACCEPTED. */
export async function sendToKitchen(id, userId) {
  const order = found(await Order.findById(objectId(id)), 'Order');
  if (order.status === S.ACCEPTED) return one(id);
  if (order.status !== S.PLACED) throw conflict(`Cannot send an order that is ${order.status}`);

  await consumeForOrder(order, userId); // throws if stock is short, so the order stays PLACED
  try {
    await changeOrder(id, [S.PLACED], { status: S.ACCEPTED }, 'send');
  } catch (error) {
    await reverseForOrder(id, userId); // it was cancelled while we were deducting
    throw error;
  }
  await Table.findByIdAndUpdate(order.tableId, { status: T.OCCUPIED });
  notify('order:confirmed', { id });
  notify('inventory:updated', {});
  return one(id);
}

export async function markServed(id) {
  await changeOrder(id, [S.READY], { status: S.SERVED }, 'serve');
  notify('order:statusUpdated', { id, status: S.SERVED });
  return one(id);
}

export async function cancelOrder(id, userId) {
  await changeOrder(id, [S.PLACED, S.ACCEPTED], { status: S.CANCELLED }, 'cancel');
  await reverseForOrder(id, userId); // puts stock back once; does nothing if none was taken
  notify('order:statusUpdated', { id, status: S.CANCELLED });
  return one(id);
}

export async function replaceItems(id, items) {
  const order = found(await Order.findById(objectId(id)), 'Order');
  await changeOrder(id, [S.PLACED], await priceItems(items, order.restaurantId), 'edit');
  notify('order:statusUpdated', { id, status: S.PLACED });
  return one(id);
}

const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

async function billView(bill) {
  const [order, payment] = await Promise.all([
    Order.findById(bill.orderId).lean(),
    Payment.findOne({ billId: bill._id }).lean(),
  ]);
  const table = await Table.findById(order?.tableId).lean();
  return {
    id: String(bill._id),
    orderNumber: order?.orderNumber,
    tableNumber: table?.tableNumber,
    items: order?.items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice })) ?? [],
    subtotal: bill.subtotal,
    discount: bill.discount,
    discountPercent: percent(bill.discount, bill.subtotal),
    tax: bill.tax,
    taxRatePercent: percent(bill.tax, bill.subtotal - bill.discount),
    total: bill.total,
    saved: totalSaved(order?.items, bill.discount),
    paymentStatus: bill.paymentStatus,
    method: payment?.method ?? null,
    reference: payment?.reference || null,
    paidAt: payment?.createdAt ?? null,
  };
}

export async function listBills() {
  const bills = await Bill.find().sort({ createdAt: -1 }).limit(100).lean();
  return Promise.all(bills.map(billView));
}

export async function generateBill({ orderId, discountPercent }, user) {
  const existing = await Bill.findOne({ orderId }).lean();
  if (existing) return billView(existing);

  const order = found(await Order.findById(orderId).lean(), 'Order');
  if (order.status !== S.SERVED) throw conflict('Serve the order before billing it');
  if (user.role !== ROLES.ADMIN && discountPercent > MAX_WAITER_DISCOUNT) {
    throw new ApiError(403, `Maximum discount is ${MAX_WAITER_DISCOUNT}%`, 'FORBIDDEN');
  }
  // Work in paise. The tax rate is the one the guest saw when ordering.
  const subtotal = paise(order.subtotal);
  const discount = Math.round((subtotal * discountPercent) / 100);
  const rate = order.subtotal ? order.tax / order.subtotal : 0;
  const tax = Math.round((subtotal - discount) * rate);
  const amounts = { discount: money(discount), tax: money(tax), total: money(subtotal - discount + tax) };

  try {
    await runInTransaction(async (session) => {
      await Bill.create([{ orderId, subtotal: order.subtotal, ...amounts, paymentStatus: P.UNPAID }], { session });
      // Keep the order in step, so customer tracking shows the same total.
      await Order.updateOne({ _id: orderId }, amounts, { session });
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return billView(await Bill.findOne({ orderId }).lean());
}

export async function recordPayment(id, { method, reference }) {
  objectId(id);
  // The bill and its payment are saved together, and only an UNPAID bill can be paid.
  await runInTransaction(async (session) => {
    const bill = await Bill.findOneAndUpdate(
      { _id: id, paymentStatus: P.UNPAID }, { paymentStatus: P.PAID }, { returnDocument: 'after', session },
    );
    if (bill) await Payment.create([{ billId: bill._id, amount: bill.total, method, reference }], { session });
  });
  const bill = found(await Bill.findById(id).lean(), 'Bill');
  const payment = await Payment.findOne({ billId: id }).lean();
  if (payment?.method !== method) throw conflict('This bill is already paid');
  const paidOrder = await Order.findById(bill.orderId).lean();
  if (paidOrder && !(await openOrders({ tableId: paidOrder.tableId })).length) await completeSeated(paidOrder.tableId);
  notify('order:statusUpdated', { id: String(bill.orderId), paymentStatus: P.PAID });
  return billView(bill);
}

/* Table bookings for today onwards. Staff may see phone numbers to contact guests. */
export async function listReservations() {
  const rows = await Reservation.find({
    status: { $in: [R.BOOKED, R.SEATED] }, endAt: { $gt: new Date() },
  }).sort({ startAt: 1 }).limit(100).lean();
  const tables = await Table.find({ _id: { $in: rows.map((r) => r.tableId) } }).lean();
  const number = new Map(tables.map((t) => [String(t._id), t.tableNumber]));
  return rows
    .filter((r) => r.status === R.SEATED || r.startAt.getTime() + RULES.graceMin * 60000 >= Date.now())
    .map((r) => ({
      id: String(r._id), tableNumber: number.get(String(r.tableId)), customerName: r.customerName,
      customerPhone: r.customerPhone, partySize: r.partySize, startAt: r.startAt, status: r.status,
    }));
}

export async function updateReservation(id, action) {
  const booking = found(await Reservation.findById(objectId(id)), 'Booking');
  if (action === 'cancel') {
    if (booking.status !== R.BOOKED) throw conflict('Only a waiting booking can be cancelled');
    booking.status = R.CANCELLED;
    await booking.save();
  } else {
    if (booking.status !== R.BOOKED) throw conflict('This booking is not waiting for arrival');
    if (booking.startAt - Date.now() > RULES.holdBeforeMin * 60000) throw conflict('It is too early to seat this booking');
    await runInTransaction(async (session) => {
      await lockTable(booking.tableId, session);
      if ((await openOrders({ tableId: booking.tableId })).length) throw conflict('That table still has an open order');
      await Reservation.updateOne({ _id: booking._id }, { status: R.SEATED }, { session });
      await Table.updateOne({ _id: booking.tableId }, { status: T.OCCUPIED }, { session });
    });
  }
  notify('table:statusUpdated', { tableId: String(booking.tableId) });
  return { id };
}
