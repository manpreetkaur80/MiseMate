// Express 5 passes errors from async handlers to the shared error middleware.
import * as service from './waiter.service.js';
import * as razorpay from './razorpay.service.js';
import { ok } from '../../shared/utils/http.js';

export const dashboard = async (req, res) => ok(res, await service.getDashboard());
export const menu = async (req, res) => ok(res, await service.listMenu());
export const tables = async (req, res) => ok(res, await service.listTables());
export const setTableStatus = async (req, res) => ok(res, await service.setTableStatus(req.params.id, req.body.status), 'Table updated');
export const orders = async (req, res) => ok(res, await service.listOrders(req.query.scope));
export const createOrder = async (req, res) => ok(res, await service.createOrder(req.body), 'Order created', 201);
export const updateOrder = async (req, res) => ok(res, req.body.cancel
  ? await service.cancelOrder(req.params.id, req.user._id)
  : await service.replaceItems(req.params.id, req.body.items), 'Order updated');
export const sendToKitchen = async (req, res) => ok(res, await service.sendToKitchen(req.params.id, req.user._id), 'Sent to kitchen');
export const served = async (req, res) => ok(res, await service.markServed(req.params.id), 'Order served');
export const bills = async (req, res) => ok(res, await service.listBills());
export const createBill = async (req, res) => ok(res, await service.generateBill(req.body, req.user), 'Bill ready', 201);
export const pay = async (req, res) => ok(res, await service.recordPayment(req.params.id, req.body), 'Payment recorded');
export const reservations = async (req, res) => ok(res, await service.listReservations());
export const seatReservation = async (req, res) => ok(res, await service.updateReservation(req.params.id, 'seat'), 'Guests seated');
export const cancelReservation = async (req, res) => ok(res, await service.updateReservation(req.params.id, 'cancel'), 'Booking cancelled');
export const paymentConfig = (req, res) => ok(res, razorpay.config());
export const razorpayOrder = async (req, res) => ok(res, await razorpay.createPaymentOrder(req.params.id));
export const razorpayVerify = async (req, res) => ok(res, await razorpay.verifyPayment(req.params.id, req.body ?? {}), 'Payment verified');
