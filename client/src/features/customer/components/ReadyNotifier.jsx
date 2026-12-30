import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { customer } from '../services/customerService.js';
import { orderTokens } from '../utils/history.js';
import { read, write } from '../utils/storage.js';
import { chime, unlockSound } from '../../../shared/utils/chime.js';

const SEEN = 'misemate.readyNotified';
const EVERY = 8000;

/** On every customer page: watches this browser's recent orders and says when one is ready. */
export default function ReadyNotifier() {
  const [ready, setReady] = useState([]);
  const [waiting, setWaiting] = useState(false);
  const [armed, setArmed] = useState(false);
  const finished = useRef(new Set());

  useEffect(() => {
    let stopped = false;
    let busy = false;
    // Keeps checking while the tab is in the background, so the alert can still arrive.
    async function check() {
      if (busy) return;
      busy = true;
      const tokens = orderTokens().slice(0, 5).filter((t) => !finished.current.has(t));
      const results = await Promise.allSettled(tokens.map((t) => customer.order(t)));
      busy = false;
      if (stopped) return;
      let open = false;
      results.forEach((result, i) => {
        if (result.status !== 'fulfilled') return;
        const order = result.value;
        const token = tokens[i];
        if (order.status === 'SERVED' || order.status === 'CANCELLED') {
          finished.current.add(token);
          setReady((list) => list.filter((o) => o.token !== token));
          return;
        }
        if (order.status !== 'READY') { open = true; return; }
        const seen = read(SEEN, []);
        if (seen.includes(token)) return;
        write(SEEN, [token, ...seen].slice(0, 30));
        setReady((list) => [...list.filter((o) => o.token !== token), { ...order, token }]);
        chime();
        navigator.vibrate?.([200, 100, 200]);
        try {
          if (window.Notification?.permission === 'granted') {
            new Notification('Your order is ready', { body: `${order.orderNumber}, table ${order.tableNumber}`, tag: token });
          }
        } catch { /* some phones allow only the on-page banner */ }
      });
      setWaiting(open);
    }
    check();
    const timer = setInterval(check, EVERY);
    return () => { stopped = true; clearInterval(timer); };
  }, []);

  async function arm() {
    unlockSound();
    setArmed(true);
    try { await window.Notification?.requestPermission(); } catch { /* banner and sound still work */ }
  }

  if (!ready.length && !(waiting && !armed)) return null;
  return (
    <div className="c-notify" role="status" aria-live="assertive">
      {ready.map((o) => (
        <p key={o.token}>
          <strong>🔔 Order {o.orderNumber} is ready!</strong> <Link to={`/track-order/${o.token}`}>View</Link>
          <button className="c-link" onClick={() => setReady((list) => list.filter((x) => x.token !== o.token))}>Dismiss</button>
        </p>
      ))}
      {waiting && !armed && <button onClick={arm}>Alert me when my food is ready</button>}
    </div>
  );
}
