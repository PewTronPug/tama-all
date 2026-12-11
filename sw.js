const CACHE = 'tama-all-shell-public-r21';
const ASSETS = ['./neon-controls.css?v=touch-1','./t7-normal-core.mjs','./t7-normal-stage.mjs','./t7-local/local-entry.mjs','./t7-local/t7-browser-core.mjs','./t7-local/t7-local.wasm','./color-normal-runtime.mjs','./color-normal-journal.mjs','./color-normal-replay.mjs','./normal-color/color-core.wasm','./offline-clock-replay.mjs', './offline-clock-journal.mjs', './paradise-resume-storage.mjs', './paradise-offline-replay.mjs', './rtc-offline-settings.mjs', './', './index.html', './app.js?v=rtc-full-stage-5', './paradise-scan-worker.mjs', './classic-clock-stage.mjs', './meets-clock-stage.mjs', './meets-tabs.mjs', './star-baby-bridge.mjs', './star-baby-verify-worker.mjs', './fouru-clock-core.mjs', './fouru-clock-stage.mjs', './shared-checkpoint.mjs', './close-checkpoint.mjs', './fouru-clock-local.wasm', './pix-worker-client.mjs', './pix-worker-engine.mjs', './pix-pacer.mjs', './pix-touch-latch.mjs', './meets-studio.mjs', './meets-points.mjs', './meets-content.mjs', './pix-save-compat.mjs', './meets-studio.css', './pix-sprites.mjs', './pix-virtual-camera.mjs', './pix-photo-codec.mjs', './jpeg-scan-lab.mjs', './locate-album-photo.mjs', './pix-rtc-wake.mjs', './pix-audio.mjs', './pix-phone-camera.mjs?v=pix-public-camera-1', './care-alerts.mjs', './push-client.mjs', './style.css?v=main-build-r7', './workspace-ui.css?v=rtc-controls-release-1', './manifest.webmanifest', './icon.svg', './pkg/pocketpet_wasm.js', './pkg/pocketpet_wasm_bg.wasm', './pkg/pix_fast_bg.wasm'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && key.startsWith(CACHE.split('-r').slice(0,-1).join('-r')+'-r')).map(key => caches.delete(key)))), self.clients.claim()]));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin ||
      new URL(event.request.url).pathname.startsWith(new URL('my-lab/', self.registration.scope).pathname)) return;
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
