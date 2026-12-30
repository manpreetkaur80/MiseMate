import { useCallback, useEffect, useState } from 'react';
import { waiterApi } from '../services/waiterApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { useAction } from '../hooks/useAction.js';
import Feedback from '../components/Feedback.jsx';
import { openCheckout } from '../services/razorpayCheckout.js';
import PaymentSuccess, { unlockSound } from '../components/PaymentSuccess.jsx';
import { downloadBill } from '../services/receipt.js';
import { rupees } from '../components/format.js';

function Unbilled({ order, onChange }) {
  const [discount, setDiscount] = useState('0');
  const { run, busy, error } = useAction(onChange);
  return (
    <article className="card">
      <h3>Table {order.tableNumber}</h3>
      <p className="muted">{order.orderNumber} · {rupees(order.subtotal)} before tax</p>
      <label>Discount % <input type="number" min="0" max="100" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy} onClick={() => run(() => waiterApi.createBill(order.id, Number(discount)))}>Generate bill</button>
    </article>
  );
}

function BillCard({ bill, onChange, onPaid, online }) {
  const { run, busy, error } = useAction(onChange);
  const pay = (method) => {
    unlockSound();
    if (window.confirm(`Record ${rupees(bill.total)} received by ${method}?`)) {
      run(async () => onPaid(await waiterApi.pay(bill.id, method)));
    }
  };
  const payOnline = () => {
    unlockSound();
    run(async () => {
      const order = await waiterApi.razorpayOrder(bill.id);
      if (order.bill) return onPaid({ ...order.bill, verified: true }); // paid earlier, saved now
      const result = await openCheckout(order, `Table ${bill.tableNumber} · ${bill.orderNumber}`);
      if (result) onPaid({ ...(await waiterApi.razorpayVerify(bill.id, result)), verified: true });
    });
  };
  return (
    <article className="card">
      <div className="row">
        <h3>Table {bill.tableNumber}</h3>
        <span className="badge">{bill.paymentStatus === 'PAID' ? `Paid · ${bill.method}` : 'Unpaid'}</span>
      </div>
      <p className="muted">{bill.orderNumber}</p>
      <table className="bill">
        <tbody>
          {bill.items.map((i, index) => (
            <tr key={index}><td>{i.quantity} × {i.name}</td><td>{rupees(i.quantity * i.unitPrice)}</td></tr>
          ))}
          <tr className="sum"><td>Subtotal</td><td>{rupees(bill.subtotal)}</td></tr>
          {bill.discount > 0 && <tr><td>Discount ({bill.discountPercent}%)</td><td>−{rupees(bill.discount)}</td></tr>}
          <tr><td>Tax ({bill.taxRatePercent}%)</td><td>{rupees(bill.tax)}</td></tr>
          <tr className="total"><td>Total</td><td>{rupees(bill.total)}</td></tr>
          {bill.saved > 0 && <tr><td>Guest saved (before tax)</td><td>{rupees(bill.saved)}</td></tr>}
        </tbody>
      </table>
      {error && <p className="error" role="alert">{error}</p>}
      {bill.paymentStatus === 'PAID' && (
        <div className="actions"><button onClick={() => downloadBill(bill)}>Download bill</button></div>
      )}
      {bill.paymentStatus === 'UNPAID' && (
        <div className="actions">
          {(online ? ['CASH'] : ['CASH', 'UPI', 'CARD']).map((m) => <button key={m} disabled={busy} onClick={() => pay(m)}>{m}</button>)}
          {online && <button className="primary" disabled={busy} onClick={payOnline}>{busy ? 'Please wait…' : 'Card / UPI (Razorpay)'}</button>}
        </div>
      )}
    </article>
  );
}

export default function BillingPage() {
  const load = useCallback(() => Promise.all([waiterApi.orders('active'), waiterApi.bills()]), []);
  const { data, error, refresh } = usePolling(load);
  const [tab, setTab] = useState('UNPAID');
  const [orders = [], bills = []] = data ?? [];
  const [paid, setPaid] = useState(null);
  const [online, setOnline] = useState(false);
  useEffect(() => { waiterApi.paymentConfig().then((c) => setOnline(c.enabled)).catch(() => {}); }, []);
  const unbilled = orders.filter((o) => o.status === 'SERVED' && !o.billId);
  const shown = bills.filter((b) => b.paymentStatus === tab);

  return (
    <>
      <h1>Billing</h1>
      <p className="muted">{online ? 'Card and UPI go through Razorpay test mode. No real money moves.' : 'Payments are recorded manually. No money is collected online.'}</p>
      <Feedback data={data} error={error} />
      <h2>Served, not billed</h2>
      {data && !unbilled.length && <p className="muted">Nothing to bill.</p>}
      <div className="grid">{unbilled.map((o) => <Unbilled key={o.id} order={o} onChange={refresh} />)}</div>
      <h2>Bills</h2>
      <div className="actions">
        {['UNPAID', 'PAID'].map((t) => (
          <button key={t} className={t === tab ? 'primary' : ''} onClick={() => setTab(t)}>{t === 'PAID' ? 'Paid' : 'Unpaid'}</button>
        ))}
      </div>
      {data && !shown.length && <p className="muted">No {tab.toLowerCase()} bills.</p>}
      <div className="grid">{shown.map((b) => <BillCard key={b.id} bill={b} onChange={refresh} onPaid={setPaid} online={online} />)}</div>
      {paid && <PaymentSuccess bill={paid} onClose={() => setPaid(null)} />}
    </>
  );
}
