import { Link } from 'react-router-dom';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Bars, Card, DemoNote, Page, Stat, Table, label, money, when } from '../components/ui.jsx';

export default function AdminDashboard() {
  const load = useLoad(admin.dashboard);
  const d = load.data;
  return (
    <Page title="Dashboard" subtitle="Today at a glance" load={load}>{() => (
      <>
        <DemoNote show={d.hasDemoData} />
        <div className="stats">
          <Stat name="Today's orders" value={d.todaysOrders} />
          <Stat name="Today's revenue" value={money(d.todaysRevenue)} note="Recorded payments" />
          <Stat name="Occupied tables" value={`${d.occupiedTables} / ${d.totalTables}`} />
          <Stat name="Pending orders" value={d.pendingOrders} />
          <Stat name="Low stock items" value={d.lowStock.length} />
          <Stat name="Waste, last 7 days" value={money(d.weekWasteCost)} note="Estimated cost" />
        </div>
        <div className="two">
          <Card title="Low stock">
            <Table head={['Ingredient', 'Usable', 'Reorder at']} empty="All stock is above reorder level."
              rows={d.lowStock.map((i) => [i._id, i.name, `${i.usable} ${i.unit}`, `${i.reorderLevel} ${i.unit}`])} />
            <Link to="/admin/inventory">Manage inventory</Link>
          </Card>
          <Card title="Best sellers, last 30 days">
            <Bars data={d.bestSellers.map((b) => ({ name: b.name, value: b.quantity }))} />
          </Card>
          <Card title={`Forecast shortages, next ${d.forecast.horizonDays} days`}>
            {d.forecast.enoughData ? (
              <Table head={['Ingredient', 'Short by']} empty="No shortage expected."
                rows={d.forecast.shortages.map((i) => [i.ingredientId, i.name, `${i.shortage} ${i.unit}`])} />
            ) : <p className="state">Not enough data yet.</p>}
            <Link to="/admin/forecast">Open forecast</Link>
          </Card>
          <Card title="Recent waste">
            <Table head={['Item', 'Quantity', 'Reason', 'When']} empty="No waste recorded."
              rows={d.recentWaste.map((w) => [w._id, w.ingredientId?.name ?? w.menuItemId?.name, `${w.quantity} ${w.unit}`, label(w.reason), when(w.createdAt)])} />
          </Card>
        </div>
      </>
    )}</Page>
  );
}
