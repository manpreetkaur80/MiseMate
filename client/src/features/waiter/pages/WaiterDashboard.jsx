import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { waiterApi } from '../services/waiterApi.js';
import { usePolling } from '../hooks/usePolling.js';
import Feedback from '../components/Feedback.jsx';
import OrderCard from '../components/OrderCard.jsx';

export default function WaiterDashboard() {
  const load = useCallback(() => Promise.all([waiterApi.dashboard(), waiterApi.orders()]), []);
  const { data, error, refresh } = usePolling(load);
  const [summary, orders] = data ?? [];
  const urgent = orders?.filter((o) => o.status === 'PLACED' || o.status === 'READY') ?? [];

  return (
    <>
      <h1>Dashboard</h1>
      <Feedback data={data} error={error} />
      {summary && (
        <>
          <div className="stats">
            {[
              ['Active tables', summary.activeTables, 'tables'],
              ['Available tables', summary.availableTables, 'tables'],
              ['Awaiting attention', summary.awaitingAttention, 'orders'],
              ['Ready to serve', summary.readyToServe, 'orders'],
              ['Pending bills', summary.pendingBills, 'billing'],
            ].map(([title, value, page]) => (
              <Link key={title} to={`/waiter/${page}`} className="stat"><b>{value}</b>{title}</Link>
            ))}
          </div>
          <h2>Needs you now</h2>
          {!urgent.length && <p className="muted">Nothing waiting.</p>}
          <div className="grid">{urgent.map((o) => <OrderCard key={o.id} order={o} onChange={refresh} />)}</div>
        </>
      )}
    </>
  );
}
