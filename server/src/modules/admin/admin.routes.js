import { Router } from 'express';
import * as c from './admin.controller.js';
import * as v from './admin.validation.js';
import { validate } from '../../middleware/validate.middleware.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { ROLES } from '../../shared/constants/roles.js';
import { aiAdvice } from './analytics/aiAdvice.service.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.ADMIN));

router.get('/dashboard', c.dashboard);
router.get('/reports', c.reports);
router.get('/orders', c.orders);

router.get('/reviews', c.listReviews);
router.patch('/reviews/:id', validate(v.updateReview), c.updateReview);
router.get('/menu', c.listMenu);
router.post('/menu', validate(v.createMenuItem), c.createMenuItem);
router.patch('/menu/:id', validate(v.updateMenuItem), c.updateMenuItem);
router.delete('/menu/:id', c.deactivateMenuItem);
router.get('/categories', c.listCategories);
router.post('/categories', validate(v.createCategory), c.createCategory);
router.patch('/categories/:id', validate(v.updateCategory), c.updateCategory);

router.post('/analytics/ai-advice', async (req, res) =>
  res.json({ success: true, data: await aiAdvice() }));

router.get('/inventory', c.listInventory);
router.post('/inventory/ingredients', validate(v.createIngredient), c.createIngredient);
router.patch('/inventory/ingredients/:id', validate(v.updateIngredient), c.updateIngredient);
router.post('/inventory/batches', validate(v.createBatch), c.createBatch);
router.post('/inventory/adjustments', validate(v.createAdjustment), c.createAdjustment);
router.get('/inventory/transactions', c.listTransactions);

router.get('/recipes', c.listRecipes);
router.post('/recipes', validate(v.createRecipe), c.createRecipe);
router.patch('/recipes/:id', validate(v.updateRecipe), c.updateRecipe);

router.get('/analytics/demand-forecast', c.demandForecast);
router.get('/analytics/waste', c.wasteAnalytics);
router.get('/waste', c.listWaste);
router.post('/waste', validate(v.createWaste), c.createWaste);

router.get('/restaurant', c.getRestaurant);
router.patch('/restaurant', validate(v.updateRestaurant), c.updateRestaurant);
router.get('/tables', c.listTables);
router.post('/tables', validate(v.createTable), c.createTable);
router.patch('/tables/:id', validate(v.updateTable), c.updateTable);
router.get('/staff', c.listStaff);
router.post('/staff', validate(v.createStaff), c.createStaff);
router.patch('/staff/:id', validate(v.updateStaff), c.updateStaff);

export default router;
