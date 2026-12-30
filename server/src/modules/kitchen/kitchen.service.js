import Order from '../../models/Order.js';
import Table from '../../models/Table.js';
import { ORDER_STATUS as S } from '../../shared/constants/orderStatus.js';
import { ROLES } from '../../shared/constants/roles.js';
import { conflict, notFoundError } from '../../shared/utils/http.js';
import { dayKey, startOfDay } from '../../shared/utils/dates.js';
import { emit } from '../../shared/services/socket.service.js';
import { TICKET_STATUSES } from './kitchen.validation.js';

/** A ticket is delayed if it is still not ready this long after the guest ordered. */
export const DELAY_MINUTES = 20;

const ACTIVE = [S.ACCEPTED, S.PREPARING, S.READY];
const COOKING = [S.ACCEPTED, S.PREPARING];
// Each status the kitchen may set, and the only status it may come from.
const COMES_FROM = { [S.PREPARING]: S.ACCEPTED, [S.READY]: S.PREPARING };

// Only these fields leave the database: no guest name, phone number or prices.
const FIELDS = 'orderNumber tableId source status items.name items.quantity items.notes createdAt updatedAt';

async function toTickets(orders) {
  const tables = await Table.find({ _id: { $in: orders.map((o) => o.tableId) } }).select('tableNumber').lean();
  const numbers = new Map(tables.map((t) => [String(t._id), t.tableNumber]));
  return orders.map((o) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    tableNumber: numbers.get(String(o.tableId)) ?? null,
    source: o.source,
    status: o.status,
    items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, notes: i.notes || '' })),
    createdAt: o.createdAt,
    // While a ticket is in the kitchen nothing but a status change edits the order.
    statusSince: o.updatedAt,
  }));
}

const today = () => startOfDay(dayKey());

/** Without a status: the live queue, oldest first. SERVED: today's only, newest first. */
export async function listOrders(status) {
  const served = status === S.SERVED;
  const filter = { status: status ?? { $in: ACTIVE } };
  if (served) filter.createdAt = { $gte: today() };
  const query = Order.find(filter).select(FIELDS).sort({ createdAt: served ? -1 : 1 });
  if (served) query.limit(100);
  return toTickets(await query.lean());
}

export async function getDashboard() {
  const late = new Date(Date.now() - DELAY_MINUTES * 60000);
  const [incoming, preparing, ready, servedToday, delayed, recent] = await Promise.all([
    Order.countDocuments({ status: S.ACCEPTED }),
    Order.countDocuments({ status: S.PREPARING }),
    Order.countDocuments({ status: S.READY }),
    Order.countDocuments({ status: S.SERVED, createdAt: { $gte: today() } }),
    Order.countDocuments({ status: { $in: COOKING }, createdAt: { $lte: late } }),
    Order.find({ status: { $in: TICKET_STATUSES }, updatedAt: { $gte: today() } })
      .select(FIELDS).sort({ updatedAt: -1 }).limit(8).lean(),
  ]);
  return {
    incoming, preparing, ready, servedToday, delayed,
    delayMinutes: DELAY_MINUTES,
    serverTime: new Date(),
    recent: await toTickets(recent),
  };
}

export async function updateStatus(id, status) {
  // Matching on the current status makes this safe against double clicks, two screens
  // and a waiter cancelling at the same moment: only one of them can win.
  const updated = await Order.findOneAndUpdate(
    { _id: id, status: COMES_FROM[status] }, { status }, { returnDocument: 'after' },
  ).select(FIELDS).lean();

  if (!updated) {
    const current = await Order.findById(id).select(FIELDS).lean();
    if (!current) throw notFoundError('Order not found');
    // A repeated request changes nothing and is not broadcast again.
    if (current.status === status) return { ticket: (await toTickets([current]))[0], changed: false };
    throw conflict(`Cannot mark an order ${status} while it is ${current.status}`);
  }

  const [ticket] = await toTickets([updated]);
  // Sent only after the save. Customers are not on sockets; their tracking page polls.
  const staff = [ROLES.ADMIN, ROLES.WAITER, ROLES.KITCHEN];
  emit('order:statusUpdated', { id: ticket.id, status }, staff);
  if (status === S.READY) {
    emit('order:ready', { id: ticket.id, orderNumber: ticket.orderNumber, tableNumber: ticket.tableNumber }, staff);
  }
  return { ticket, changed: true };
}
