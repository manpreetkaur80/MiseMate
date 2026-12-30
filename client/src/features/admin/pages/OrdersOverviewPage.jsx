import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Card, DemoNote, Page, Table, label, money, when } from '../components/ui.jsx';

const STATUSES = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'];

export default function OrdersOverviewPage() {
  const [query, setQuery] = useState({ status: '', from: '', to: '' });
  const load = useLoad(() => admin.orders(query), [query]);
  const set = (key) => (e) => setQuery({ ...query, [key]: e.target.value });
  return (
    <Page title="Orders" subtitle="Read only. Waiters and kitchen staff change order status." load={load}
      actions={
        <>
          <select aria-label="Status" value={query.status} onChange={set('status')}>
            <option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          <input aria-label="From date" type="date" value={query.from} onChange={set('from')} style={{ width: 'auto' }} />
          <input aria-label="To date" type="date" value={query.to} onChange={set('to')} style={{ width: 'auto' }} />
        </>
      }>{() => (
      <>
        <DemoNote show={load.data.some((o) => o.isDemo)} />
        <Card>
          <Table head={['Order', 'Placed', 'Table', 'Customer', 'Items', 'Total', 'Status']} empty="No orders match."
            rows={load.data.map((o) => [o._id, o.orderNumber, when(o.createdAt), o.tableId?.tableNumber,
              <>{o.customerName}<br /><span className="muted">{o.customerPhone}</span></>,
              o.items.map((i) => `${i.quantity} × ${i.name}`).join(', '), money(o.total),
              <Badge tone={o.status === 'CANCELLED' ? 'danger' : o.status === 'SERVED' ? '' : 'warn'}>{label(o.status)}</Badge>])} />
        </Card>
      </>
    )}</Page>
  );
}
