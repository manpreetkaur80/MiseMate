import OrderStatusBadge from './OrderStatusBadge.jsx';
import OrderActionButton from './OrderActionButton.jsx';
import { useNow } from './useNow.js';
import { clock, duration, isDelayed, sourceText } from './format.js';

export default function KitchenOrderCard({ order, clockOffset, delayMinutes, busy, onSetStatus, onOpen }) {
  const now = useNow(clockOffset);
  const delayed = isDelayed(order, now, delayMinutes);
  const cooking = order.status === 'ACCEPTED' || order.status === 'PREPARING';

  return (
    <article className={`card k-ticket k-edge-${order.status.toLowerCase()}${delayed ? ' k-late' : ''}`}>
      <div className="k-ticket-head">
        <span className="k-table">Table {order.tableNumber ?? '—'}</span>
        {cooking && <span className="k-timer" title="Time since the order was placed">{duration(now - new Date(order.createdAt))}</span>}
      </div>
      <div className="k-ticket-meta">
        <strong className="k-number">{order.orderNumber}</strong>
        <OrderStatusBadge status={order.status} />
        {delayed && <span className="k-badge k-delayed">Delayed</span>}
      </div>
      <p className="muted k-small">
        {sourceText(order.source)} · ordered {clock(order.createdAt)}
        {order.status === 'PREPARING' && ` · cooking ${duration(now - new Date(order.statusSince))}`}
        {order.status === 'READY' && ` · waiting for waiter ${duration(now - new Date(order.statusSince))}`}
      </p>
      <ul className="k-items">
        {order.items.map((item, i) => (
          <li key={i}>
            <span className="k-qty">{item.quantity}×</span>
            <span>{item.name}{item.notes && <span className="k-note">{item.notes}</span>}</span>
          </li>
        ))}
      </ul>
      <div className="k-ticket-actions">
        <button className="secondary" onClick={() => onOpen(order.id)}>Details</button>
        <OrderActionButton order={order} busy={busy} onSetStatus={onSetStatus} />
      </div>
    </article>
  );
}
