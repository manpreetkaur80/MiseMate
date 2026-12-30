import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Bars, Card, Form, Page, Stat, Table, day, label, money, useRequestId, when } from '../components/ui.jsx';

const REASONS = ['EXPIRED', 'SPOILED', 'OVER_PREPARED', 'DAMAGED', 'PREPARATION_LOSS', 'OTHER'];

export default function WasteTrackerPage() {
  const [days, setDays] = useState(30);
  const [kind, setKind] = useState('ingredient');
  const [requestId, renewRequestId] = useRequestId();
  const load = useLoad(async () => {
    const [records, summary, stock, menu] = await Promise.all([admin.waste(), admin.wasteSummary(days), admin.inventory(), admin.menu()]);
    return { records, summary, stock, menu };
  }, [days]);
  const d = load.data;

  return (
    <Page title="Waste tracker" load={load}
      actions={<select aria-label="Period" value={days} onChange={(e) => setDays(e.target.value)}>{[7, 30, 90].map((n) => <option key={n} value={n}>Last {n} days</option>)}</select>}>{() => {
      const s = d.summary;
      const batches = d.stock.flatMap((i) => i.batches.map((b) => [b._id, `${i.name}: ${b.quantityRemaining} ${i.unit}, expires ${day(b.expiryDate)}`]));
      const fields = [
        kind === 'ingredient'
          ? { name: 'ingredientId', label: 'Ingredient', type: 'select', required: true, options: d.stock.map((i) => [i._id, `${i.name} (${i.unit})`]) }
          : { name: 'menuItemId', label: 'Dish', type: 'select', required: true, options: d.menu.map((m) => [m._id, m.name]) },
        { name: 'quantity', label: kind === 'ingredient' ? 'Quantity (in its unit)' : 'Portions', type: 'number', min: 0.001, required: true },
        { name: 'reason', label: 'Reason', type: 'select', required: true, options: REASONS.map((r) => [r, label(r)]) },
        ...(kind === 'ingredient' ? [{ name: 'batchId', label: 'Batch (needed for expired stock)', type: 'select', options: batches }] : []),
        { name: 'note', label: 'Note' },
        { name: 'removeFromStock', label: 'Remove from stock', type: 'checkbox', default: true },
      ];
      return (
        <>
          <div className="stats">
            <Stat name="Entries" value={s.entries} />
            <Stat name="Estimated cost" value={money(s.totalCost)} note={s.unknownCostEntries ? `${s.unknownCostEntries} entries have missing cost data` : 'From recorded purchase costs'} />
            <Stat name="Top reason" value={s.byReason[0] ? label(s.byReason[0].key) : '—'} />
            <Stat name="Most often wasted" value={s.byItem[0]?.name ?? '—'} />
          </div>
          <Card title="Record waste">
            <div className="row">
              {['ingredient', 'dish'].map((k) => <button key={k} type="button" className={`small ${kind === k ? '' : 'secondary'}`} onClick={() => setKind(k)}>{label(k)}</button>)}
            </div>
            <p className="muted">Untick “Remove from stock” if an order already used these ingredients, so they are not deducted twice.</p>
            <Form key={kind} fields={fields} submit="Record waste"
              onSubmit={async (v) => { await admin.addWaste({ ...v, requestId }); renewRequestId(); await load.reload(); }} />
          </Card>
          <div className="two">
            <Card title="By reason (entries)"><Bars data={s.byReason.map((r) => ({ name: label(r.key), value: r.entries }))} /></Card>
            <Card title="Most wasted items">
              <Table head={['Item', 'Quantity', 'Times', 'Cost']} rows={s.byItem.map((i) => [i.name + i.unit, i.name, `${i.quantity} ${i.unit}`, i.entries, money(i.cost)])} />
            </Card>
            <Card title="Daily cost"><Bars data={s.daily.map((r) => ({ name: day(r.key), value: r.cost, text: money(r.cost) }))} /></Card>
            <Card title="Weekly cost"><Bars data={s.weekly.map((r) => ({ name: `Week of ${day(r.key)}`, value: r.cost, text: money(r.cost) }))} /></Card>
          </div>
          <Card title="Waste log">
            <Table head={['When', 'Item', 'Quantity', 'Reason', 'Est. cost', 'Note', 'By']} empty="No waste recorded."
              rows={d.records.map((w) => [w._id, when(w.createdAt), w.ingredientId?.name ?? w.menuItemId?.name, `${w.quantity} ${w.unit}`, label(w.reason),
                <>{money(w.estimatedCost)} {w.costIsPartial && <Badge tone="warn">partial</Badge>}</>, w.note, w.recordedBy?.name])} />
          </Card>
        </>
      );
    }}</Page>
  );
}
