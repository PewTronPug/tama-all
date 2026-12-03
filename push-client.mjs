const TOKEN_KEY = 'tama-all-push-token';
let publicKeyPromise;
let token = null;
try { token = localStorage.getItem(TOKEN_KEY); } catch {}

function publicKeyBytes(value) {
  const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4));
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

async function api(path, body) {
  const response = await fetch(`./api/push/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), cache: 'no-store',
  });
  if (!response.ok) throw Error(`Push service ${response.status}`);
  return response.json();
}

export function preparePush() {
  if (!publicKeyPromise) publicKeyPromise = fetch('./api/push/config', {cache: 'no-store'})
    .then(response => response.ok ? response.json() : null).catch(() => null);
  return publicKeyPromise;
}

export async function enablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  const config = await preparePush();
  if (!config?.publicKey) return false;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription() ||
    await registration.pushManager.subscribe({userVisibleOnly: true,
      applicationServerKey: publicKeyBytes(config.publicKey)});
  const result = await api('subscribe', {subscription: subscription.toJSON()});
  token = result.token;
  try { localStorage.setItem(TOKEN_KEY, token); } catch {}
  return true;
}

export async function schedulePush(alert) {
  if (!token) return false;
  await api('alert', {token, deviceId: alert.deviceId,
    name: alert.deviceName, reason: alert.reason});
  return true;
}

export async function cancelPush(deviceId, reason) {
  if (!token) return;
  try { await api('clear', {token, deviceId, reason}); } catch {}
}

export async function sendTestPush() {
  if (!token) throw Error('Enable Care Alerts first');
  return api('test', {token});
}

export function hasPushSubscription() { return Boolean(token); }
