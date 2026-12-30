import mongoose from 'mongoose';
import { badRequest } from '../../shared/utils/http.js';

export const MAX_QUANTITY = 20;
export const MAX_LINES = 30;

function guest(body) {
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  if (customerName.length < 2 || customerName.length > 60) throw badRequest('Enter your full name (2 to 60 characters)');

  const customerPhone = String(body.customerPhone ?? '').replace(/[\s()-]/g, '');
  if (!/^\+?\d{10,15}$/.test(customerPhone)) throw badRequest('Enter a valid phone number (10 to 15 digits)');
  return { customerName, customerPhone };
}

/** Accepts only the listed fields. Prices and totals sent by a browser are never used for billing. */
export function createOrder(body) {
  const { customerName, customerPhone } = guest(body);

  const tableId = body.tableId && mongoose.isValidObjectId(body.tableId) ? String(body.tableId) : '';
  const qrToken = typeof body.qrToken === 'string' ? body.qrToken.slice(0, 100) : '';
  if (!tableId && !qrToken) throw badRequest('Select your table');

  if (typeof body.requestId !== 'string' || !/^[A-Za-z0-9-]{16,64}$/.test(body.requestId)) throw badRequest('requestId is invalid');

  if (!Array.isArray(body.items) || !body.items.length) throw badRequest('Your cart is empty');
  if (body.items.length > MAX_LINES) throw badRequest(`An order can have at most ${MAX_LINES} dishes`);
  const items = body.items.map((line) => {
    if (!mongoose.isValidObjectId(line?.menuItemId)) throw badRequest('A dish in your cart is invalid');
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw badRequest(`Quantity must be a whole number from 1 to ${MAX_QUANTITY}`);
    }
    const notes = typeof line.notes === 'string' ? line.notes.trim().slice(0, 200) : '';
    return { menuItemId: String(line.menuItemId), quantity, notes };
  });
  if (new Set(items.map((i) => i.menuItemId)).size !== items.length) throw badRequest('A dish is listed twice');

  const expectedTotal = Number.isFinite(body.expectedTotal) ? body.expectedTotal : null;
  return { customerName, customerPhone, tableId, qrToken, requestId: body.requestId, items, expectedTotal };
}

function when({ date, time, partySize }) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw badRequest('Choose a date');
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw badRequest('Choose a time');
  const size = Number(partySize);
  if (!Number.isInteger(size) || size < 1 || size > 30) throw badRequest('Guests must be from 1 to 30');
  return { date, time, partySize: size };
}

export function createReview(body) {
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw badRequest('Choose a rating from 1 to 5 stars');
  const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 500) : '';
  return { rating, comment };
}

export const availability = when;

export function createReservation(body) {
  if (!mongoose.isValidObjectId(body.tableId)) throw badRequest('Choose a table');
  if (typeof body.requestId !== 'string' || !/^[A-Za-z0-9-]{16,64}$/.test(body.requestId)) throw badRequest('requestId is invalid');
  return { ...guest(body), ...when(body), tableId: String(body.tableId), requestId: body.requestId };
}
