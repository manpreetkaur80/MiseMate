import { useEffect, useState } from 'react';
import { socket } from '../../../services/socket.js';
import { chime, unlockSound } from '../../../shared/utils/chime.js';

/** Live pop-up for floor staff when the kitchen marks an order ready. */
export default function ReadyToast() {
  const [list, setList] = useState([]);
  useEffect(() => {
    const ready = (order) => {
      setList((l) => [...l.filter((o) => o.id !== order.id), order]);
      chime();
    };
    socket.on('order:ready', ready);
    window.addEventListener('pointerdown', unlockSound);
    return () => { socket.off('order:ready', ready); window.removeEventListener('pointerdown', unlockSound); };
  }, []);
  if (!list.length) return null;
  return (
    <div className="ready-toast" role="status" aria-live="assertive">
      {list.map((o) => (
        <p key={o.id}>
          🔔 Table {o.tableNumber}: order {o.orderNumber} is ready
          <button onClick={() => setList((l) => l.filter((x) => x.id !== o.id))}>OK</button>
        </p>
      ))}
    </div>
  );
}
