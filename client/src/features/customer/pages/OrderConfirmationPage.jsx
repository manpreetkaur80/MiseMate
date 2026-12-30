import { Link, useParams } from 'react-router-dom';
import OrderSummary from '../components/OrderSummary.jsx';
import Gate from '../components/Gate.jsx';
import { useLive } from '../hooks/useLive.js';
import { customer } from '../services/customerService.js';
import { money } from '../utils/format.js';

export default function OrderConfirmationPage() {
  const { id } = useParams();
  const order = useLive(() => customer.order(id), { key: id });
  return (
    <div className="c-wrap c-page c-narrow">
      <Gate source={order}>{(o) => (
        <div className="c-panel">
          <h1>Order received</h1>
          <p>Order <strong>{o.orderNumber}</strong> for table <strong>{o.tableNumber}</strong>. Keep this page or your tracking link.</p>
          <ul className="c-list">{o.items.map((i) => <li key={i.name}><span>{i.quantity} × {i.name}</span><span>{money(i.unitPrice * i.quantity)}</span></li>)}</ul>
          <OrderSummary {...o} />
          <Link className="c-btn" to={`/track-order/${id}`}>Track order</Link>
        </div>
      )}</Gate>
    </div>
  );
}
