// Razorpay in TEST MODE: no real money. A bill is marked paid only after the server verifies the payment.
import crypto from 'node:crypto';
import Bill from '../../models/Bill.js';
import { PAYMENT_METHODS, PAYMENT_STATUS as P } from '../../shared/constants/paymentStatus.js';
import { ApiError, conflict, notFoundError } from '../../shared/utils/http.js';
import { recordPayment } from './waiter.service.js';
import { objectId } from './waiter.validation.js';

const keys = () => ({ id: process.env.RAZORPAY_KEY_ID?.trim(), secret: process.env.RAZORPAY_KEY_SECRET?.trim() });
// Live keys are refused on purpose, so a demo can never charge anyone.
const enabled = () => Boolean(keys().id?.startsWith('rzp_test_') && keys().secret);
export const config = () => ({ enabled: enabled() });

// 4xx is used because the error middleware hides the message of 5xx errors.
const fail = (message) => new ApiError(424, message, 'RAZORPAY_ERROR');

async function razorpay(path, body) {
  const { id, secret } = keys();
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  }).catch(() => { throw fail('Cannot reach Razorpay. Check the internet connection.'); });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw fail(`Razorpay: ${json.error?.description || res.status}`);
  return json;
}

async function findBill(id) {
  if (!enabled()) throw fail('Add your Razorpay test keys to server/.env and restart');
  const bill = await Bill.findById(objectId(id));
  if (!bill) throw notFoundError('Bill not found');
  return bill;
}

/** Captures if needed, checks the amount, then records the payment once. */
async function settle(bill, payment) {
  const amount = Math.round(bill.total * 100);
  if (payment.order_id !== bill.razorpayOrderId || payment.amount !== amount) throw conflict('This payment does not match the bill');
  const done = payment.status === 'authorized'
    ? await razorpay(`/payments/${payment.id}/capture`, { amount, currency: 'INR' })
    : payment;
  if (done.status !== 'captured') throw conflict(`Payment is ${done.status}, so the bill is still unpaid`);
  const method = PAYMENT_METHODS[String(done.method).toUpperCase()] ?? PAYMENT_METHODS.CARD;
  return recordPayment(String(bill._id), { method, reference: done.id });
}

export async function createPaymentOrder(billId) {
  const bill = await findBill(billId);
  if (bill.paymentStatus === P.PAID) throw conflict('This bill is already paid');
  if (bill.razorpayOrderId) {
    // If an earlier payment went through but was not saved (lost connection), record it instead of charging again.
    const { items = [] } = await razorpay(`/orders/${bill.razorpayOrderId}/payments`);
    const earlier = items.find((p) => p.status === 'captured' || p.status === 'authorized');
    if (earlier) return { bill: await settle(bill, earlier) };
  } else {
    const order = await razorpay('/orders', { amount: Math.round(bill.total * 100), currency: 'INR', receipt: String(bill._id) });
    bill.razorpayOrderId = order.id;
    await bill.save();
  }
  return { keyId: keys().id, orderId: bill.razorpayOrderId, amount: Math.round(bill.total * 100) };
}

export async function verifyPayment(billId, { razorpay_payment_id: paymentId, razorpay_signature: signature }) {
  const bill = await findBill(billId);
  if (typeof paymentId !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(paymentId) || typeof signature !== 'string') {
    throw conflict('Payment details are missing');
  }
  // The order id comes from our database, never from the browser.
  const expected = crypto.createHmac('sha256', keys().secret).update(`${bill.razorpayOrderId}|${paymentId}`).digest('hex');
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, Buffer.from(expected))) {
    throw conflict('Payment could not be verified');
  }
  return settle(bill, await razorpay(`/payments/${paymentId}`));
}
