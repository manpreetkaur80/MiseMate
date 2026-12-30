import { useEffect, useRef } from 'react';
import OrderStatusBadge from './OrderStatusBadge.jsx';
import OrderActionButton from './OrderActionButton.jsx';
import { useNow } from './useNow.js';
import { clock, duration, sourceText } from './format.js';

export default function OrderDetailsModal({ order, clockOffset, busy, onSetStatus, onClose }) {
  const now = useNow(clockOffset);
  const close = useRef(null);
  useEffect(() => {
    close.current.focus();
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  return (
    <div className="k-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card k-modal" role="dialog" aria-modal="true" aria-label={`Order ${order.orderNumber}`}>
        <div className="k-ticket-head">
          <span className="k-table">Table {order.tableNumber ?? '—'}</span>
          <button ref={close} className="secondary" onClick={onClose}>Close</button>
        </div>
        <div className="k-ticket-meta">
          <strong className="k-number">{order.orderNumber}</strong>
          <OrderStatusBadge status={order.status} />
        </div>
        <dl className="k-facts">
          <dt>Source</dt><dd>{sourceText(order.source)}</dd>
          <dt>Ordered</dt><dd>{clock(order.createdAt)}{order.status !== 'SERVED' && ` (${duration(now - new Date(order.createdAt))} ago)`}</dd>
          {order.status !== 'SERVED' && <><dt>In this stage</dt><dd>{duration(now - new Date(order.statusSince))}</dd></>}
          <dt>Dishes</dt><dd>{order.items.reduce((n, i) => n + i.quantity, 0)}</dd>
        </dl>
        <ul className="k-items k-items-large">
          {order.items.map((item, i) => (
            <li key={i}>
              <span className="k-qty">{item.quantity}×</span>
              <span>{item.name}{item.notes && <span className="k-note">{item.notes}</span>}</span>
            </li>
          ))}
        </ul>
        <div className="k-ticket-actions">
          <OrderActionButton order={order} busy={busy} onSetStatus={onSetStatus} />
        </div>
      </div>
    </div>
  );
}
