const CACHE = 'tama-all-shell-pix-public-r19-wide-replay';
const ASSETS = ['../../pearl-last-frame.mjs?v=crisp15','../../kids/','../../kids/index.html','../../kids/style.css','../../kids/shelf.mjs','../../kids/parent-lock.mjs','../../kids/route-guard.js','../../kids/kid-store.mjs','../../kids/player.mjs','../../kids/player.css','../../kids/manifest.webmanifest','../../kids/icon-192.png','../../kids/icon-512.png','../../neon-controls.css?v=touch-1','./', './index.html', '../../rtc-offline-settings.mjs?v=adult-rtc-switch-1','./app.js?v=pix-rtc-replay-15b90e5d-adult-rtc-fullscreen-1', './pix-worker-client.mjs?v=pix-rtc-replay-15b90e5d', './pix-worker-engine.mjs?v=pix-rtc-replay-15b90e5d', './pix-pacer.mjs', './pix-absence.mjs?v=pix-combined-rtc-1', './pix-clock-commit.mjs?v=pix-combined-rtc-1', './pix-clock-stage.mjs?v=pix-combined-rtc-1', './pix-save-writes.mjs', './pix-frame-gate.mjs', './pix-swipe.mjs', './pix-touch-latch.mjs', './meets-studio.mjs', './meets-points.mjs', './meets-content.mjs', './pix-save-compat.mjs', './meets-studio.css', './pix-sprites.mjs', './pix-virtual-camera.mjs', './pix-photo-codec.mjs', './jpeg-scan-lab.mjs', './locate-album-photo.mjs', './pix-rtc-wake.mjs', './pix-audio.mjs', './pix-phone-camera.mjs?v=pix-public-camera-1', './care-alerts.mjs', './push-client.mjs', './style.css', './workspace-ui.css', './workspace-ui.css?v=pix-fullscreen-v30','../../exclusive-fullscreen.css?v=pix-fullscreen-v30', './manifest.webmanifest', './icon.svg', './pkg/pocketpet_wasm.js', './pkg/pocketpet_wasm_bg.wasm', './pkg/pix_fast_bg.wasm','./pkg/pix_fast_bg.wasm?build=pix-album-v52','./pkg/pocketpet_wasm.js?v=pix-coffee-v72','./pkg/pocketpet_wasm.js?v=pix-rtc-replay-15b90e5d','./pkg/pix_fast_direct_15b90e5d.wasm'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && key.startsWith(CACHE.split('-r').slice(0,-1).join('-r')+'-r')).map(key => caches.delete(key)))), self.clients.claim()]));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin ||
      (new URL(event.request.url).pathname.startsWith('/api/') ||
       new URL(event.request.url).pathname.startsWith('/my-lab/'))) return;
  if (new URL(event.request.url).pathname.startsWith(new URL('meets-trial/', self.registration.scope).pathname)) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); }
    return response;
  }).catch(() => caches.match(event.request, { ignoreSearch: true }).then(cached => cached || (event.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch {}
  const allowed = ['hungry', 'bored', 'sick', 'dirty', 'sleepy', 'attention'];
  if (!payload.deviceId || !allowed.includes(payload.reason)) return;
  event.waitUntil(self.registration.showNotification(String(payload.name || 'Tama All'), {
    body: String(payload.need || 'Needs care'),
    tag: String(payload.tag || `care-${payload.deviceId}-${payload.reason}`),
    data: {deviceId: String(payload.deviceId)}, icon: './icon.svg',
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const deviceId = event.notification.data?.deviceId;
  const target = new URL('./', self.registration.scope);
  if (deviceId) target.searchParams.set('device', deviceId);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === target.origin);
    if (existing) { await existing.focus(); if (deviceId) existing.postMessage({ type: 'open-device', deviceId }); }
    else await self.clients.openWindow(target.href);
  })());
});
