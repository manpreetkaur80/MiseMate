import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Gate from '../components/Gate.jsx';
import { useLive } from '../hooks/useLive.js';
import { customer } from '../services/customerService.js';
import { dateTime } from '../utils/booking.js';

export default function ReservationPage() {
  const { token } = useParams();
  const booking = useLive(() => customer.reservation(token), { every: 30000, key: token });
  const [error, setError] = useState('');

  async function cancel() {
    if (!window.confirm('Cancel this booking?')) return;
    setError('');
    try { await customer.cancelReservation(token); booking.reload(); } catch (e) { setError(e.message); }
  }

  return (
    <div className="c-wrap c-page c-narrow">
      <h1>Your booking</h1>
      <Gate source={booking}>{(b) => (
        <div className="c-panel">
          <p><strong>Table {b.tableNumber}</strong> for {b.partySize}, {dateTime(b.startAt)}</p>
          <p>Name: {b.customerName}. Status: <strong>{b.status.toLowerCase()}</strong></p>
          {b.status === 'BOOKED' && (
            <>
              <p>When you arrive, order from the menu and enter the same phone number at checkout. The table is held for {b.graceMin} minutes after your time.</p>
              <div className="c-inline"><Link to="/menu">See the menu</Link><button onClick={cancel}>Cancel booking</button></div>
            </>
          )}
          {error && <p className="c-error">{error}</p>}
        </div>
      )}</Gate>
    </div>
  );
}
