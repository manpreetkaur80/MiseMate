import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Card, Form, Page, Table, label } from '../components/ui.jsx';

const RESTAURANT = [
  ['name', 'Restaurant name'], ['phone', 'Phone'], ['email', 'Email'], ['address', 'Address'], ['openingHours', 'Opening hours'],
  ['instagram', 'Instagram link (https://…)'], ['facebook', 'Facebook link'], ['youtube', 'YouTube link'], ['x', 'X (Twitter) link'],
  ['whatsapp', 'WhatsApp link (https://wa.me/91…)'], ['mapLink', 'Map link'], ['logo', 'Logo URL'], ['heroImage', 'Hero image URL'], ['description', 'Description'],
].map(([name, text]) => ({ name, label: text }));

const loader = async () => {
  const [restaurant, tables, staff] = await Promise.all([admin.restaurant(), admin.tables(), admin.staff()]);
  return { restaurant, tables, staff };
};

export default function SettingsPage() {
  const load = useLoad(loader);
  const [table, setTable] = useState(null);
  const [member, setMember] = useState(null);
  const d = load.data;
  return (
    <Page title="Settings" load={load}>{() => (
      <>
        <Card title="Restaurant">
          <Form fields={[...RESTAURANT, { name: 'taxPercent', label: 'Tax %', type: 'number', min: 0 }]}
            initial={{ ...d.restaurant, ...d.restaurant.contactDetails, ...d.restaurant.socialLinks }}
            key={d.restaurant.updatedAt}
            onSubmit={async (v) => { await admin.saveRestaurant(v); await load.reload(); }} />
        </Card>
        <Card title={table ? `Edit table ${table.tableNumber}` : 'Add table'}>
          <Form key={table?._id ?? 'new'} initial={table ?? {}} onCancel={table && (() => setTable(null))}
            fields={[
              { name: 'tableNumber', label: 'Table number', type: 'number', min: 1, required: true },
              { name: 'capacity', label: 'Seats', type: 'number', min: 1, required: true },
            ]}
            onSubmit={async (v) => { await admin.saveTable(v, table?._id); setTable(null); await load.reload(); }} />
          <Table head={['Table', 'Seats', 'Status', '']} rows={d.tables.map((t) => [t._id, t.tableNumber, t.capacity, label(t.status),
            <button className="small secondary" onClick={() => setTable(t)}>Edit</button>])} />
        </Card>
        <Card title={member ? `Edit ${member.name}` : 'Add staff account'}>
          <Form key={member?._id ?? 'new'} initial={member ? { ...member, password: '' } : {}} onCancel={member && (() => setMember(null))}
            fields={[
              { name: 'name', label: 'Name', required: true },
              { name: 'email', label: 'Email', type: 'email', required: true },
              { name: 'password', label: member ? 'New password (optional)' : 'Password (8+ characters)', type: 'password', required: !member },
              { name: 'role', label: 'Role', type: 'select', required: true, options: ['ADMIN', 'WAITER', 'KITCHEN'].map((r) => [r, label(r)]) },
              { name: 'isActive', label: 'Can sign in', type: 'checkbox', default: true },
            ]}
            onSubmit={async (v) => { await admin.saveStaff(v, member?._id); setMember(null); await load.reload(); }} />
          <Table head={['Name', 'Email', 'Role', 'Status', '']} rows={d.staff.map((u) => [u._id, u.name, u.email, label(u.role),
            u.isActive ? <Badge>Active</Badge> : <Badge tone="danger">Disabled</Badge>,
            <button className="small secondary" onClick={() => setMember(u)}>Edit</button>])} />
        </Card>
      </>
    )}</Page>
  );
}
