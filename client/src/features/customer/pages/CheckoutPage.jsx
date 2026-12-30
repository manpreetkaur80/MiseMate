import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import OrderSummary, { estimate } from '../components/OrderSummary.jsx';
import Gate from '../components/Gate.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useLive } from '../hooks/useLive.js';
import { customer } from '../services/customerService.js';
import { read } from '../utils/storage.js';
import { rememberOrder } from '../utils/history.js';
import { money } from '../utils/format.js';

export default function CheckoutPage() {
  const cart = useCart();
  const { menu, restaurant } = useSite();
  const navigate = useNavigate();
  const [qr] = useState(() => read('misemate.table', '', 'sessionStorage'));
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [tableId, setTableId] = useState('');
  // Availability depends on who is asking: your own table or booking opens once your phone number is typed.
  const typed = phone.replace(/\D/g, '');
  const phoneKey = typed.length >= 10 ? typed.slice(-10) : '';
  const tables = useLive(async () => {
    const linked = qr ? await customer.tables(qr, phoneKey) : [];
    return linked.length ? { list: linked, linked: true } : { list: await customer.tables('', phoneKey), linked: false };
  }, { every: 15000, key: phoneKey });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  if (!cart.lines.length) return <div className="c-wrap c-page c-state"><p>Your cart is empty.</p><Link className="c-btn" to="/menu">Browse the menu</Link></div>;

  const totals = estimate(cart.subtotal, restaurant.data?.taxPercent);
  const linked = tables.data?.linked ? tables.data.list[0] : null;
  const open = tables.data?.list.filter((t) => t.available) ?? [];
  const booked = open.find((t) => t.yourBooking);
  const chosen = linked ? (linked.available ? linked.id : '') : (open.some((t) => t.id === tableId) ? tableId : booked?.id ?? '');

  async function submit(e) {
    e.preventDefault();
    if (sending.current) return;
    const digits = phone.replace(/[\s()-]/g, '');
    if (name.trim().length < 2) return setError('Enter your full name.');
    if (!/^\+?\d{10,15}$/.test(digits)) return setError('Enter a valid phone number (10 to 15 digits).');
    if (!chosen) return setError(linked ? 'This table is not free. Please ask a waiter.' : 'Select your table.');
    sending.current = true; setBusy(true); setError('');
    try {
      const order = await customer.placeOrder({
        customerName: name.trim(), customerPhone: digits, requestId: cart.requestId, expectedTotal: totals.total,
        ...(linked ? { qrToken: qr } : { tableId: chosen }),
        items: cart.lines.map((l) => ({ menuItemId: l.id, quantity: l.quantity, notes: l.notes })),
      });
      rememberOrder(order.trackingToken, cart.lines);
      navigate(`/order-confirmation/${order.trackingToken}`, { replace: true });
      cart.clear();
    } catch (err) {
      setError(err.message);
      menu.reload(); restaurant.reload(); tables.reload();
      sending.current = false; setBusy(false);
    }
  }

  return (
    <div className="c-wrap c-page">
      <h1>Checkout</h1>
      <div className="c-split">
        <form className="c-panel" onSubmit={submit} noValidate>
          <label>Full name<input autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Phone number<input type="tel" autoComplete="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <Gate source={tables}>{({ list }) => (linked ? (linked.available
            ? <p>Ordering for <strong>table {linked.tableNumber}</strong></p>
            : <p className="c-error">Table {linked.tableNumber} is {linked.reason === 'IN_USE' ? 'already in use' : 'reserved'}. If it is yours, enter the phone number you used before.</p>)
            : list.length ? (
              <>
                <label>Table
                  <select value={chosen} onChange={(e) => setTableId(e.target.value)}>
                    <option value="">Choose your table</option>
                    {list.map((t) => (
                      <option key={t.id} value={t.id} disabled={!t.available}>
                        Table {t.tableNumber} ({t.capacity} seats){t.yourBooking ? ', your booking' : t.available ? '' : t.reason === 'IN_USE' ? ', in use' : ', reserved'}
                      </option>
                    ))}
                  </select>
                </label>
                <small>Booked a table or ordering again? Enter the same phone number to unlock it.</small>
              </>
            ) : <p className="c-error">No tables are set up. Please ask a waiter.</p>)}</Gate>
          {error && <p className="c-error" role="alert">{error}</p>}
          <button disabled={busy || !cart.ready}>{busy ? 'Placing order…' : `Place order for ${money(totals.total)}`}</button>
          {!cart.ready && menu.data && <p className="c-error">Some dishes are unavailable. <Link to="/cart">Fix your cart</Link></p>}
        </form>
        <aside className="c-panel">
          <h2>Your order</h2>
          <ul className="c-list">
            {cart.lines.map((l) => <li key={l.id}><span>{l.quantity} × {l.name}</span><span>{l.item && !l.problem ? money(l.item.price * l.quantity) : l.problem}</span></li>)}
          </ul>
          <OrderSummary {...totals} saved={cart.saved} />
          <Link to="/cart">Edit cart</Link>
        </aside>
      </div>
    </div>
  );
}
