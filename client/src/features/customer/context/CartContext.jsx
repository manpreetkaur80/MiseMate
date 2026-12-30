import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useSite } from './SiteContext.jsx';
import { newId, read, write } from '../utils/storage.js';
import { roundMoney } from '../utils/format.js';

const KEY = 'misemate.cart.v1';
export const MAX_QUANTITY = 20;
const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const load = () => {
  const saved = read(KEY, null);
  return Array.isArray(saved?.lines) ? saved : { lines: [], requestId: newId() };
};

export function CartProvider({ children }) {
  const { menu } = useSite();
  const [cart, setCart] = useState(load);

  useEffect(() => { write(KEY, cart); }, [cart]);
  useEffect(() => {
    const sync = (e) => { if (e.key === KEY) setCart(load()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  // Every change to the cart is a new order attempt, so it gets a new requestId.
  const change = (fn) => setCart((c) => ({ lines: fn(c.lines), requestId: newId() }));
  const actions = useMemo(() => ({
    add: (item, quantity = 1, notes = '') => change((lines) => {
      const old = lines.find((l) => l.id === item.id);
      const next = {
        id: item.id, name: item.name,
        quantity: Math.min(MAX_QUANTITY, (old?.quantity || 0) + quantity),
        notes: notes || old?.notes || '',
      };
      return old ? lines.map((l) => (l.id === item.id ? next : l)) : [...lines, next];
    }),
    update: (id, patch) => change((lines) => lines.map((l) => (l.id === id ? { ...l, ...patch } : l))),
    remove: (id) => change((lines) => lines.filter((l) => l.id !== id)),
    clear: () => change(() => []),
  }), []);

  // Names and prices always come from the current menu; storage only keeps what was chosen.
  const value = useMemo(() => {
    const items = menu.data?.items;
    const lines = cart.lines.map((l) => {
      const item = items?.find((i) => i.id === l.id);
      const problem = !items ? '' : !item ? 'No longer on the menu' : item.soldOut ? 'Sold out' : !item.isAvailable ? 'Currently unavailable' : '';
      return { ...l, item, name: item?.name || l.name, problem };
    });
    const subtotal = roundMoney(lines.reduce((s, l) => s + (l.item && !l.problem ? l.item.price * l.quantity : 0), 0));
    const saved = roundMoney(lines.reduce((s, l) => s + (l.item?.originalPrice && !l.problem ? (l.item.originalPrice - l.item.price) * l.quantity : 0), 0));
    return {
      ...actions, lines, subtotal, saved, requestId: cart.requestId,
      count: cart.lines.reduce((s, l) => s + l.quantity, 0),
      ready: Boolean(items) && lines.length > 0 && lines.every((l) => !l.problem),
    };
  }, [cart, menu.data, actions]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
