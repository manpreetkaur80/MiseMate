import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import KitchenSidebar from './KitchenSidebar.jsx';
import KitchenHeader from './KitchenHeader.jsx';
import KitchenNotification from './KitchenNotification.jsx';
import OrderDetailsModal from './OrderDetailsModal.jsx';
import { useKitchenOrders } from '../hooks/useKitchenOrders.js';
import '../../admin/styles/admin.css'; // the staff sidebar layout, reused unchanged
import '../styles/kitchen.css';

function beep(audio) {
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.value = 880;
  volume.gain.value = 0.2;
  tone.connect(volume).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.35);
}

export default function KitchenLayout() {
  const kitchen = useKitchenOrders();
  const [openId, setOpenId] = useState(null);
  const [sound, setSound] = useState(false);
  const audio = useRef(null);
  const lastBeep = useRef(0);
  const { pathname } = useLocation();
  const { data, notices } = kitchen;

  // Browsers only allow sound after a click, so the chef turns it on.
  const toggleSound = () => {
    if (!sound) {
      audio.current ??= new AudioContext();
      audio.current.resume();
      beep(audio.current);
    }
    setSound(!sound);
  };
  useEffect(() => {
    const newest = notices.at(-1)?.id ?? 0;
    if (sound && newest > lastBeep.current) beep(audio.current);
    lastBeep.current = Math.max(lastBeep.current, newest);
  }, [notices, sound]);

  const all = data ? [...data.active, ...data.served] : [];
  const open = all.find((o) => o.id === openId); // follows the live data
  const cardProps = (order) => ({
    clockOffset: data.clockOffset,
    delayMinutes: data.summary.delayMinutes,
    busy: Boolean(kitchen.busy[order.id]),
    onSetStatus: kitchen.setStatus,
    onOpen: setOpenId,
  });

  return (
    <div className="shell kitchen">
      <KitchenSidebar waiting={data?.summary.incoming ?? 0} />
      <main className="content">
        <KitchenHeader title={pathname.endsWith('/orders') ? 'Order queue' : pathname.endsWith('/report') ? 'Report waste' : 'Kitchen dashboard'}
          live={kitchen.live} onRefresh={kitchen.refresh} sound={sound} onToggleSound={toggleSound} />
        <KitchenNotification notices={notices} onDismiss={kitchen.dismiss} />
        {kitchen.error && (
          <p className="error" role="alert">
            {kitchen.error}{data && ' Showing the last loaded orders.'}{' '}
            <button className="small secondary" onClick={kitchen.refresh}>Retry</button>
          </p>
        )}
        {kitchen.actionError && (
          <p className="error" role="alert">
            {kitchen.actionError}{' '}
            <button className="small secondary" onClick={kitchen.clearActionError}>Dismiss</button>
          </p>
        )}
        {data ? <Outlet context={{ data, cardProps }} /> : !kitchen.error && <p className="state">Loading…</p>}
      </main>
      {open && (
        <OrderDetailsModal key={open.id} order={open} clockOffset={data.clockOffset} busy={Boolean(kitchen.busy[open.id])}
          onSetStatus={kitchen.setStatus} onClose={() => setOpenId(null)} />
      )}
    </div>
  );
}
