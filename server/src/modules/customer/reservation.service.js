import crypto from 'node:crypto';
import Table from '../../models/Table.js';
import Reservation, { RESERVATION_STATUS as R } from '../../models/Reservation.js';
import { env } from '../../config/env.js';
import { badRequest, conflict, notFoundError } from '../../shared/utils/http.js';
import { addDays, dayKey, startOfDay } from '../../shared/utils/dates.js';
import { runInTransaction } from '../../shared/services/inventoryEngine.service.js';
import { emit } from '../../shared/services/socket.service.js';
import { RULES, lockTable, openOrders, phoneKey } from '../../shared/services/tableHold.service.js';

const MINUTE = 60000;
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/** Turns a restaurant-local date and time into a booking window, or throws. */
function slot(date, time) {
  const today = dayKey();
  if (date < today || date > addDays(today, RULES.maxDaysAhead)) throw badRequest(`Choose a date within the next ${RULES.maxDaysAhead} days`);
  const m = minutes(time);
  if (m < minutes(RULES.open) || m > minutes(RULES.close) - RULES.durationMin) {
    const last = minutes(RULES.close) - RULES.durationMin;
    const text = `${Math.floor(last / 60)}:${String(last % 60).padStart(2, '0')}`;
    throw badRequest(`Bookings start between ${RULES.open} and ${text}`);
  }
  const startAt = new Date(startOfDay(date).getTime() + m * MINUTE);
  if (startAt - Date.now() < RULES.minNoticeMin * MINUTE) throw badRequest(`Book at least ${RULES.minNoticeMin} minutes ahead`);
  return { startAt, endAt: new Date(startAt.getTime() + RULES.durationMin * MINUTE) };
}

/** Tables already booked for an overlapping time, plus tables in use now if the slot begins soon. */
async function takenTables({ startAt, endAt }, session = null) {
  const booked = await Reservation.find({
    status: { $in: [R.BOOKED, R.SEATED] }, startAt: { $lt: endAt }, endAt: { $gt: startAt },
  }).session(session).lean();
  // A BOOKED slot nobody claimed within the grace period is free again.
  const live = booked.filter((b) => b.status === R.SEATED || b.startAt.getTime() + RULES.graceMin * MINUTE >= Date.now());
  const taken = new Set(live.map((b) => String(b.tableId)));
  if (startAt - Date.now() < RULES.durationMin * MINUTE) {
    for (const o of await openOrders({}, session)) taken.add(String(o.tableId));
  }
  return taken;
}

export async function availability({ date, time, partySize }) {
  const window = slot(date, time);
  const [tables, taken] = await Promise.all([
    Table.find({ capacity: { $gte: partySize } }).sort({ capacity: 1, tableNumber: 1 }).lean(),
    takenTables(window),
  ]);
  return tables.filter((t) => !taken.has(String(t._id)))
    .map((t) => ({ id: String(t._id), tableNumber: t.tableNumber, capacity: t.capacity }));
}

async function present(booking) {
  const table = await Table.findById(booking.tableId).lean();
  const expired = booking.status === R.BOOKED && booking.startAt.getTime() + RULES.graceMin * MINUTE < Date.now();
  return {
    tableNumber: table?.tableNumber ?? null,
    customerName: booking.customerName,
    partySize: booking.partySize,
    startAt: booking.startAt,
    endAt: booking.endAt,
    status: expired ? 'EXPIRED' : booking.status,
    graceMin: RULES.graceMin,
  };
}

export async function create({ customerName, customerPhone, tableId, date, time, partySize, requestId }) {
  // Derived from requestId, so a double click returns the same booking.
  const token = crypto.createHmac('sha256', env.jwtSecret).update(`reserve:${requestId}`).digest('hex').slice(0, 40);
  const tokenHash = sha256(token);
  const existing = await Reservation.findOne({ tokenHash });
  if (existing) return { ...(await present(existing)), token };

  const window = slot(date, time);
  const table = await Table.findById(tableId).lean();
  if (!table) throw badRequest('That table does not exist');
  if (table.capacity < partySize) throw badRequest(`Table ${table.tableNumber} seats only ${table.capacity}`);

  const key = phoneKey(customerPhone);
  const upcoming = await Reservation.countDocuments({ phoneKey: key, status: R.BOOKED, startAt: { $gt: new Date() } });
  if (upcoming >= 2) throw conflict('This phone number already has 2 upcoming bookings');

  let booking;
  try {
    await runInTransaction(async (session) => {
      await lockTable(table._id, session);
      if ((await takenTables(window, session)).has(String(table._id))) {
        throw conflict(`Table ${table.tableNumber} is no longer free at that time. Choose another.`);
      }
      [booking] = await Reservation.create([{ ...window, tableId: table._id, customerName, customerPhone, phoneKey: key, partySize, tokenHash }], { session });
    });
  } catch (err) {
    const twin = await Reservation.findOne({ tokenHash });
    if (!twin) throw err;
    booking = twin;
  }
  emit('table:statusUpdated', { tableId: String(table._id) }, ['ADMIN', 'WAITER']);
  return { ...(await present(booking)), token };
}

const byToken = async (token) => {
  const booking = /^[a-f0-9]{40}$/.test(token) ? await Reservation.findOne({ tokenHash: sha256(token) }) : null;
  if (!booking) throw notFoundError('Booking not found. Check your link.');
  return booking;
};

export const get = async (token) => present(await byToken(token));

export async function cancel(token) {
  const booking = await byToken(token);
  if (booking.status !== R.BOOKED && booking.status !== R.CANCELLED) throw conflict('This booking can no longer be cancelled');
  booking.status = R.CANCELLED;
  await booking.save();
  emit('table:statusUpdated', { tableId: String(booking.tableId) }, ['ADMIN', 'WAITER']);
  return present(booking);
}
