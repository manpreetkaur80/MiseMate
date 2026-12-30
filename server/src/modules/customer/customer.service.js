import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Restaurant from '../../models/Restaurant.js';
import MenuCategory from '../../models/MenuCategory.js';
import MenuItem from '../../models/MenuItem.js';
import Table from '../../models/Table.js';
import Order from '../../models/Order.js';
import Bill from '../../models/Bill.js';
import Payment from '../../models/Payment.js';
import Review from '../../models/Review.js';
import { offerActive, priceNow, totalSaved } from '../../shared/utils/offers.js';
import { shortIngredient, soldOutIds } from '../../shared/services/soldOut.service.js';
import { PAYMENT_STATUS } from '../../shared/constants/paymentStatus.js';
import { env } from '../../config/env.js';
import { ORDER_STATUS } from '../../shared/constants/orderStatus.js';
import { TABLE_STATUS } from '../../shared/constants/tableStatus.js';
import { badRequest, conflict, notFoundError } from '../../shared/utils/http.js';
import { dayKey } from '../../shared/utils/dates.js';
import Reservation, { RESERVATION_STATUS } from '../../models/Reservation.js';
import { activeHolds, blockReason, lockTable, openOrders, phoneKey } from '../../shared/services/tableHold.service.js';
import { runInTransaction } from '../../shared/services/inventoryEngine.service.js';
import { emit } from '../../shared/services/socket.service.js';

/** RESERVED tables cannot order. OCCUPIED is allowed so seated guests can order again. */
export const ORDERABLE_TABLE_STATUSES = [TABLE_STATUS.AVAILABLE, TABLE_STATUS.OCCUPIED];

const money = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

export async function getRestaurant() {
  const r = await Restaurant.findOne().lean();
  return {
    name: r?.name || 'MiseMate',
    description: r?.description || '',
    logo: r?.logo || '',
    heroImage: r?.heroImage || '',
    address: r?.address || '',
    phone: r?.phone || '',
    openingHours: r?.openingHours || '',
    email: r?.contactDetails?.email || '',
    mapLink: r?.contactDetails?.mapLink || '',
    taxPercent: r?.taxPercent || 0,
    social: {
      instagram: r?.socialLinks?.instagram || '',
      facebook: r?.socialLinks?.facebook || '',
      youtube: r?.socialLinks?.youtube || '',
      x: r?.socialLinks?.x || '',
      whatsapp: r?.socialLinks?.whatsapp || '',
    },
  };
}

const publicItem = (item, category, soldOut = false) => ({
  id: String(item._id),
  name: item.name,
  slug: item.slug,
  description: item.description || '',
  price: priceNow(item),
  originalPrice: offerActive(item) ? item.price : null,
  offerPercent: offerActive(item) ? item.offerPercent : 0,
  offerEndsOn: offerActive(item) ? item.offerEndsOn || '' : '',
  image: item.image || '',
  isAvailable: item.isAvailable && !soldOut,
  soldOut,
  dietaryLabels: item.dietaryLabels || [],
  categoryId: String(category._id),
  categoryName: category.name,
  categorySlug: category.slug,
});

/** Most-ordered dishes from real served orders in the last 30 days (demo orders excluded). */
async function popularIds() {
  const rows = await Order.aggregate([
    { $match: { status: ORDER_STATUS.SERVED, isDemo: { $ne: true }, createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.menuItemId', quantity: { $sum: '$items.quantity' } } },
    { $sort: { quantity: -1 } },
    { $limit: 8 },
  ]);
  return rows.map((r) => String(r._id));
}

/** Dishes removed by Admin (isActive: false) and dishes in hidden categories are never returned. */
export async function getMenu() {
  const categories = await MenuCategory.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  const byId = new Map(categories.map((c) => [String(c._id), c]));
  const [items, popular] = await Promise.all([
    MenuItem.find({ isActive: true, categoryId: { $in: [...byId.keys()] } }).sort({ name: 1 }).lean(),
    popularIds(),
  ]);
  const soldOut = await soldOutIds(items.map((i) => i._id));
  return {
    categories: categories.map((c) => ({
      id: String(c._id), name: c.name, slug: c.slug, description: c.description || '', image: c.image || '',
    })),
    items: items.map((i) => publicItem(i, byId.get(String(i.categoryId)), soldOut.has(String(i._id)))),
    popular,
  };
}

export async function getMenuItem(id) {
  const item = mongoose.isValidObjectId(id) ? await MenuItem.findOne({ _id: id, isActive: true }).lean() : null;
  const category = item && (await MenuCategory.findOne({ _id: item.categoryId, isActive: true }).lean());
  if (!category) throw notFoundError('This dish is no longer on the menu');
  const soldOut = await soldOutIds([item._id]);
  return publicItem(item, category, soldOut.has(String(item._id)));
}

/**
 * Tables a customer can see. A table that is in use or reserved is listed as unavailable,
 * unless `phone` belongs to the guest holding it. Without ?qr: all. With qr: only that table.
 */
export async function getTables({ qr, phone } = {}) {
  const filter = {};
  if (qr !== undefined) {
    if (typeof qr !== 'string' || !qr) return [];
    filter.qrToken = qr;
  }
  const tables = await Table.find(filter).sort({ tableNumber: 1 }).lean();
  const [orders, holds] = await Promise.all([openOrders(), activeHolds()]);
  return tables.map((t) => {
    const mine = (row) => String(row.tableId) === String(t._id);
    const own = holds.some((h) => mine(h) && h.phoneKey === phoneKey(phone) && phoneKey(phone));
    const reason = !own && !ORDERABLE_TABLE_STATUSES.includes(t.status)
      ? { type: 'RESERVED' }
      : blockReason(orders.filter(mine), holds.filter(mine), phone);
    return {
      id: String(t._id), tableNumber: t.tableNumber, capacity: t.capacity,
      available: !reason, reason: reason?.type ?? null, reservedFrom: reason?.from ?? null, yourBooking: own,
    };
  });
}

export async function createOrder({ customerName, customerPhone, tableId, qrToken, requestId, items, expectedTotal }) {
  // Both values come from the browser's requestId, so a retry or double click finds the same order.
  const trackingToken = crypto.createHmac('sha256', env.jwtSecret).update(`track:${requestId}`).digest('hex').slice(0, 40);
  const trackingTokenHash = sha256(trackingToken);
  const existing = await Order.findOne({ trackingTokenHash });
  if (existing) return { ...(await present(existing)), trackingToken };

  const table = await Table.findOne(qrToken ? { qrToken } : { _id: tableId });
  if (!table) throw badRequest('That table does not exist');
  const menu = await MenuItem.find({ _id: { $in: items.map((i) => i.menuItemId) }, restaurantId: table.restaurantId }).lean();
  const activeCategories = await MenuCategory.find({ _id: { $in: menu.map((m) => m.categoryId) }, isActive: true }).distinct('_id');
  const active = new Set(activeCategories.map(String));
  const byId = new Map(menu.map((m) => [String(m._id), m]));

  const lines = items.map(({ menuItemId, quantity, notes }) => {
    const dish = byId.get(menuItemId);
    if (!dish || !dish.isActive || !active.has(String(dish.categoryId))) throw conflict('A dish in your cart is no longer on the menu');
    if (!dish.isAvailable) throw conflict(`${dish.name} is currently unavailable. Remove it to continue.`);
    return { menuItemId: dish._id, name: dish.name, quantity, unitPrice: priceNow(dish), originalPrice: dish.price, notes };
  });
  const short = await shortIngredient(lines);
  if (short) throw conflict(`Sorry, we are out of ${short} for this order. Reduce the quantity or choose another dish.`);

  const restaurant = await Restaurant.findById(table.restaurantId).lean();
  const subtotal = money(lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0));
  const tax = money((subtotal * (restaurant?.taxPercent || 0)) / 100);
  const total = money(subtotal + tax);
  if (expectedTotal !== null && Math.abs(expectedTotal - total) > 0.01) {
    throw conflict('Prices or tax changed while you were ordering. Check the new total and place the order again.');
  }

  // orderNumber is unique in the schema, which also stops two simultaneous copies of one request.
  const suffix = crypto.createHmac('sha256', env.jwtSecret).update(`number:${requestId}`).digest('hex').slice(0, 8).toUpperCase();
  const orderNumber = `WEB-${dayKey().slice(5).replace('-', '')}-${suffix}`;

  let order;
  try {
    // The check and the insert happen together, so two guests cannot take one table at the same moment.
    await runInTransaction(async (session) => {
      await lockTable(table._id, session);
      const orders = await openOrders({ tableId: table._id }, session);
      const holds = await activeHolds({ tableId: table._id }, session);
      const booking = holds.find((h) => h.phoneKey === phoneKey(customerPhone));
      const blocked = blockReason(orders, holds, customerPhone);
      if (blocked?.type === 'IN_USE') {
        throw conflict(`Table ${table.tableNumber} is already in use. Choose another table, use the same phone number as your first order, or ask a waiter.`);
      }
      if (blocked || (!booking && !ORDERABLE_TABLE_STATUSES.includes(table.status))) {
        throw conflict(`Table ${table.tableNumber} is reserved. If you booked it, enter the phone number used for the booking.`);
      }
      [order] = await Order.create([{
        restaurantId: table.restaurantId, orderNumber, tableId: table._id, customerName, customerPhone,
        source: 'WEBSITE', items: lines, subtotal, tax, discount: 0, total,
        status: ORDER_STATUS.PLACED, trackingTokenHash,
      }], { session });
      // Arriving guest claims their booking by ordering.
      if (booking) await Reservation.updateOne({ _id: booking._id }, { status: RESERVATION_STATUS.SEATED }, { session });
    });
  } catch (err) {
    // A simultaneous copy of the same request may have saved first.
    const twin = await Order.findOne({ trackingTokenHash });
    if (twin) return { ...(await present(twin)), trackingToken };
    if (err.code !== 11000) throw err;
    throw conflict('Please try placing the order again');
  }

  // Stock is not touched here: it is deducted once, when staff move the order to ACCEPTED.
  emit('order:created', { id: String(order._id), orderNumber }, ['ADMIN', 'WAITER']);
  return { ...(await present(order)), trackingToken };
}

/** What a customer may see. Name and phone number are deliberately left out. */
async function present(order) {
  const table = await Table.findById(order.tableId).lean();
  const bill = await Bill.findOne({ orderId: order._id }).lean();
  const payment = bill?.paymentStatus === PAYMENT_STATUS.PAID ? await Payment.findOne({ billId: bill._id }).lean() : null;
  return {
    paymentStatus: payment ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.UNPAID,
    method: payment?.method ?? null,
    reference: payment?.reference || null,
    paidAt: payment?.createdAt ?? null,
    orderNumber: order.orderNumber,
    status: order.status,
    tableNumber: table?.tableNumber ?? null,
    items: order.items.map((i) => ({
      name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, originalPrice: i.originalPrice ?? i.unitPrice, notes: i.notes || '',
    })),
    saved: totalSaved(order.items, order.discount),
    review: await reviewOf(order._id),
    subtotal: order.subtotal,
    tax: order.tax,
    discount: order.discount,
    total: order.total,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

async function reviewOf(orderId) {
  const r = await Review.findOne({ orderId }).lean();
  return r ? { rating: r.rating, comment: r.comment || '' } : null;
}

async function byTrackingToken(token) {
  const order = /^[a-f0-9]{40}$/.test(token) ? await Order.findOne({ trackingTokenHash: sha256(token) }) : null;
  if (!order) throw notFoundError('Order not found. Check your tracking link.');
  return order;
}

export async function trackOrder(token) {
  return present(await byTrackingToken(token));
}

/** Only a guest holding the tracking link of a served order can review it, once. */
export async function createReview(token, { rating, comment }) {
  const order = await byTrackingToken(token);
  if (order.status !== ORDER_STATUS.SERVED) throw conflict('You can review after your food is served');
  if (await Review.exists({ orderId: order._id })) throw conflict('This order already has a review');
  // First name only is published.
  const customerName = (order.customerName || 'Guest').split(/\s+/)[0];
  await Review.create({ restaurantId: order.restaurantId, orderId: order._id, customerName, rating, comment });
  return { rating, comment };
}

export async function listReviews() {
  const [stats, latest] = await Promise.all([
    Review.aggregate([{ $match: { isVisible: true } }, { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } }]),
    Review.find({ isVisible: true }).sort({ createdAt: -1 }).limit(12).lean(),
  ]);
  return {
    average: stats[0] ? Math.round(stats[0].average * 10) / 10 : 0,
    count: stats[0]?.count || 0,
    reviews: latest.map((r) => ({ id: String(r._id), name: r.customerName, rating: r.rating, comment: r.comment || '', createdAt: r.createdAt })),
  };
}
