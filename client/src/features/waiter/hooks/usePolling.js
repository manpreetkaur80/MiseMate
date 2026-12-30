import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '../../../services/socket.js';

// Refreshes on every live event, and every few seconds in case one is missed.
export function usePolling(load, interval = 4000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++latest.current;
    try {
      const result = await load();
      if (id === latest.current) { setData(result); setError(''); }
    } catch (e) {
      if (id === latest.current) setError(e.message);
    }
  }, [load]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, interval);
    socket.onAny(refresh);
    return () => { clearInterval(timer); socket.offAny(refresh); };
  }, [refresh, interval]);

  return { data, error, refresh };
}
