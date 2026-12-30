import { badRequest } from '../../shared/utils/http.js';
import { TABLE_STATUS } from '../../shared/constants/tableStatus.js';
import { PAYMENT_METHODS } from '../../shared/constants/paymentStatus.js';

export const objectId = (value, field = 'id') => {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw badRequest(`Invalid ${field}`);
  return value;
};

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

function orderItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw badRequest('Add between 1 and 50 items');
  return items.map((item) => {
    const quantity = item?.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw badRequest('Quantity must be 1 to 50');
    return { menuItemId: objectId(item.menuItemId, 'menu item'), quantity, notes: text(item.notes, 200) };
  });
}

export const tableStatus = ({ status }) => {
  if (!Object.values(TABLE_STATUS).includes(status)) throw badRequest('Invalid table status');
  return { status };
};

export const createOrder = ({ requestId, tableId, customerName, items }) => {
  if (!text(requestId, 100)) throw badRequest('requestId is required');
  return {
    requestId: text(requestId, 100),
    tableId: objectId(tableId, 'table'),
    customerName: text(customerName, 80),
    items: orderItems(items),
  };
};

export const updateOrder = ({ status, items }) => {
  if (status === undefined) return { items: orderItems(items) };
  if (status !== 'CANCELLED' || items !== undefined) throw badRequest('Only cancellation is allowed here');
  return { cancel: true };
};

export const createBill = ({ orderId, discountPercent = 0 }) => {
  if (typeof discountPercent !== 'number' || !(discountPercent >= 0 && discountPercent <= 100)) {
    throw badRequest('Discount must be a number from 0 to 100');
  }
  return { orderId: objectId(orderId, 'order'), discountPercent };
};

export const payment = ({ method, reference }) => {
  if (!Object.values(PAYMENT_METHODS).includes(method)) throw badRequest('Payment method must be CASH, UPI or CARD');
  return { method, reference: text(reference, 100) };
};
