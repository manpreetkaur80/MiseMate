import { useRef } from 'react';

// crypto.randomUUID is missing on plain http from another device, so do not rely on it.
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

/**
 * Sends values with a requestId. Retrying the same values reuses the id, so the server saves them once.
 * Edited values, or a new entry after a success, get a new id.
 */
export function useRequestKey() {
  const last = useRef({ body: '', id: '' });
  return async (values, send) => {
    const body = JSON.stringify(values);
    if (body !== last.current.body) last.current = { body, id: newId() };
    await send({ ...values, requestId: last.current.id });
    last.current = { body: '', id: '' };
  };
}
