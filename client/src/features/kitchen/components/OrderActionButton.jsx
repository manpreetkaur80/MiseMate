import { useEffect, useState } from 'react';

const NEXT = { ACCEPTED: ['PREPARING', 'Start preparing'], PREPARING: ['READY', 'Mark ready'] };

export default function OrderActionButton({ order, busy, onSetStatus }) {
  // A status cannot be undone, so the button waits a moment after it appears.
  // This stops the second tap of a double tap from also marking the order ready.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    setArmed(false);
    const timer = setTimeout(() => setArmed(true), 700);
    return () => clearTimeout(timer);
  }, [order.status]);

  const next = NEXT[order.status];
  if (!next) return null;
  return (
    <button className={`k-action k-go-${next[0].toLowerCase()}`} disabled={busy || !armed} onClick={() => onSetStatus(order, next[0])}>
      {busy ? 'Saving…' : next[1]}
    </button>
  );
}
