import { Router } from 'express';
import * as c from './waiter.controller.js';
import * as v from './waiter.validation.js';
import { validate } from '../../middleware/validate.middleware.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { ROLES } from '../../shared/constants/roles.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.WAITER, ROLES.ADMIN));

router.get('/dashboard', c.dashboard);
router.get('/menu', c.menu);
router.get('/tables', c.tables);
router.patch('/tables/:id/status', validate(v.tableStatus), c.setTableStatus);
router.get('/reservations', c.reservations);
router.patch('/reservations/:id/seat', c.seatReservation);
router.patch('/reservations/:id/cancel', c.cancelReservation);
router.get('/orders', c.orders);
router.post('/orders', validate(v.createOrder), c.createOrder);
router.patch('/orders/:id', validate(v.updateOrder), c.updateOrder);
router.post('/orders/:id/send-to-kitchen', c.sendToKitchen);
router.patch('/orders/:id/served', c.served);
router.get('/payments/config', c.paymentConfig);
router.post('/bills/:id/razorpay-order', c.razorpayOrder);
router.post('/bills/:id/razorpay-verify', c.razorpayVerify);
router.get('/bills', c.bills);
router.post('/bills', validate(v.createBill), c.createBill);
router.patch('/bills/:id/payment', validate(v.payment), c.pay);

export default router;
