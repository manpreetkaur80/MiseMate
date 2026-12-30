import { useEffect } from 'react';
import { downloadBill } from '../services/receipt.js';
import { rupees } from './format.js';

let audio;
/** Call from a click: browsers only allow sound after the user interacts. */
export function unlockSound() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound on this device */ }
}

function chime() {
  if (!audio) return;
  [660, 880, 1320].forEach((frequency, i) => {
    const start = audio.currentTime + i * 0.13;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.35);
  });
}

export default function PaymentSuccess({ bill, onClose }) {
  const online = Boolean(bill.verified);
  useEffect(() => { chime(); }, [bill.id]);
  return (
    <div className="pay-overlay" role="alertdialog" aria-modal="true" aria-label="Payment confirmation">
      <div className="pay-box">
        <svg viewBox="0 0 52 52" className="pay-tick" aria-hidden="true"><circle cx="26" cy="26" r="24" /><path d="M14 27l8 8 16-17" /></svg>
        <h2>{online ? 'Payment successful' : 'Payment recorded'}</h2>
        <p className="pay-amount">{rupees(bill.total)}</p>
        {bill.saved > 0 && <p><strong>You saved {rupees(bill.saved)}!</strong></p>}
        <p>Table {bill.tableNumber} · {bill.method}<br />{bill.orderNumber}</p>
        {online && <small>Razorpay test mode: no real money moved</small>}
        <div className="pay-actions">
          <button onClick={() => downloadBill(bill)}>Download bill</button>
          <button autoFocus onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
