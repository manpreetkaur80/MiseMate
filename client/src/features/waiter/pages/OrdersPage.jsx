import { useCallback, useState } from 'react';
import { waiterApi } from '../services/waiterApi.js';
import { usePolling } from '../hooks/usePolling.js';
import Feedback from '../components/Feedback.jsx';
import OrderCard from '../components/OrderCard.jsx';
import { label } from '../components/format.js';

const FILTERS = ['ALL', 'PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED'];

export default function OrdersPage() {
  const load = useCallback(() => waiterApi.orders('active'), []);
  const { data, error, refresh } = usePolling(load);
  const [filter, setFilter] = useState('ALL');
  const shown = data?.filter((o) => filter === 'ALL' || o.status === filter);

  return (
    <>
      <h1>Active orders</h1>
      <div className="actions">
        {FILTERS.map((f) => (
          <button key={f} className={f === filter ? 'primary' : ''} onClick={() => setFilter(f)}>{label(f)}</button>
        ))}
      </div>
      <Feedback data={shown} error={error} empty="No orders here." />
      <div className="grid">{shown?.map((o) => <OrderCard key={o.id} order={o} onChange={refresh} />)}</div>
    </>
  );
}
