import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Bars, Card, DemoNote, Page, Stat, day, label, money } from '../components/ui.jsx';

export default function ReportsPage() {
  const [days, setDays] = useState(30);
  const load = useLoad(() => admin.reports(days), [days]);
  const d = load.data;
  return (
    <Page title="Reports" load={load}
      actions={<select aria-label="Period" value={days} onChange={(e) => setDays(e.target.value)}>{[7, 30, 90].map((n) => <option key={n} value={n}>Last {n} days</option>)}</select>}>{() => (
      <>
        <DemoNote show={d.hasDemoData} />
        <div className="stats">
          <Stat name="Revenue" value={money(d.totalRevenue)} note="Recorded payments" />
          <Stat name="Payments" value={d.daily.reduce((s, x) => s + x.payments, 0)} />
          <Stat name="Unpaid bills" value={d.unpaidBills} note="All time" />
        </div>
        <div className="two">
          <Card title="Daily revenue"><Bars data={d.daily.map((x) => ({ name: day(x._id), value: x.revenue, text: money(x.revenue) }))} /></Card>
          <Card title="Best-selling dishes"><Bars data={d.bestSellers.map((x) => ({ name: x.name, value: x.quantity }))} /></Card>
          <Card title="Payment methods"><Bars data={d.methods.map((x) => ({ name: x._id, value: x.amount, text: money(x.amount) }))} /></Card>
          <Card title="Orders by status"><Bars data={d.statusCounts.map((x) => ({ name: label(x._id), value: x.count }))} /></Card>
        </div>
      </>
    )}</Page>
  );
}
