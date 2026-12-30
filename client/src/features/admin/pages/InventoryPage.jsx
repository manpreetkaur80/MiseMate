import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Card, Form, Modal, Page, Table, day, label, money, useRequestId, when } from '../components/ui.jsx';

const UNITS = ['g', 'kg', 'ml', 'L', 'pieces'].map((u) => [u, u]);
const loader = async () => {
  const [stock, history] = await Promise.all([admin.inventory(), admin.transactions()]);
  return { stock, history };
};

export default function InventoryPage() {
  const load = useLoad(loader);
  const [modal, setModal] = useState(null); // { kind, ingredient }
  const [requestId, renewRequestId] = useRequestId();
  const d = load.data;
  const done = async () => { renewRequestId(); setModal(null); await load.reload(); };

  const ingredientFields = [
    { name: 'name', label: 'Name', required: true },
    { name: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true },
    { name: 'reorderLevel', label: 'Reorder level', type: 'number', min: 0, default: 0 },
    { name: 'category', label: 'Category' },
  ];

  return (
    <Page title="Inventory" subtitle="Stock is tracked by batch. The earliest expiry is used first." load={load}
      actions={<button onClick={() => setModal({ kind: 'ingredient' })}>Add ingredient</button>}>{() => {
      const ing = modal?.ingredient;
      return (
        <>
          <Card title="Current stock">
            <Table head={['Ingredient', 'Usable', 'Reorder at', 'Status', '']} empty="Add your first ingredient."
              rows={d.stock.map((i) => [i._id, i.name, `${i.usable} ${i.unit}`, `${i.reorderLevel} ${i.unit}`,
                <div className="row">
                  {i.isLow ? <Badge tone="danger">Low stock</Badge> : <Badge>OK</Badge>}
                  {i.expired > 0 && <Badge tone="warn">{i.expired} {i.unit} expired</Badge>}
                </div>,
                <div className="row">
                  <button className="small" onClick={() => setModal({ kind: 'batch', ingredient: i })}>Restock</button>
                  <button className="small secondary" onClick={() => setModal({ kind: 'adjust', ingredient: i })}>Adjust</button>
                  <button className="small secondary" onClick={() => setModal({ kind: 'batches', ingredient: i })}>Batches</button>
                  <button className="small secondary" onClick={() => setModal({ kind: 'ingredient', ingredient: i })}>Edit</button>
                </div>,
              ])} />
          </Card>
          <Card title="Stock movement history (latest 200)">
            <Table head={['When', 'Ingredient', 'Type', 'Change', 'Unit cost', 'Note', 'By']} empty="No stock movements yet."
              rows={d.history.map((t) => [t._id, when(t.createdAt), t.ingredientId?.name, label(t.type),
                `${t.quantity > 0 ? '+' : ''}${t.quantity} ${t.unit}`, money(t.unitCost), t.note, t.createdBy?.name ?? 'System'])} />
          </Card>

          {modal?.kind === 'ingredient' && (
            <Modal title={ing ? `Edit ${ing.name}` : 'Add ingredient'} onClose={() => setModal(null)}>
              <Form fields={ingredientFields} initial={ing ?? {}} onSubmit={async (v) => { await admin.saveIngredient(v, ing?._id); await done(); }} />
            </Modal>
          )}
          {modal?.kind === 'batch' && (
            <Modal title={`Restock ${ing.name}`} onClose={() => setModal(null)}>
              <Form submit="Record purchase" onSubmit={async (v) => { await admin.addBatch({ ...v, ingredientId: ing._id, requestId }); await done(); }}
                fields={[
                  { name: 'quantity', label: `Quantity (${ing.unit})`, type: 'number', min: 0.001, required: true },
                  { name: 'purchaseCostPerUnit', label: `Cost per ${ing.unit} (₹)`, type: 'number', min: 0, required: true },
                  { name: 'expiryDate', label: 'Expiry date', type: 'date' },
                  { name: 'supplier', label: 'Supplier' },
                ]} />
            </Modal>
          )}
          {modal?.kind === 'adjust' && (
            <Modal title={`Adjust ${ing.name}`} onClose={() => setModal(null)}>
              <p className="muted">Use a negative number to remove stock. For spoiled or expired food, use the Waste tracker instead.</p>
              <Form submit="Record adjustment" onSubmit={async (v) => { await admin.adjust({ ...v, ingredientId: ing._id, requestId }); await done(); }}
                fields={[
                  { name: 'quantity', label: `Change (${ing.unit})`, type: 'number', required: true },
                  { name: 'batchId', label: 'Batch (optional)', type: 'select', options: ing.batches.map((b) => [b._id, `${b.quantityRemaining} ${ing.unit}, expires ${day(b.expiryDate)}`]) },
                  { name: 'note', label: 'Reason', required: true },
                ]} />
            </Modal>
          )}
          {modal?.kind === 'batches' && (
            <Modal title={`${ing.name} batches`} onClose={() => setModal(null)}>
              <Table head={['Received', 'Expires', 'Remaining', 'Cost / unit', 'Supplier']} empty="No stock in any batch."
                rows={ing.batches.map((b) => [b._id, day(b.receivedAt),
                  <>{day(b.expiryDate)} {b.isExpired && <Badge tone="danger">Expired</Badge>}</>,
                  `${b.quantityRemaining} ${ing.unit}`, money(b.purchaseCostPerUnit), b.supplier])} />
            </Modal>
          )}
        </>
      );
    }}</Page>
  );
}
