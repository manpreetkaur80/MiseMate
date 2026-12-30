import * as s from './admin.service.js';
import { forecast } from './analytics/demandForecast.service.js';
import { wasteSummary } from './analytics/wasteTracker.service.js';
import { ok } from '../../shared/utils/http.js';

const read = (fn) => async (req, res) => ok(res, await fn(req.query));
const create = (fn) => async (req, res) => ok(res, await fn(req.body, req.user._id), 'Saved', 201);
const update = (fn) => async (req, res) => ok(res, await fn(req.params.id, req.body, req.user._id), 'Updated');

export const dashboard = read(() => s.dashboard());
export const reports = read(s.reports);
export const orders = read(s.listOrders);
export const demandForecast = read(forecast);
export const wasteAnalytics = read(wasteSummary);

export const listMenu = read(() => s.listMenu());
export const listReviews = read(() => s.listReviews());
export const updateReview = update(s.updateReview);
export const createMenuItem = create(s.createMenuItem);
export const updateMenuItem = update(s.updateMenuItem);
export const deactivateMenuItem = async (req, res) => ok(res, await s.deactivateMenuItem(req.params.id), 'Deactivated');
export const listCategories = read(() => s.listCategories());
export const createCategory = create(s.createCategory);
export const updateCategory = update(s.updateCategory);

export const listInventory = read(() => s.listInventory());
export const createIngredient = create(s.createIngredient);
export const updateIngredient = update(s.updateIngredient);
export const createBatch = create(s.createBatch);
export const createAdjustment = create(s.createAdjustment);
export const listTransactions = read(() => s.listTransactions());

export const listRecipes = read(() => s.listRecipes());
export const createRecipe = create(s.createRecipe);
export const updateRecipe = update(s.updateRecipe);

export const listWaste = read(() => s.listWaste());
export const createWaste = create(s.createWaste);

export const getRestaurant = read(() => s.getRestaurant());
export const updateRestaurant = async (req, res) => ok(res, await s.updateRestaurant(req.body), 'Updated');
export const listTables = read(() => s.listTables());
export const createTable = create(s.createTable);
export const updateTable = update(s.updateTable);
export const listStaff = read(() => s.listStaff());
export const createStaff = create(s.createStaff);
export const updateStaff = update(s.updateStaff);
