import { env } from '../../config/env.js';

/** YYYY-MM-DD of a date in the restaurant's timezone. */
export const dayKey = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: env.timezone }).format(date);

export function addDays(key, n) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** UTC instant at which a restaurant-local day begins. */
export function startOfDay(key) {
  const guess = new Date(`${key}T00:00:00Z`);
  const local = new Intl.DateTimeFormat('sv-SE', {
    timeZone: env.timezone, dateStyle: 'short', timeStyle: 'medium',
  }).format(guess);
  const offset = new Date(`${local.replace(' ', 'T')}Z`) - guess;
  return new Date(guess - offset);
}
