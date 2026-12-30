import mongoose from 'mongoose';
import { badRequest } from '../../shared/utils/http.js';
import { UNITS } from '../../models/Ingredient.js';
import { WASTE_REASONS } from '../../models/WasteRecord.js';
import { ROLES } from '../../shared/constants/roles.js';
import { TABLE_STATUS } from '../../shared/constants/tableStatus.js';

const fail = (field, why) => { throw badRequest(`${field} ${why}`); };

// Each rule returns the cleaned value or throws.
const text = (v, f) => (typeof v === 'string' && v.trim() && v.length <= 1000 ? v.trim() : fail(f, 'is required'));
const optText = (v, f) => (typeof v === 'string' && v.length <= 1000 ? v.trim() : fail(f, 'must be text'));
const number = (v, f) => (v !== '' && v !== null && typeof v !== 'boolean' && Number.isFinite(Number(v)) ? Number(v) : fail(f, 'must be a number'));
const nonNegative = (v, f) => { const n = number(v, f); return n >= 0 ? n : fail(f, 'cannot be negative'); };
const positive = (v, f) => { const n = number(v, f); return n >= 0.001 ? Math.round(n * 1000) / 1000 : fail(f, 'must be at least 0.001'); };
const nonZero = (v, f) => { const n = Math.round(number(v, f) * 1000) / 1000; return n !== 0 ? n : fail(f, 'cannot be zero'); };
const wholePositive = (v, f) => { const n = number(v, f); return Number.isInteger(n) && n > 0 ? n : fail(f, 'must be a whole number above 0'); };
const bool = (v, f) => (typeof v === 'boolean' ? v : fail(f, 'must be true or false'));
const id = (v, f) => (mongoose.isValidObjectId(v) ? String(v) : fail(f, 'is invalid'));
const date = (v, f) => (!Number.isNaN(Date.parse(v)) ? new Date(v) : fail(f, 'is not a valid date'));
const oneOf = (list) => (v, f) => (list.includes(v) ? v : fail(f, `must be one of ${list.join(', ')}`));
const percentOff = (v, f) => { const n = number(v, f); return n >= 0 && n <= 90 ? n : fail(f, 'must be from 0 to 90'); };
// Optional fields that '' clears.
const link = (v, f) => (typeof v === 'string' && v.length <= 300 && (!v.trim() || /^https:\/\/\S+$/i.test(v.trim())) ? v.trim() : fail(f, 'must be a link starting with https://'));
const endDay = (v, f) => (v === '' || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))) ? v : fail(f, 'must be a date as YYYY-MM-DD'));
const textList = (v, f) => (Array.isArray(v) ? v.map((x) => text(x, f)) : fail(f, 'must be a list'));
const email = (v, f) => (/^\S+@\S+\.\S+$/.test(v) ? v.toLowerCase() : fail(f, 'is not a valid email'));
const password = (v, f) => (typeof v === 'string' && v.length >= 8 && v.length <= 72 ? v : fail(f, 'needs 8 to 72 characters'));
const recipeLines = (v, f) => {
  if (!Array.isArray(v) || !v.length) fail(f, 'needs at least one ingredient');
  const lines = v.map((l) => ({ ingredientId: id(l?.ingredientId, 'Ingredient'), quantityPerItem: positive(l?.quantityPerItem, 'Quantity') }));
  if (new Set(lines.map((l) => l.ingredientId)).size !== lines.length) fail(f, 'lists an ingredient twice');
  return lines;
};

/**
 * Build a body validator. Fields marked required must be present unless partial (PATCH).
 * Unknown fields are dropped, so callers cannot set anything not listed here.
 */
const schema = (fields, { partial = false } = {}) => (body) => {
  const out = {};
  for (const [key, [rule, required]] of Object.entries(fields)) {
    const value = body[key];
    if (value === undefined || (value === '' && !required)) {
      if (required && !partial) fail(key, 'is required');
      // An emptied optional text field on PATCH clears it.
      if (value === '' && partial && [optText, link, endDay].includes(rule)) out[key] = '';
      continue;
    }
    out[key] = rule(value, key);
  }
  return out;
};

const req = (rule) => [rule, true];
const opt = (rule) => [rule, false];

const category = { name: req(text), description: opt(optText), image: opt(optText), sortOrder: opt(number), isActive: opt(bool) };
const menuItem = {
  name: req(text), categoryId: req(id), price: req(nonNegative), description: opt(optText), image: opt(optText),
  isAvailable: opt(bool), isActive: opt(bool), dietaryLabels: opt(textList),
  offerPercent: opt(percentOff), offerEndsOn: opt(endDay),
};
const ingredient = { name: req(text), unit: req(oneOf(UNITS)), reorderLevel: opt(nonNegative), category: opt(optText) };
const table = { tableNumber: req(wholePositive), capacity: req(wholePositive), status: opt(oneOf(Object.values(TABLE_STATUS))) };
const staff = { name: req(text), email: req(email), password: req(password), role: req(oneOf(Object.values(ROLES))), isActive: opt(bool) };

export const createCategory = schema(category);
export const updateCategory = schema(category, { partial: true });
export const createMenuItem = schema(menuItem);
export const updateMenuItem = schema(menuItem, { partial: true });
export const createIngredient = schema(ingredient);
export const updateIngredient = schema(ingredient, { partial: true });
export const createBatch = schema({
  ingredientId: req(id), quantity: req(positive), purchaseCostPerUnit: req(nonNegative),
  expiryDate: opt(date), receivedAt: opt(date), supplier: opt(optText), requestId: req(text),
});
export const createAdjustment = schema({
  ingredientId: req(id), batchId: opt(id), quantity: req(nonZero), note: req(text), requestId: req(text),
});
export const createRecipe = schema({ menuItemId: req(id), ingredients: req(recipeLines) });
export const updateRecipe = schema({ ingredients: req(recipeLines) });
export const createWaste = (body) => {
  const out = schema({
    ingredientId: opt(id), menuItemId: opt(id), batchId: opt(id), quantity: req(positive), unit: opt(text),
    reason: req(oneOf(WASTE_REASONS)), note: opt(optText), removeFromStock: opt(bool), requestId: req(text),
  })(body);
  if (!out.ingredientId === !out.menuItemId) throw badRequest('Choose either an ingredient or a dish');
  if (out.menuItemId && !Number.isInteger(out.quantity)) throw badRequest('Dish quantity must be a whole number');
  if (out.menuItemId && out.batchId) throw badRequest('A batch applies to ingredients only');
  return out;
};
export const createTable = schema(table);
export const updateTable = schema(table, { partial: true });
export const createStaff = schema(staff);
export const updateStaff = schema(staff, { partial: true });
export const updateRestaurant = schema({
  name: opt(text), description: opt(optText), logo: opt(optText), heroImage: opt(optText), address: opt(optText),
  phone: opt(optText), openingHours: opt(optText), email: opt(optText), mapLink: opt(optText), taxPercent: opt(nonNegative),
  instagram: opt(link), facebook: opt(link), youtube: opt(link), x: opt(link), whatsapp: opt(link),
}, { partial: true });
export const updateReview = schema({ isVisible: req(bool) });
