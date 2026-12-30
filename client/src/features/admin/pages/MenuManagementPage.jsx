import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Card, Form, Modal, Page, Table, money } from '../components/ui.jsx';

const loader = async () => {
  const [items, categories, report] = await Promise.all([admin.menu(), admin.categories(), admin.reports(90)]);
  return { items, categories, sellers: report.bestSellers };
};

export default function MenuManagementPage() {
  const load = useLoad(loader);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const d = load.data;

  const act = (fn) => async () => {
    setError('');
    try { await fn(); await load.reload(); } catch (e) { setError(e.message); }
  };

  async function save(values) {
    const { dietaryLabels, offerPercent, ...rest } = values;
    await admin.saveMenuItem({ ...rest, offerPercent: Number(offerPercent) || 0, dietaryLabels: dietaryLabels.split(',').map((s) => s.trim()).filter(Boolean) }, editing._id);
    await load.reload();
    setEditing(null);
  }

  return (
    <Page title="Menu" subtitle="Changes here are what customers see." load={load}
      actions={<button onClick={() => setEditing({})}>Add dish</button>}>{() => {
      const fields = [
        { name: 'name', label: 'Name', required: true },
        { name: 'categoryId', label: 'Category', type: 'select', required: true, options: d.categories.map((c) => [c._id, c.name]) },
        { name: 'price', label: 'Price (₹)', type: 'number', min: 0, required: true },
        { name: 'offerPercent', label: 'Offer: % off (0 = none)', type: 'number', min: 0, default: 0 },
        { name: 'offerEndsOn', label: 'Offer last day (optional)', type: 'date' },
        { name: 'image', label: 'Image URL', type: 'url' },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'dietaryLabels', label: 'Verified dietary labels (comma separated)' },
        { name: 'isAvailable', label: 'Available to order', type: 'checkbox', default: true },
        { name: 'isActive', label: 'Shown on menu', type: 'checkbox', default: true },
      ];
      const shown = d.items.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));
      return (
        <>
          {error && <p className="error">{error}</p>}
          {!d.categories.length && <p className="notice">Create a category first, under Categories.</p>}
          <Card>
            <input placeholder="Search dishes" aria-label="Search dishes" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Table head={['', 'Dish', 'Category', 'Price', 'Sold (90 days)', 'Status', '']} empty="No dishes found."
              rows={shown.map((i) => [i._id,
                i.image ? <img className="thumb" src={i.image} alt="" /> : '',
                <><strong>{i.name}</strong><br /><span className="muted">{i.description}</span></>,
                i.categoryId?.name,
                <>{money(i.price)}{i.offerPercent > 0 && <><br /><Badge tone="warn">{i.offerPercent}% off{i.offerEndsOn ? ` till ${i.offerEndsOn}` : ''}</Badge></>}</>,
                d.sellers.find((s) => s._id === i._id)?.quantity ?? '—',
                !i.isActive ? <Badge tone="danger">Removed</Badge> : i.soldOut ? <Badge tone="danger">Sold out (no stock)</Badge> : i.isAvailable ? <Badge>Available</Badge> : <Badge tone="warn">Unavailable</Badge>,
                <div className="row">
                  <button className="small secondary" onClick={() => setEditing(i)}>Edit</button>
                  {i.isActive ? (
                    <>
                      <button className="small secondary" onClick={act(() => admin.saveMenuItem({ isAvailable: !i.isAvailable }, i._id))}>{i.isAvailable ? 'Mark unavailable' : 'Mark available'}</button>
                      <button className="small secondary" onClick={act(async () => { if (window.confirm(`Remove ${i.name} from the menu?`)) await admin.removeMenuItem(i._id); })}>Remove</button>
                    </>
                  ) : <button className="small secondary" onClick={act(() => admin.saveMenuItem({ isActive: true, isAvailable: true }, i._id))}>Restore</button>}
                </div>,
              ])} />
          </Card>
          {editing && (
            <Modal title={editing._id ? 'Edit dish' : 'Add dish'} onClose={() => setEditing(null)}>
              <Form fields={fields} onSubmit={save} onCancel={() => setEditing(null)}
                initial={editing._id ? { ...editing, categoryId: editing.categoryId?._id, dietaryLabels: editing.dietaryLabels.join(', ') } : {}} />
            </Modal>
          )}
        </>
      );
    }}</Page>
  );
}
