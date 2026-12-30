import { useState } from 'react';
import { useLoad } from '../admin/hooks/useLoad.js';
import { Badge, Card, DemoNote, Form, Page, Stat, Table, day, label, money, when } from '../admin/components/ui.jsx';
import { wasteApi } from './wasteService.js';
import { useRequestKey } from './useRequestKey.js';
import { downloadCsv } from './csv.js';
import './waste-plus.css';

const METHODS = ['DONATED', 'COMPOSTED', 'RECYCLED', 'USED_OIL', 'DISCARDED'];
const UNITS = ['portions', 'pieces', 'g', 'kg', 'ml', 'L'];
const LEVELS = { EXPIRED: ['danger', 'Expired. Do not use'], TODAY: ['danger', 'Expires today'], WITHIN_2: ['warn', 'Within 2 days'], WITHIN_5: ['', 'Within 5 days'] };
const TONES = { danger: 'Urgent', warn: 'Check', '': 'Note' };

const rupees = (n) => (n == null ? '—' : money(n));
const percent = (n) => (n == null ? '—' : `${n}%`);

function downloadPurchases(d) {
  downloadCsv(`purchases-${new Date().toLocaleDateString('en-CA')}.csv`, [
    ['Ingredient', 'Unit', 'Expected use', 'Usable stock', 'Quantity to buy', 'Estimated cost (INR)', 'Last supplier'],
    ...d.purchases.map((p) => [p.name, p.unit, p.expectedUse, p.usable, p.buy, p.cost ?? 'Unknown', p.supplier]),
  ]);
}

export default function WastePurchasingPage() {
  const [days, setDays] = useState('30');
  const [cover, setCover] = useState('3');
  const [buffer, setBuffer] = useState('10');
  const [expiry, setExpiry] = useState({ busy: false, message: '', failed: false });
  const submit = useRequestKey();
  const load = useLoad(async () => {
    const [overview, reports, disposals] = await Promise.all([wasteApi.overview(days, cover, buffer), wasteApi.staffReports(), wasteApi.disposals()]);
    return { ...overview, reports, disposals };
  }, [days, cover, buffer]);
  const d = load.data;

  async function recordNow() {
    setExpiry({ busy: true, message: '', failed: false });
    try {
      const { recorded, failed } = await wasteApi.recordExpired();
      setExpiry({ busy: false, failed: failed > 0, message: `Recorded ${recorded} expired batch(es).${failed ? ` ${failed} could not be recorded; try again.` : ''}` });
      await load.reload();
    } catch (e) {
      setExpiry({ busy: false, failed: true, message: e.message });
    }
  }

  const select = (name, value, set, options) => (
    <select aria-label={name} value={value} onChange={(e) => set(e.target.value)}>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );

  return (
    <Page title="Waste & purchasing" subtitle="Buying advice from your sales and stock. Nothing is ordered automatically." load={load}
      actions={
        <>
          {select('Period', days, setDays, [7, 30, 90].map((n) => [String(n), `Last ${n} days`]))}
          {select('Buy for', cover, setCover, [1, 3, 7].map((n) => [String(n), `Buy for ${n} day${n > 1 ? 's' : ''}`]))}
          {select('Safety buffer', buffer, setBuffer, [0, 10, 20, 30].map((n) => [String(n), `${n}% safety buffer`]))}
        </>
      }>{() => {
      const s = d.summary;
      const known = d.purchases.filter((p) => p.cost != null);
      const total = known.reduce((sum, p) => sum + p.cost, 0);
      return (
        <>
          <DemoNote show={d.hasDemoData} />
          <div className="stats">
            <Stat name="Waste cost" value={rupees(s.wasteCost)} note={`Previous ${d.days} days: ${rupees(s.previousCost)}`} />
            <Stat name="Loss to expiry" value={rupees(s.expiryLoss)} note="Part of the waste cost" />
            <Stat name="Waste share" value={percent(s.wasteShare)} note="Of stock value used or wasted" />
            <Stat name="Utilization" value={percent(s.utilization)} note="Stock value that went into dishes" />
            <Stat name="Waste reduction" value={percent(s.reduction)} note={s.reduction < 0 ? 'Below zero: waste went up' : `Against the previous ${d.days} days`} />
          </div>
          {s.missingCost > 0 && <p className="notice">{s.missingCost} waste entries have missing or partial cost data, so money figures may be low.</p>}

          <Card title="What to do now">
            {d.advice.length === 0 ? <p className="state">Nothing needs attention right now.</p> : (
              <ul className="wp-advice">
                {d.advice.map((a) => <li key={a.text}><Badge tone={a.tone}>{TONES[a.tone]}</Badge><span>{a.text}</span></li>)}
              </ul>
            )}
          </Card>

          <Card title="Suggested purchases">
            {!d.enoughData && <p className="notice">Fewer than 3 days of sales, so these quantities only restore reorder levels.</p>}
            <Table head={['Ingredient', 'Expected use', 'Usable stock', 'Quantity to buy', 'Estimated cost', 'Last supplier']}
              empty={d.enoughData ? 'Nothing to buy for this period.' : 'Every ingredient is at or above its reorder level.'}
              rows={d.purchases.map((p) => [p.ingredientId, p.name, p.expectedUse == null ? '—' : `${p.expectedUse} ${p.unit}`,
                `${p.usable} ${p.unit}`, <strong>{p.buy} {p.unit}</strong>, money(p.cost), p.supplier || '—'])} />
            {d.purchases.length > 0 && (
              <div className="row">
                <button className="secondary" onClick={() => downloadPurchases(d)}>Download CSV</button>
                <span className="muted">
                  Estimated total: {known.length ? money(total) : '—'}{known.length < d.purchases.length ? ' (some prices unknown)' : ''}
                </span>
              </div>
            )}
          </Card>

          <Card title="Expiry alerts">
            <Table head={['Ingredient', 'Quantity', 'Expires', 'Status', 'Value', 'Used in']} empty="No stock expires within 5 days."
              rows={d.alerts.map((a) => [a.batchId, a.name, `${a.quantity} ${a.unit}`, day(a.expiryDate),
                <Badge tone={LEVELS[a.level][0]}>{LEVELS[a.level][1]}</Badge>, money(a.value), a.dishes.join(', ') || '—'])} />
            <div className="row">
              <button className="secondary" disabled={expiry.busy} onClick={recordNow}>{expiry.busy ? 'Recording…' : 'Record expired stock'}</button>
              <span className="muted">Adds expired batches to the waste tracker and removes them from stock.</span>
            </div>
            {expiry.message && <p className={expiry.failed ? 'error' : 'muted'} role="status">{expiry.message}</p>}
          </Card>

          <Card title="Staff reports">
            <Table head={['When', 'From', 'Type', 'Item', 'Quantity', 'Est. cost', 'Note']} empty="Kitchen and waiters have not sent any reports."
              rows={d.reports.map((r) => [r._id, when(r.createdAt), `${r.createdBy?.name ?? 'Unknown'} (${label(r.role)})`, label(r.type), r.itemName,
                `${r.quantity} ${r.unit}`, r.estimatedCost == null ? '—' : <>{money(r.estimatedCost)} {r.costIsPartial && <Badge tone="warn">partial</Badge>}</>, r.note])} />
          </Card>

          <Card title="Donation and disposal log">
            <p className="notice">Served or expired food must not be donated.</p>
            <p className="muted">This log does not change stock. Remove stock in the Waste tracker.</p>
            <div className="wp-log"><Form submit="Add to log"
              fields={[
                { name: 'method', label: 'What happened', type: 'select', required: true, options: METHODS.map((m) => [m, label(m)]) },
                { name: 'itemName', label: 'Item', required: true },
                { name: 'quantity', label: 'Quantity', type: 'number', min: 0.001, required: true },
                { name: 'unit', label: 'Unit', type: 'select', required: true, default: 'kg', options: UNITS.map((u) => [u, u]) },
                { name: 'partnerName', label: 'Partner name (needed to donate)' },
                { name: 'note', label: 'Note' },
                { name: 'safetyChecked', label: 'Food safety checked: never served and not expired (needed to donate)', type: 'checkbox' },
              ]}
              onSubmit={async (values) => { await submit(values, wasteApi.addDisposal); await load.reload(); }} /></div>
            <Table head={['When', 'What happened', 'Item', 'Quantity', 'Partner', 'Safety check', 'Note', 'By']} empty="Nothing logged yet."
              rows={d.disposals.map((x) => [x._id, when(x.createdAt), label(x.method), x.itemName, `${x.quantity} ${x.unit}`,
                x.partnerName || '—', x.safetyChecked ? 'Done' : '—', x.note, x.createdBy?.name])} />
          </Card>
        </>
      );
    }}</Page>
  );
}
