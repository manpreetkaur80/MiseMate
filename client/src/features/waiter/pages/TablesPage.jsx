import { useState } from 'react';
import { waiterApi } from '../services/waiterApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { useAction } from '../hooks/useAction.js';
import Feedback from '../components/Feedback.jsx';
import OrderCard from '../components/OrderCard.jsx';
import Reservations from '../components/Reservations.jsx';
import NewOrderForm from '../components/NewOrderForm.jsx';
import { label } from '../components/format.js';

export default function TablesPage() {
  const { data: tables, error, refresh } = usePolling(waiterApi.tables);
  const [selectedId, setSelectedId] = useState(null);
  const [ordering, setOrdering] = useState(false);
  const action = useAction(refresh);
  const table = tables?.find((t) => t.id === selectedId);
  const setStatus = (status) => action.run(() => waiterApi.setTableStatus(table.id, status));

  return (
    <>
      <h1>Tables</h1>
      <Feedback data={tables} error={error} empty="No tables set up yet." />
      <div className="grid tables">
        {tables?.map((t) => (
          <button key={t.id} className={`table-tile ${t.status.toLowerCase()} ${t.id === selectedId ? 'selected' : ''}`}
            onClick={() => { setSelectedId(t.id); setOrdering(false); }}>
            <b>Table {t.tableNumber}</b>
            <span>Seats {t.capacity}</span>
            <span className="badge">{label(t.status)}</span>
          </button>
        ))}
      </div>

      {table && !ordering && (
        <section className="panel">
          <h2>Table {table.tableNumber}</h2>
          <div className="actions">
            <button className="primary" onClick={() => setOrdering(true)}>New order</button>
            {table.status !== 'AVAILABLE' && (
              <button disabled={action.busy} onClick={() => setStatus('AVAILABLE')}>Close table</button>
            )}
            {table.status === 'AVAILABLE' && (
              <>
                <button disabled={action.busy} onClick={() => setStatus('RESERVED')}>Reserve</button>
                <button disabled={action.busy} onClick={() => setStatus('OCCUPIED')}>Seat guests</button>
              </>
            )}
          </div>
          {action.error && <p className="error" role="alert">{action.error}</p>}
          {!table.orders.length && <p className="muted">No open order.</p>}
          <div className="grid">{table.orders.map((o) => <OrderCard key={o.id} order={o} onChange={refresh} />)}</div>
        </section>
      )}
      {table && ordering && (
        <NewOrderForm key={table.id} table={table} onClose={() => setOrdering(false)}
          onDone={() => { setOrdering(false); refresh(); }} />
      )}
      <Reservations onChange={refresh} />
    </>
  );
}
