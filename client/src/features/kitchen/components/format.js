export const STATUS_TEXT = { ACCEPTED: 'New', PREPARING: 'Preparing', READY: 'Ready', SERVED: 'Served' };
export const sourceText = (source) => (source === 'WEBSITE' ? 'Website' : 'Staff');
export const clock = (date) => new Date(date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

/** 4:05, or 1h 12m once past an hour. */
export function duration(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export const isDelayed = (order, now, delayMinutes) =>
  (order.status === 'ACCEPTED' || order.status === 'PREPARING') && now - new Date(order.createdAt) >= delayMinutes * 60000;
