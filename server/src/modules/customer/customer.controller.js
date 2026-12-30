import * as s from './customer.service.js';
import * as r from './reservation.service.js';
import { ok } from '../../shared/utils/http.js';

export const restaurant = async (req, res) => ok(res, await s.getRestaurant());
export const menu = async (req, res) => ok(res, await s.getMenu());
export const menuItem = async (req, res) => ok(res, await s.getMenuItem(req.params.id));
export const tables = async (req, res) => ok(res, await s.getTables({ qr: req.query.qr }));
export const createOrder = async (req, res) => ok(res, await s.createOrder(req.body), 'Order placed', 201);
export const trackOrder = async (req, res) => ok(res, await s.trackOrder(req.params.trackingToken));

export const reviews = async (req, res) => ok(res, await s.listReviews());
export const createReview = async (req, res) => ok(res, await s.createReview(req.params.trackingToken, req.body), 'Thank you for your review', 201);
export const tablesFor = async (req, res) => ok(res, await s.getTables({ qr: req.body?.qr, phone: req.body?.phone }));
export const availability = async (req, res) => ok(res, await r.availability(req.body));
export const createReservation = async (req, res) => ok(res, await r.create(req.body), 'Table booked', 201);
export const reservation = async (req, res) => ok(res, await r.get(req.params.token));
export const cancelReservation = async (req, res) => ok(res, await r.cancel(req.params.token), 'Booking cancelled');
