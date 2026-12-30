import { dayKey } from './dates.js';

export const offerActive = (dish) => dish.offerPercent > 0 && (!dish.offerEndsOn || dish.offerEndsOn >= dayKey());

/** The price charged today, offer included. */
export const priceNow = (dish) => (offerActive(dish)
  ? Math.round(dish.price * (100 - dish.offerPercent)) / 100
  : dish.price);

/** Money saved on a list of order lines thanks to offers. */
export const offerSavings = (items = []) => items.reduce(
  (sum, i) => sum + Math.round(Math.max(0, (i.originalPrice ?? i.unitPrice) - i.unitPrice) * 100) * i.quantity, 0) / 100;

export const totalSaved = (items, discount = 0) => Math.round((offerSavings(items) + (discount || 0)) * 100) / 100;
