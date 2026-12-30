// Public customer endpoints (PRD 10.2). No login.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as c from './customer.controller.js';
import * as v from './customer.validation.js';
import { validate } from '../../middleware/validate.middleware.js';

const router = Router();
// Guests often share the restaurant's Wi-Fi address, so the limit is per network and generous.
const orderLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many orders from this network. Please ask a waiter.', error: { code: 'RATE_LIMITED' } },
});

router.get('/restaurant', c.restaurant);
router.get('/menu', c.menu);
router.get('/menu/:id', c.menuItem);
router.get('/tables', c.tables);
// POST keeps the guest's phone number out of URLs and server logs.
router.post('/tables', c.tablesFor);
router.post('/reservations/availability', validate(v.availability), c.availability);
router.post('/reservations', orderLimit, validate(v.createReservation), c.createReservation);
router.get('/reservations/:token', c.reservation);
router.post('/reservations/:token/cancel', c.cancelReservation);
router.post('/orders', orderLimit, validate(v.createOrder), c.createOrder);
router.get('/orders/:trackingToken', c.trackOrder);
router.get('/reviews', c.reviews);
router.post('/orders/:trackingToken/review', orderLimit, validate(v.createReview), c.createReview);

export default router;
