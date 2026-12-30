import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import KitchenOrderFilters, { FILTERS } from '../components/KitchenOrderFilters.jsx';
import KitchenBoard from '../components/KitchenBoard.jsx';
import KitchenOrderCard from '../components/KitchenOrderCard.jsx';
import KitchenEmptyState from '../components/KitchenEmptyState.jsx';
import { useNow } from '../components/useNow.js';
import { isDelayed } from '../components/format.js';
import '../styles/kitchen-orders.css';

const matches = (order, text) =>
  [order.orderNumber, `table ${order.tableNumber}`, ...order.items.map((i) => i.name)]
    .some((value) => value.toLowerCase().includes(text));

export default function KitchenOrdersPage() {
  const { data, cardProps } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('oldest');
  const now = useNow(data.clockOffset);

  const show = FILTERS.some(([key]) => key === params.get('show')) ? params.get('show') : 'ACTIVE';
  const text = search.trim().toLowerCase();

  let orders = show === 'SERVED' ? data.served : data.active;
  if (show === 'DELAYED') orders = orders.filter((o) => isDelayed(o, now, data.summary.delayMinutes));
  else if (show !== 'ACTIVE' && show !== 'SERVED') orders = orders.filter((o) => o.status === show);
  orders = orders
    .filter((o) => !text || matches(o, text))
    .sort((a, b) => (new Date(a.createdAt) - new Date(b.createdAt)) * (sort === 'oldest' ? 1 : -1));

  return (
    <>
      <KitchenOrderFilters show={show} onShow={(key) => setParams(key === 'ACTIVE' ? {} : { show: key })}
        search={search} onSearch={setSearch} sort={sort} onSort={setSort} />
      {show === 'ACTIVE' ? (
        <KitchenBoard orders={orders} cardProps={cardProps} />
      ) : orders.length ? (
        <div className="k-grid">{orders.map((o) => <KitchenOrderCard key={o.id} order={o} {...cardProps(o)} />)}</div>
      ) : (
        <KitchenEmptyState>{text ? 'No orders match your search.' : 'No orders here.'}</KitchenEmptyState>
      )}
    </>
  );
}
