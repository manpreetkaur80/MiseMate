import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as c from './auth.controller.js';
import { loginBody } from './auth.validation.js';
import { validate } from '../../middleware/validate.middleware.js';
import { requireAuth } from '../../middleware/auth.middleware.js';

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true });
const router = Router();
router.post('/login', limiter, validate(loginBody), c.login);
router.post('/logout', requireAuth, c.logout);
router.get('/me', requireAuth, c.me);
export default router;
