import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '../../../services/socket.js';

const EVENTS = ['connect', 'order:created', 'order:statusUpdated', 'table:statusUpdated', 'inventory:updated', 'waste:recorded'];

/** Loads data, and reloads on live events and reconnects. */
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: '' });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const run = ++latest.current;
    try {
      const data = await loader();
      if (run === latest.current) setState({ data, error: '' });
    } catch (e) {
      if (run === latest.current) setState((s) => ({ ...s, error: e.message }));
    }
  }, deps);

  useEffect(() => {
    setState({ data: null, error: '' });
    reload();
    EVENTS.forEach((e) => socket.on(e, reload));
    return () => EVENTS.forEach((e) => socket.off(e, reload));
  }, [reload]);

  return { ...state, reload };
}
