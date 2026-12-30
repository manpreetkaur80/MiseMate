import mongoose from 'mongoose';
import { badRequest } from '../../shared/utils/http.js';
import { DISPOSAL_METHODS, REPORT_TYPES, REPORT_UNITS } from './models.js';

const fail = (message) => { throw badRequest(message); };
const oneOf = (value, list, name) => (list.includes(value) ? value : fail(`${name} must be one of ${list.join(', ')}`));
const text = (value, name, max, required = false) => {
  if (value === undefined || value === null || value === '') return required ? fail(`${name} is required`) : undefined;
  if (typeof value !== 'string' || value.length > max) fail(`${name} must be text of at most ${max} characters`);
  return value.trim() || (required ? fail(`${name} is required`) : undefined);
};
const quantity = (value) => {
  const n = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0.001 && n <= 100000 ? Math.round(n * 1000) / 1000 : fail('Quantity must be from 0.001 to 100000');
};
const requestId = (value) => (typeof value === 'string' && /^[\w-]{8,100}$/.test(value) ? value : fail('requestId is invalid'));

export const reportBody = (body) => {
  const out = {
    type: oneOf(body.type, REPORT_TYPES, 'Type'),
    menuItemId: body.menuItemId || undefined,
    itemName: text(body.itemName, 'Item', 100),
    quantity: quantity(body.quantity),
    unit: oneOf(body.unit, REPORT_UNITS, 'Unit'),
    note: text(body.note, 'Note', 500),
    requestId: requestId(body.requestId),
  };
  if (out.menuItemId && !(typeof out.menuItemId === 'string' && mongoose.isValidObjectId(out.menuItemId))) fail('Dish is invalid');
  if (!out.menuItemId === !out.itemName) fail('Choose a dish or type another item');
  return out;
};

export const disposalBody = (body) => {
  const out = {
    method: oneOf(body.method, DISPOSAL_METHODS, 'Method'),
    itemName: text(body.itemName, 'Item', 100, true),
    quantity: quantity(body.quantity),
    unit: oneOf(body.unit, REPORT_UNITS, 'Unit'),
    partnerName: text(body.partnerName, 'Partner name', 100),
    safetyChecked: body.safetyChecked === true,
    note: text(body.note, 'Note', 500),
    requestId: requestId(body.requestId),
  };
  if (out.method === 'DONATED') {
    if (!out.partnerName) fail('A donation needs a partner name');
    if (!out.safetyChecked) fail('Tick the food safety check before logging a donation');
  }
  return out;
};
