// Kitchen endpoints (PRD 10.4). KITCHEN staff, and ADMIN as on the waiter routes.
import { Router } from 'express';
import * as c from './kitchen.controller.js';
import { statusBody } from './kitchen.validation.js';
import { validate } from '../../middleware/validate.middleware.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { ROLES } from '../../shared/constants/roles.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.KITCHEN, ROLES.ADMIN));

router.get('/dashboard', c.dashboard);
router.get('/orders', c.orders);
router.patch('/orders/:id/status', validate(statusBody), c.setStatus);

export default router;
