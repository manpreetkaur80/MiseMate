import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { customer } from '../services/customerService.js';
import { newId, read, write } from '../utils/storage.js';
import { dateTime } from '../utils/booking.js';

const localDate = (plusDays = 0) => new Date(Date.now() + plusDays * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export default function ReservePage() {
  const navigate = useNavigate();
  const [slot, setSlot] = useState({ date: localDate(), time: '', partySize: 2 });
  const [tables, setTables] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', tableId: '' });
  const [requestId, setRequestId] = useState(newId);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saved = read('misemate.bookings', []);

  const changeSlot = (patch) => { setSlot({ ...slot, ...patch }); setTables(null); setRequestId(newId()); };
  const changeForm = (patch) => { setForm({ ...form, ...patch }); setRequestId(newId()); };

  async function run(fn) {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  const search = (e) => {
    e.preventDefault();
    run(async () => { setTables(await customer.availability(slot)); setForm((f) => ({ ...f, tableId: '' })); });
  };
  const book = (e) => {
    e.preventDefault();
    run(async () => {
      const booking = await customer.reserve({ ...slot, requestId, tableId: form.tableId, customerName: form.name, customerPhone: form.phone });
      write('misemate.bookings', [{ token: booking.token, startAt: booking.startAt }, ...saved].slice(0, 5));
      navigate(`/reservation/${booking.token}`);
    });
  };

  return (
    <div className="c-wrap c-page c-narrow">
      <h1>Book a table</h1>
      <form className="c-panel" onSubmit={search}>
        <label>Date<input type="date" required min={localDate()} max={localDate(14)} value={slot.date} onChange={(e) => changeSlot({ date: e.target.value })} /></label>
        <label>Arrival time<input type="time" required value={slot.time} onChange={(e) => changeSlot({ time: e.target.value })} /></label>
        <label>Guests<input type="number" required min="1" max="30" value={slot.partySize} onChange={(e) => changeSlot({ partySize: e.target.value })} /></label>
        <button disabled={busy}>Find free tables</button>
      </form>
      {error && <p className="c-error" role="alert">{error}</p>}
      {tables && !tables.length && <p className="c-error">No table is free for that time and group size.</p>}
      {tables?.length > 0 && (
        <form className="c-panel" onSubmit={book}>
          <label>Table
            <select required value={form.tableId} onChange={(e) => changeForm({ tableId: e.target.value })}>
              <option value="">Choose a table</option>
              {tables.map((t) => <option key={t.id} value={t.id}>Table {t.tableNumber} ({t.capacity} seats)</option>)}
            </select>
          </label>
          <label>Full name<input required maxLength={60} autoComplete="name" value={form.name} onChange={(e) => changeForm({ name: e.target.value })} /></label>
          <label>Phone number<input required type="tel" maxLength={20} autoComplete="tel" value={form.phone} onChange={(e) => changeForm({ phone: e.target.value })} /></label>
          <button disabled={busy}>{busy ? 'Please wait…' : 'Book table'}</button>
        </form>
      )}
      {saved.length > 0 && (
        <div className="c-panel">
          <h2>Your bookings on this device</h2>
          <ul className="c-list">{saved.map((b) => <li key={b.token}><a href={`/reservation/${b.token}`}>{dateTime(b.startAt)}</a></li>)}</ul>
        </div>
      )}
    </div>
  );
}
