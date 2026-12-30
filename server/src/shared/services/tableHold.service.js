// One place that decides who may use a table right now. Customer and waiter modules both use it.
import Table from '../../models/Table.js';
import Order from '../../models/Order.js';
import Bill from '../../models/Bill.js';
import Reservation, { RESERVATION_STATUS as R } from '../../models/Reservation.js';
import { ORDER_STATUS as S } from '../constants/orderStatus.js';
import { PAYMENT_STATUS as P } from '../constants/paymentStatus.js';

const MINUTE = 60000;
export const RULES = Object.freeze({
  durationMin: 90, // length of one booking
  holdBeforeMin: 60, // walk-ins are blocked this long before a booking
  graceMin: 30, // a booking not claimed this long after its start is released
  minNoticeMin: 30,
  maxDaysAhead: 14,
  open: '10:00',
  close: '23:00', // last booking starts durationMin before this
  abandonedOrderHours: 6, // an unpaid order older than this no longer locks its table
});

/** Same guest whether or not the country code was typed. */
export const phoneKey = (phone) => String(phone ?? '').replace(/\D/g, '').slice(-10);

/** Orders still using a table: not cancelled, not paid, and recent. */
export async function openOrders(filter = {}, session = null) {
  const orders = await Order.find({
    ...filter,
    status: { $ne: S.CANCELLED },
    createdAt: { $gte: new Date(Date.now() - RULES.abandonedOrderHours * 60 * MINUTE) },
  }).session(session).lean();
  const paid = await Bill.find({ orderId: { $in: orders.map((o) => o._id) }, paymentStatus: P.PAID }).session(session).lean();
  const settled = new Set(paid.map((b) => String(b.orderId)));
  return orders.filter((o) => !settled.has(String(o._id)));
}

/** Reservations that are holding a table at this moment. */
export function activeHolds(filter = {}, session = null, now = Date.now()) {
  return Reservation.find({
    ...filter,
    $or: [
      { status: R.BOOKED, startAt: { $lte: new Date(now + RULES.holdBeforeMin * MINUTE), $gte: new Date(now - RULES.graceMin * MINUTE) } },
      { status: R.SEATED, endAt: { $gt: new Date(now) } },
    ],
  }).sort({ startAt: 1 }).session(session).lean();
}

/**
 * Why `phone` may not use the table now, or null if they may.
 * The guest already on the table (open order or reservation with that phone) is always allowed.
 */
export function blockReason(orders, holds, phone) {
  const key = phoneKey(phone);
  if (orders.length) {
    // Waiter orders have no phone, so no website guest can join them.
    return key && orders.some((o) => phoneKey(o.customerPhone) === key) ? null : { type: 'IN_USE' };
  }
  if (holds.length && !holds.some((h) => h.phoneKey === key)) return { type: 'RESERVED', from: holds[0].startAt };
  return null;
}

/** Call first inside a transaction: concurrent writers for the same table are then run one after another. */
export const lockTable = (tableId, session) => Table.updateOne({ _id: tableId }, { $inc: { lockVersion: 1 } }, { session });

export const completeSeated = (tableId) => Reservation.updateMany({ tableId, status: R.SEATED }, { status: R.COMPLETED });
