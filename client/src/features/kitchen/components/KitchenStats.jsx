import { Link } from 'react-router-dom';

export default function KitchenStats({ summary }) {
  const stats = [
    ['New orders', summary.incoming, 'ACCEPTED', 'Accepted by waiter, not started'],
    ['Preparing', summary.preparing, 'PREPARING'],
    ['Ready', summary.ready, 'READY', 'Waiting to be served'],
    ['Served today', summary.servedToday, 'SERVED'],
    ['Delayed', summary.delayed, 'DELAYED', `Not ready after ${summary.delayMinutes} min`],
  ];
  return (
    <div className="k-stats">
      {stats.map(([name, value, filter, note]) => (
        <Link key={name} to={`/kitchen/orders?show=${filter}`}
          className={`card k-stat k-edge-${filter.toLowerCase()}${filter === 'DELAYED' && value ? ' k-late' : ''}`}>
          <strong>{value}</strong>
          <span>{name}</span>
          {note && <small className="muted">{note}</small>}
        </Link>
      ))}
    </div>
  );
}
