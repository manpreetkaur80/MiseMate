import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import OrderStatusTimeline from '../components/OrderStatusTimeline.jsx';
import OrderSummary from '../components/OrderSummary.jsx';
import Gate from '../components/Gate.jsx';
import ReviewForm from '../components/ReviewForm.jsx';
import { useLive } from '../hooks/useLive.js';
import { useSite } from '../context/SiteContext.jsx';
import { money } from '../utils/format.js';
import { downloadReceipt } from '../../../shared/utils/receipt.js';
import { customer } from '../services/customerService.js';

export default function TrackOrderPage() {
  const { id } = useParams();
  const [finished, setFinished] = useState('');
  // Sockets are staff-only, so customers poll until the order is finished.
  const order = useLive(async () => {
    const data = await customer.order(id);
    // Keep checking after food is served, until the bill is paid.
    if (data.paymentStatus === 'PAID' || data.status === 'CANCELLED') setFinished(id);
    return data;
  }, { every: finished === id ? 0 : 8000, key: id });
  const { restaurant } = useSite();
  return (
    <div className="c-wrap c-page c-narrow">
      <h1>Track your order</h1>
      <Gate source={order}>{(o) => (
        <div className="c-panel">
          <p><strong>{o.orderNumber}</strong>, table {o.tableNumber}</p>
          {order.error && <p className="c-error">Could not refresh: {order.error}</p>}
          {o.paymentStatus === 'PAID' && (
            <div className="c-paid" role="status">
              <strong>✓ Payment received</strong>
              <span>{money(o.total)} paid by {o.method}. Thank you!</span>
              <button onClick={() => downloadReceipt({ restaurant: restaurant.data, bill: o })}>Download bill</button>
            </div>
          )}
          {o.paymentStatus !== 'PAID' && o.status === 'SERVED' && <p>Enjoy your meal. Payment confirmation will appear here after you pay.</p>}
          <OrderStatusTimeline status={o.status} />
          <ul className="c-list">{o.items.map((i) => <li key={i.name}><span>{i.quantity} × {i.name}{i.notes && <small> ({i.notes})</small>}</span></li>)}</ul>
          <OrderSummary {...o} />
          {o.status === 'SERVED' && <ReviewForm key={id} token={id} review={o.review} onSaved={order.reload} />}
          <div className="c-inline"><button onClick={order.reload}>Refresh status</button><Link to="/menu">Order more</Link></div>
        </div>
      )}</Gate>
    </div>
  );
}
