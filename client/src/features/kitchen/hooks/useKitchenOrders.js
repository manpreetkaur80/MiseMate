import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '../../../services/socket.js';
import { kitchenService } from '../services/kitchenService.js';

const OFFLINE_POLL = 5000; // socket down: poll quickly
const ONLINE_POLL = 30000; // socket up: a slow safety net in case an event is missed

/**
 * One copy of the kitchen queue for all kitchen pages. MongoDB is the source of truth:
 * a live event never edits the screen directly, it only triggers a fresh load.
 */
export function useKitchenOrders() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [live, setLive] = useState(socket.connected);
  const [busy, setBusy] = useState({});
  const [notices, setNotices] = useState([]);
  const latest = useRef(0);
  const running = useRef(new Set());
  const seen = useRef(null); // active tickets at the last load, to spot new and cancelled ones
  const noticeId = useRef(0);

  const notify = useCallback((text, tone) => {
    const id = ++noticeId.current;
    setNotices((list) => [...list.slice(-3), { id, text, tone }]);
  }, []);
  const dismiss = useCallback((id) => setNotices((list) => list.filter((n) => n.id !== id)), []);

  const refresh = useCallback(async () => {
    const id = ++latest.current;
    try {
      const [summary, active, served] = await Promise.all([
        kitchenService.dashboard(), kitchenService.orders(), kitchenService.orders('SERVED'),
      ]);
      if (id !== latest.current) return; // a newer load has started
      const now = new Map(active.map((o) => [o.id, o]));
      if (seen.current) {
        for (const o of active) {
          if (o.status === 'ACCEPTED' && !seen.current.has(o.id)) notify(`New order ${o.orderNumber} · Table ${o.tableNumber}`, 'new');
        }
        // An ACCEPTED ticket can only leave the queue by being cancelled.
        for (const o of seen.current.values()) {
          if (o.status === 'ACCEPTED' && !now.has(o.id)) notify(`Order ${o.orderNumber} · Table ${o.tableNumber} was cancelled. Do not prepare it.`, 'cancelled');
        }
      }
      seen.current = now;
      // Timers use the server's clock, so a tablet with a wrong time still shows correct waits.
      setData({ summary, active, served, clockOffset: new Date(summary.serverTime) - Date.now() });
      setError('');
    } catch (e) {
      if (id === latest.current) setError(e.message);
    }
  }, [notify]);

  useEffect(() => {
    refresh();
    const up = () => { setLive(true); refresh(); }; // also runs after a reconnect
    const down = () => setLive(false);
    socket.on('connect', up);
    socket.on('disconnect', down);
    socket.onAny(refresh);
    window.addEventListener('online', refresh);
    setLive(socket.connected); // it may have connected before we started listening
    return () => {
      socket.off('connect', up);
      socket.off('disconnect', down);
      socket.offAny(refresh);
      window.removeEventListener('online', refresh);
    };
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(refresh, live ? ONLINE_POLL : OFFLINE_POLL);
    return () => clearInterval(timer);
  }, [refresh, live]);

  const setStatus = useCallback(async (order, status) => {
    if (running.current.has(order.id)) return; // ignore double clicks
    running.current.add(order.id);
    setBusy((b) => ({ ...b, [order.id]: true }));
    setActionError('');
    try {
      await kitchenService.setStatus(order.id, status);
    } catch (e) {
      setActionError(`${order.orderNumber}: ${e.message}`);
    }
    await refresh();
    running.current.delete(order.id);
    setBusy((b) => ({ ...b, [order.id]: false }));
  }, [refresh]);

  return { data, error, actionError, clearActionError: () => setActionError(''), live, busy, notices, dismiss, refresh, setStatus };
}
