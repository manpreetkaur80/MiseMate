import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Gate from '../components/Gate.jsx';
import OrderSummary from '../components/OrderSummary.jsx';
import Recommendations from '../components/Recommendations.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useOrderHistory } from '../hooks/useOrderHistory.js';
import { clearHistory, findDish } from '../utils/history.js';
import { money } from '../utils/format.js';
import { dateTime } from '../utils/booking.js';
import { downloadReceipt } from '../../../shared/utils/receipt.js';

const MONTH = 30 * 86400000;
const FILTERS = [['all', 'All'], ['recent', 'Last 30 days'], ['older', 'Older']];
const LABEL = { PLACED: 'Order placed', ACCEPTED: 'Accepted', PREPARING: 'Preparing', READY: 'Ready', SERVED: 'Served', CANCELLED: 'Cancelled' };

export default function MyOrdersPage() {
  const history = useOrderHistory(20000);
  const { menu, restaurant } = useSite();
  const cart = useCart();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [asking, setAsking] = useState(false);

  // Adds to the cart at today's price and availability. Checkout then creates a brand new order.
  function reorder(order) {
    const skipped = [];
    for (const line of order.items) {
      const dish = findDish(order.token, line, menu.data.items);
      if (!dish?.isAvailable) { skipped.push(`${line.name} (${dish ? 'currently unavailable' : 'no longer on the menu'})`); continue; }
      const inCart = cart.lines.find((l) => l.id === dish.id);
      if (!inCart) cart.add(dish, line.quantity, line.notes);
      else if (inCart.quantity < line.quantity) cart.update(dish.id, { quantity: line.quantity });
    }
    navigate('/cart', { state: { skipped } });
  }

  return (
    <div className="c-wrap c-page">
      <h1>My orders</h1>
      <p>Orders placed from this browser.</p>
      <Gate source={history}>{(orders) => {
        if (!orders.length) return <div className="c-state"><p>You have no orders on this device yet.</p><Link className="c-btn" to="/menu">Browse the menu</Link></div>;
        const shown = orders.filter((o) => filter === 'all' || (Date.now() - new Date(o.createdAt) < MONTH) === (filter === 'recent'));
        return (
          <>
            <div className="c-inline c-filters">
              {FILTERS.map(([key, text]) => <button key={key} className={filter === key ? '' : 'c-link'} aria-pressed={filter === key} onClick={() => setFilter(key)}>{text}</button>)}
              <span>{orders.length} {orders.length === 1 ? 'order' : 'orders'}</span>
            </div>
            {!shown.length && <p className="c-state">No orders in this period.</p>}
            <div className="c-grid">
              {shown.map((o) => (
                <article className="c-panel" key={o.token}>
                  <p><strong>{o.orderNumber}</strong><br /><small>{dateTime(o.createdAt)}, table {o.tableNumber}</small></p>
                  <p>{LABEL[o.status] ?? o.status} · {o.paymentStatus === 'PAID' ? 'Paid' : 'Not paid'}</p>
                  <ul className="c-list">{o.items.map((i) => <li key={i.name}><span>{i.quantity} × {i.name}</span><span>{money(i.quantity * i.unitPrice)}</span></li>)}</ul>
                  <OrderSummary {...o} />
                  <div className="c-inline">
                    <button disabled={!menu.data} onClick={() => reorder(o)}>Reorder</button>
                    <Link to={`/track-order/${o.token}`}>Details</Link>
                    {o.paymentStatus === 'PAID' && <button className="c-link" onClick={() => downloadReceipt({ restaurant: restaurant.data, bill: o })}>Download bill</button>}
                  </div>
                </article>
              ))}
            </div>
          </>
        );
      }}</Gate>
      {history.data && menu.data && <Recommendations orders={history.data} menu={menu.data} fallback />}
      {history.data?.length > 0 && (
        <p>{asking
          ? <>Remove this history from this browser? <button className="c-link" onClick={() => { clearHistory(); setAsking(false); history.reload(); }}>Yes, remove</button> <button className="c-link" onClick={() => setAsking(false)}>Keep it</button></>
          : <button className="c-link" onClick={() => setAsking(true)}>Clear history (shared device)</button>}</p>
      )}
    </div>
  );
}
