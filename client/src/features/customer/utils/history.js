// Guest order history for THIS browser. Only tracking tokens and dish ids are stored; order details come from the server.
import { read, write } from './storage.js';

const TOKENS = 'misemate.orders'; // also read by Footer
const ITEMS = 'misemate.orderItems';

export const orderTokens = () => read(TOKENS, []);

export function rememberOrder(token, lines) {
  const tokens = [token, ...orderTokens().filter((t) => t !== token)].slice(0, 30);
  const items = { ...read(ITEMS, {}), [token]: lines.map((l) => ({ id: l.id, name: l.name })) };
  write(TOKENS, tokens);
  write(ITEMS, Object.fromEntries(tokens.filter((t) => items[t]).map((t) => [t, items[t]])));
}

export function clearHistory() {
  write(TOKENS, []);
  write(ITEMS, {});
}

/** The current menu dish for a line of an old order: by saved id, else by exact name. */
export function findDish(token, line, menuItems) {
  const id = read(ITEMS, {})[token]?.find((s) => s.name === line.name)?.id;
  return menuItems.find((i) => i.id === id) ?? menuItems.find((i) => i.name === line.name);
}
