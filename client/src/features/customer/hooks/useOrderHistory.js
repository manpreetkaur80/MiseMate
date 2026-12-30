import { useLive } from './useLive.js';
import { customer } from '../services/customerService.js';
import { orderTokens } from '../utils/history.js';

/** Loads every order remembered on this device. Orders the server no longer has are skipped. */
export function useOrderHistory(every = 0) {
  return useLive(async () => {
    const tokens = orderTokens();
    const results = await Promise.allSettled(tokens.map((t) => customer.order(t)));
    const orders = results.flatMap((r, i) => (r.status === 'fulfilled' ? [{ ...r.value, token: tokens[i] }] : []));
    const failed = results.find((r) => r.status === 'rejected');
    if (tokens.length && !orders.length) throw new Error(failed.reason.message);
    return orders;
  }, { every });
}
