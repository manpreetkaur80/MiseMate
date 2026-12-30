// The report screen shared by Kitchen and Waiter. Reports are information only: stock does not change.
import { useState } from 'react';
import { useLoad } from '../admin/hooks/useLoad.js';
import { Card, Form, Table, label, when } from '../admin/components/ui.jsx';
import { wasteApi } from './wasteService.js';
import { useRequestKey } from './useRequestKey.js';
import './waste-plus.css';

const TYPES = ['PLATE_LEFTOVER', 'PREPARATION', 'SURPLUS', 'OTHER'];
const UNITS = ['portions', 'pieces', 'g', 'kg', 'ml', 'L'];

export default function StaffWasteReport({ title }) {
  const [kind, setKind] = useState('dish');
  const submit = useRequestKey();
  const load = useLoad(async () => {
    const [dishes, reports] = await Promise.all([wasteApi.dishes(), wasteApi.myReports()]);
    return { dishes, reports };
  });
  const d = load.data;

  const fields = d && [
    { name: 'type', label: 'Type', type: 'select', required: true, options: TYPES.map((t) => [t, label(t)]) },
    kind === 'dish'
      ? { name: 'menuItemId', label: 'Dish', type: 'select', required: true, options: d.dishes.map((x) => [x.id, x.name]) }
      : { name: 'itemName', label: 'Item', required: true },
    { name: 'quantity', label: 'Quantity', type: 'number', min: 0.001, required: true },
    { name: 'unit', label: 'Unit', type: 'select', required: true, default: kind === 'dish' ? 'portions' : 'kg', options: UNITS.map((u) => [u, u]) },
    { name: 'note', label: 'Note' },
  ];

  return (
    <div className="wp-staff">
      {title && <h1>{title}</h1>}
      {load.error && <p className="error" role="alert">{load.error} <button className="small secondary" onClick={load.reload}>Retry</button></p>}
      {!d ? !load.error && <p className="state">Loading…</p> : (
        <>
          <Card title="New report">
            <div className="row">
              {[['dish', 'Dish'], ['other', 'Other item']].map(([k, text]) => (
                <button key={k} type="button" aria-pressed={kind === k} className={`small ${kind === k ? 'primary' : 'secondary'}`} onClick={() => setKind(k)}>{text}</button>
              ))}
            </div>
            <p className="muted">This tells the admin what was wasted. It does not change stock.</p>
            <Form key={kind} fields={fields} submit="Send report"
              onSubmit={async (values) => { await submit(values, wasteApi.addReport); await load.reload(); }} />
          </Card>
          <Card title="My recent reports">
            <Table head={['When', 'Type', 'Item', 'Quantity', 'Note']} empty="You have not sent a report yet."
              rows={d.reports.map((r) => [r.id, when(r.createdAt), label(r.type), r.itemName, `${r.quantity} ${r.unit}`, r.note])} />
          </Card>
        </>
      )}
    </div>
  );
}
