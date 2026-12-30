import { useCallback, useEffect, useRef, useState } from 'react';

/** Loads data, then refreshes every `every` ms and when the tab is opened again. Keeps old data if a refresh fails. */
export function useLive(loader, { every = 0, key = '' } = {}) {
  const [state, setState] = useState({ key, data: null, error: '' });
  const run = useRef(0);
  const latest = useRef(loader);
  latest.current = loader;

  const reload = useCallback(async () => {
    const id = ++run.current;
    try {
      const data = await latest.current();
      if (id === run.current) setState({ key, data, error: '' });
    } catch (e) {
      if (id === run.current) setState((s) => ({ key, data: s.key === key ? s.data : null, error: e.message }));
    }
  }, [key]);

  useEffect(() => {
    reload();
    const visible = () => { if (!document.hidden) reload(); };
    const timer = every ? setInterval(visible, every) : 0;
    document.addEventListener('visibilitychange', visible);
    return () => { run.current += 1; clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [reload, every]);

  const current = state.key === key;
  return { data: current ? state.data : null, error: current ? state.error : '', reload };
}
