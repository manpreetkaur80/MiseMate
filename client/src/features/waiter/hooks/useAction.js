import { useRef, useState } from 'react';

// Runs one button action at a time (blocks double clicks) and keeps its error message.
export function useAction(after) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);

  const run = async (action) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (e) { setError(e.message); }
    finally { running.current = false; setBusy(false); await after?.(); }
  };
  return { run, busy, error };
}
