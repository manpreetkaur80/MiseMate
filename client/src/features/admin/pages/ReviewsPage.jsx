import { useState } from 'react';
import { admin } from '../services/adminService.js';
import { useLoad } from '../hooks/useLoad.js';
import { Badge, Card, Page, Table, when } from '../components/ui.jsx';

export default function ReviewsPage() {
  const load = useLoad(admin.reviews);
  const [error, setError] = useState('');
  const toggle = async (r) => {
    setError('');
    try { await admin.saveReview({ isVisible: !r.isVisible }, r._id); await load.reload(); } catch (e) { setError(e.message); }
  };
  return (
    <Page title="Reviews" subtitle="Hidden reviews do not appear on the website." load={load}>{() => (
      <Card>
        {error && <p className="error">{error}</p>}
        <Table head={['When', 'Order', 'Guest', 'Rating', 'Comment', 'Status', '']} empty="No reviews yet."
          rows={load.data.map((r) => [r._id, when(r.createdAt), r.orderId?.orderNumber, r.customerName, `${r.rating}/5`, r.comment,
            r.isVisible ? <Badge>Shown</Badge> : <Badge tone="warn">Hidden</Badge>,
            <button className="small secondary" onClick={() => toggle(r)}>{r.isVisible ? 'Hide' : 'Show'}</button>])} />
      </Card>
    )}</Page>
  );
}
