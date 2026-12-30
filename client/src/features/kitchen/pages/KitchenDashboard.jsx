import { Link, useOutletContext } from 'react-router-dom';
import KitchenStats from '../components/KitchenStats.jsx';
import KitchenBoard from '../components/KitchenBoard.jsx';
import KitchenEmptyState from '../components/KitchenEmptyState.jsx';
import OrderStatusBadge from '../components/OrderStatusBadge.jsx';
import { useNow } from '../components/useNow.js';
import { clock, duration, isDelayed } from '../components/format.js';
import '../styles/kitchen-dashboard.css';

export default function KitchenDashboard() {
  const { data, cardProps } = useOutletContext();
  const { summary, active, clockOffset } = data;
  const now = useNow(clockOffset);
  const delayed = active.filter((o) => isDelayed(o, now, summary.delayMinutes));

  return (
    <>
      <KitchenStats summary={summary} />
      {delayed.length > 0 && (
        <section className="card k-attention">
          <h2>Needs attention</h2>
          <ul>
            {delayed.map((o) => (
              <li key={o.id}>
                <button className="secondary" onClick={() => cardProps(o).onOpen(o.id)}>{o.orderNumber}</button>
                <span>Table {o.tableNumber}</span>
                <OrderStatusBadge status={o.status} />
                <strong>{duration(now - new Date(o.createdAt))}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      <KitchenBoard orders={active} limit={3} cardProps={cardProps} />
      <p><Link to="/kitchen/orders">Open the full order queue</Link></p>
      <section className="card">
        <h2>Recent kitchen activity</h2>
        {!summary.recent.length && <KitchenEmptyState>No kitchen activity yet today.</KitchenEmptyState>}
        <ul className="k-recent">
          {summary.recent.map((o) => (
            <li key={o.id}>
              <span className="muted">{clock(o.statusSince)}</span>
              <span><strong>{o.orderNumber}</strong> · Table {o.tableNumber}</span>
              <OrderStatusBadge status={o.status} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
