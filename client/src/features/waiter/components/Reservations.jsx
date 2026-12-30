import { waiterApi } from '../services/waiterApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { useAction } from '../hooks/useAction.js';

const at = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export default function Reservations({ onChange }) {
  const { data, error, refresh } = usePolling(waiterApi.reservations);
  const action = useAction(() => { refresh(); onChange(); });

  return (
    <section className="panel">
      <h2>Reservations</h2>
      {(error || action.error) && <p className="error" role="alert">{error || action.error}</p>}
      {data && !data.length && <p className="muted">No upcoming bookings.</p>}
      {data?.map((r) => (
        <div className="row" key={r.id}>
          <span><b>{at(r.startAt)}</b> · Table {r.tableNumber} · {r.customerName} ({r.partySize}) · {r.customerPhone}</span>
          {r.status === 'SEATED' ? <span className="badge">Seated</span> : (
            <span className="actions">
              <button disabled={action.busy} onClick={() => action.run(() => waiterApi.seatReservation(r.id))}>Mark arrived</button>
              <button disabled={action.busy} onClick={() => window.confirm('Cancel this booking?') && action.run(() => waiterApi.cancelReservation(r.id))}>Cancel</button>
            </span>
          )}
        </div>
      ))}
    </section>
  );
}
