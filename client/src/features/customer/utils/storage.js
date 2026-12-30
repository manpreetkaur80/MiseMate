// Browser storage that never throws (private windows, full or corrupted storage).
export function read(key, fallback, store = 'localStorage') {
  try { return JSON.parse(window[store].getItem(key)) ?? fallback; } catch { return fallback; }
}
export function write(key, value, store = 'localStorage') {
  try { window[store].setItem(key, JSON.stringify(value)); } catch { /* keep working in memory */ }
}
/** Unlike crypto.randomUUID, this also works on a phone opening the site over plain http. */
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
