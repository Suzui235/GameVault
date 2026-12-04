const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const accessStorageKey = 'gamevault-access-key';

export function readAccessKey() {
  return sessionStorage.getItem(accessStorageKey);
}

export function saveAccessKey(value) {
  if (value) sessionStorage.setItem(accessStorageKey, value);
  else sessionStorage.removeItem(accessStorageKey);
}

export async function api(path, { method = 'GET', body, signal, onActivityWarning } = {}) {
  const headers = new Headers();
  const accessKey = readAccessKey();
  if (body) headers.set('Content-Type', 'application/json');
  if (accessKey) headers.set('Authorization', `Bearer ${accessKey}`);
  const response = await fetch(new URL(`/api/${path}`, apiUrl), {
    method,
    signal: signal ?? AbortSignal.timeout(30_000),
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.ok && response.headers.get('X-GameVault-Activity-Warning') === 'unconfirmed') onActivityWarning?.();
  if (response.status === 204) return;

  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'No se pudo completar la operación.');
    error.status = response.status;
    throw error;
  }
  return data;
}
