import KitchenOrderCard from './KitchenOrderCard.jsx';
import KitchenEmptyState from './KitchenEmptyState.jsx';

export const COLUMNS = [
  ['ACCEPTED', 'New', 'No new orders.'],
  ['PREPARING', 'Preparing', 'Nothing is being prepared.'],
  ['READY', 'Ready for waiter', 'No orders waiting to be served.'],
];

/** Three columns, one per kitchen stage. `limit` shortens them for the dashboard. */
export default function KitchenBoard({ orders, limit = Infinity, cardProps }) {
  return (
    <div className="k-board">
      {COLUMNS.map(([status, title, empty]) => {
        const list = orders.filter((o) => o.status === status);
        return (
          <section key={status} className="k-column" aria-label={title}>
            <h2>{title} <span className="k-count">{list.length}</span></h2>
            {!list.length && <KitchenEmptyState>{empty}</KitchenEmptyState>}
            {list.slice(0, limit).map((o) => <KitchenOrderCard key={o.id} order={o} {...cardProps(o)} />)}
            {list.length > limit && <p className="muted">+{list.length - limit} more in the order queue</p>}
          </section>
        );
      })}
    </div>
  );
}
