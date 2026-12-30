import { Link } from 'react-router-dom';
import { waiterApi } from '../services/waiterApi.js';
import { useAction } from '../hooks/useAction.js';
import { label, rupees } from './format.js';

export default function OrderCard({ order, onChange }) {
  const { run, busy, error } = useAction(onChange);
  const cancel = () => {
    if (window.confirm(`Cancel order ${order.orderNumber}?`)) run(() => waiterApi.cancelOrder(order.id));
  };

  return (
    <article className={`card status-${order.status.toLowerCase()}`}>
      <div className="row">
        <h3>Table {order.tableNumber}</h3>
        <span className="badge">{label(order.status)}</span>
      </div>
      <p className="muted">{order.orderNumber} · {order.source === 'WEBSITE' ? 'Website' : 'Staff'}</p>
      <ul>
        {order.items.map((item, index) => (
          <li key={index}>{item.quantity} × {item.name}{item.notes && <em> ({item.notes})</em>}</li>
        ))}
      </ul>
      <p><strong>{rupees(order.subtotal)}</strong> <span className="muted">before tax</span></p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        {order.status === 'PLACED' && (
          <button className="primary" disabled={busy} onClick={() => run(() => waiterApi.sendToKitchen(order.id))}>Send to kitchen</button>
        )}
        {order.status === 'READY' && (
          <button className="primary" disabled={busy} onClick={() => run(() => waiterApi.served(order.id))}>Mark served</button>
        )}
        {order.status === 'SERVED' && <Link className="button" to="/waiter/billing">Go to billing</Link>}
        {['PLACED', 'ACCEPTED'].includes(order.status) && (
          <button className="danger" disabled={busy} onClick={cancel}>Cancel</button>
        )}
      </div>
    </article>
  );
}
