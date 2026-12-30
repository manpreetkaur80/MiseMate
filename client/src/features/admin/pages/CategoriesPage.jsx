import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Card, Form, Page, Table } from '../components/ui.jsx';

const FIELDS = [
  { name: 'name', label: 'Name', required: true },
  { name: 'sortOrder', label: 'Sort order', type: 'number', default: 0 },
  { name: 'image', label: 'Image URL', type: 'url' },
  { name: 'description', label: 'Description' },
  { name: 'isActive', label: 'Active', type: 'checkbox', default: true },
];

export default function CategoriesPage() {
  const load = useLoad(admin.categories);
  const [editing, setEditing] = useState(null);
  return (
    <Page title="Categories" load={load}>{() => (
      <>
        <Card title={editing ? `Edit ${editing.name}` : 'New category'}>
          <Form key={editing?._id ?? 'new'} fields={FIELDS} initial={editing ?? {}} onCancel={editing && (() => setEditing(null))}
            onSubmit={async (v) => { await admin.saveCategory(v, editing?._id); setEditing(null); await load.reload(); }} />
        </Card>
        <Card>
          <Table head={['Order', 'Name', 'Description', 'Status', '']}
            rows={load.data.map((c) => [c._id, c.sortOrder, c.name, c.description,
              c.isActive ? <Badge>Active</Badge> : <Badge tone="warn">Hidden</Badge>,
              <button className="small secondary" onClick={() => setEditing(c)}>Edit</button>])} />
        </Card>
      </>
    )}</Page>
  );
}
