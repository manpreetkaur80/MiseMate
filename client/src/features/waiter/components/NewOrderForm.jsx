import { useEffect, useRef, useState } from 'react';
import { waiterApi } from '../services/waiterApi.js';
import { useAction } from '../hooks/useAction.js';
import { rupees } from './format.js';

// crypto.randomUUID is missing on plain http from another device, so do not rely on it.
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function NewOrderForm({ table, onDone, onClose }) {
  const [menu, setMenu] = useState(null);
  const [cart, setCart] = useState({});
  const [loadError, setLoadError] = useState('');
  const key = useRef(newKey()); // same key on retry, so a retry cannot create a second order
  const { run, busy, error } = useAction();

  useEffect(() => { waiterApi.menu().then(setMenu).catch((e) => setLoadError(e.message)); }, []);

  const change = (id, patch) => {
    key.current = newKey(); // the order changed, so it is a new request
    setCart((current) => ({ ...current, [id]: { quantity: 0, notes: '', ...current[id], ...patch } }));
  };
  const items = Object.entries(cart)
    .filter(([, line]) => line.quantity > 0)
    .map(([menuItemId, line]) => ({ menuItemId, ...line }));

  const submit = () => run(async () => {
    await waiterApi.createOrder({ tableId: table.id, items, requestId: key.current });
    onDone();
  });

  return (
    <section className="panel">
      <div className="row">
        <h2>New order · Table {table.tableNumber}</h2>
        <button onClick={onClose}>Close</button>
      </div>
      {!menu && !loadError && <p className="muted">Loading menu…</p>}
      {menu && !menu.length && <p className="muted">No dishes are available.</p>}
      {menu?.map((dish) => {
        const quantity = cart[dish.id]?.quantity ?? 0;
        return (
          <div className="menu-line" key={dish.id}>
            <span>{dish.name} <span className="muted">{rupees(dish.price)}</span></span>
            {quantity > 0 && (
              <input placeholder="Note, e.g. less spicy" aria-label={`Note for ${dish.name}`} maxLength={200}
                value={cart[dish.id].notes} onChange={(e) => change(dish.id, { notes: e.target.value })} />
            )}
            <span className="stepper">
              <button aria-label={`Remove one ${dish.name}`} disabled={!quantity} onClick={() => change(dish.id, { quantity: quantity - 1 })}>−</button>
              <b>{quantity}</b>
              <button aria-label={`Add one ${dish.name}`} disabled={quantity >= 50} onClick={() => change(dish.id, { quantity: quantity + 1 })}>+</button>
            </span>
          </div>
        );
      })}
      {(error || loadError) && <p className="error" role="alert">{error || loadError}</p>}
      <button className="primary" disabled={busy || !items.length} onClick={submit}>
        {busy ? 'Saving…' : 'Create order'}
      </button>
    </section>
  );
}
