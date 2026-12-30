import { STATUS_TEXT } from './format.js';

export default function OrderStatusBadge({ status }) {
  return <span className={`k-badge k-${status.toLowerCase()}`}>{STATUS_TEXT[status] ?? status}</span>;
}
