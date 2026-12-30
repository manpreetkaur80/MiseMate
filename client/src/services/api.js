export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    if (res.status === 401 && path !== '/auth/login') window.dispatchEvent(new Event('mm:logout'));
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json.data;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
};
