import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { ROLES } from '../../shared/constants/roles.js';
import { ok } from '../../shared/utils/http.js';
import { recordExpired } from './expiry.service.js';
import { disposalBody, reportBody } from './validation.js';
import * as service from './waste.service.js';

const router = Router();
router.use(requireAuth);

const admin = requireRole(ROLES.ADMIN);
const staff = requireRole(ROLES.KITCHEN, ROLES.WAITER, ROLES.ADMIN);

router.get('/admin/overview', admin, async (req, res) => ok(res, await service.overview(req.query)));
router.get('/admin/reports', admin, async (req, res) => ok(res, await service.allReports()));
router.get('/admin/disposals', admin, async (req, res) => ok(res, await service.listDisposals()));
router.post('/admin/disposals', admin, validate(disposalBody), async (req, res) =>
  ok(res, await service.createDisposal(req.body, req.user), 'Saved', 201));
router.post('/admin/expire', admin, async (req, res) => ok(res, await recordExpired(req.user._id)));

router.get('/dishes', staff, async (req, res) => ok(res, await service.dishList()));
router.get('/reports', staff, async (req, res) => ok(res, await service.myReports(req.user)));
router.post('/reports', staff, validate(reportBody), async (req, res) =>
  ok(res, await service.createReport(req.body, req.user), 'Saved', 201));

export default router;
