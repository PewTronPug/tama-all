const CACHE = 'tama-all-shell-public-r38-pix-replay-wide';
const LAB_KIDS=['./my-lab/native/','./my-lab/native/index.html','./my-lab/native/preview.css?v=save-and-leave-v1','./my-lab/native/preview.mjs?v=lab-frame-15','./my-lab/native/preview-worker.mjs?v=preserve-live-save-v2','./my-lab/native/mylab-appdata-storage.mjs','./my-lab/native/native-key-prepare.mjs','./my-lab/native/key-scan-worker.mjs','./my-lab/native/key-search.wasm','./my-lab/native/mylab-profile.mjs','./my-lab/native/lab-audio.mjs?v=audio-reopen-v1','./my-lab/native/pocketpet_wasm.js','./my-lab/native/pocketpet_wasm_bg.wasm','./my-lab/native/logo.svg?v=sharp'];
const KIDS_PIX_OFFLINE = ["./tests/pix/", "./tests/pix/index.html", "./rtc-offline-settings.mjs?v=adult-rtc-switch-1", "./tests/pix/app.js?v=pix-rtc-replay-15b90e5d-adult-rtc-fullscreen-1", "./tests/pix/pix-worker-client.mjs?v=pix-rtc-replay-15b90e5d", "./tests/pix/pix-worker-engine.mjs?v=pix-rtc-replay-15b90e5d", "./tests/pix/pix-pacer.mjs", "./tests/pix/pix-absence.mjs?v=pix-combined-rtc-1", "./tests/pix/pix-clock-commit.mjs?v=pix-combined-rtc-1", "./tests/pix/pix-clock-stage.mjs?v=pix-combined-rtc-1", "./tests/pix/pix-save-writes.mjs", "./tests/pix/pix-frame-gate.mjs", "./tests/pix/pix-swipe.mjs", "./tests/pix/pix-touch-latch.mjs", "./tests/pix/meets-studio.mjs", "./tests/pix/meets-points.mjs", "./tests/pix/meets-content.mjs", "./tests/pix/pix-save-compat.mjs", "./tests/pix/meets-studio.css", "./tests/pix/pix-sprites.mjs", "./tests/pix/pix-virtual-camera.mjs", "./tests/pix/pix-photo-codec.mjs", "./tests/pix/jpeg-scan-lab.mjs", "./tests/pix/locate-album-photo.mjs", "./tests/pix/pix-rtc-wake.mjs", "./tests/pix/pix-audio.mjs", "./tests/pix/pix-phone-camera.mjs?v=pix-public-camera-1", "./tests/pix/care-alerts.mjs", "./tests/pix/push-client.mjs", "./tests/pix/style.css", "./tests/pix/workspace-ui.css", "./tests/pix/workspace-ui.css?v=pix-fullscreen-v30","./exclusive-fullscreen.css?v=pix-fullscreen-v30", "./tests/pix/manifest.webmanifest", "./tests/pix/icon.svg", "./tests/pix/pkg/pocketpet_wasm.js", "./tests/pix/pkg/pocketpet_wasm_bg.wasm", "./tests/pix/pkg/pix_fast_bg.wasm","./tests/pix/pkg/pix_fast_bg.wasm?build=pix-album-v52","./tests/pix/pkg/pocketpet_wasm.js?v=pix-coffee-v72","./tests/pix/pkg/pocketpet_wasm.js?v=pix-rtc-replay-15b90e5d","./tests/pix/pkg/pix_fast_direct_15b90e5d.wasm"];
const ASSETS = ['./device-connections.html', './smart-local/journal.mjs','./smart-local/rtc-store.mjs','./smart-local/player-rtc.mjs?v=smart-rtc-808247c6','./smart-local/smart-rtc-worker.mjs?v=smart-rtc-808247c6','./smart-local/web-engine-rtc.wasm?v=smart-rtc-808247c6','./normal-color/fouruplus-core.wasm','./color-normal-runtime.mjs?v=rtc-r32-model-split','./meets-clock-stage.mjs?v=meets-rtc-split-2005','./shared-checkpoint.mjs?v=meets-rtc-split-2005','./pearl-last-frame.mjs?v=crisp15','./star-core/front-hd.webp','./star-core/spin-hd.webp','./app.js?v=rtc-public-1217','./pearl.css?v=pearl-6-contours','./device-icons/fouru.svg?v=9','./device-icons/fouruplus.svg?v=9','./device-icons/friends.svg?v=9','./device-icons/id.svg?v=9','./device-icons/idl.svg?v=9','./device-icons/mylab.svg?v=9','./device-icons/on.svg?v=9','./device-icons/p1.svg?v=9','./device-icons/p2.svg?v=9','./device-icons/paradise.svg?v=9','./device-icons/pix.svg?v=9','./device-icons/pixparty.svg?v=9','./device-icons/pluscolor.svg?v=9','./device-icons/ps.svg?v=9','./device-icons/smart.svg?v=9','./device-icons/tamago.svg?v=9','./pearl.css?v=pearl-local-frame-15','./pearl-logo.css?v=star-core-hd14','./pearl-theme.js?v=3','./pearl.mjs?v=pearl-local-frame-15','./smart-local/browser-av.mjs','./smart-local/display-wait.mjs','./smart-local/engine-worker.mjs','./smart-local/lifecycle-observer.mjs','./smart-local/local-nor-store.mjs','./smart-local/nor-delta.mjs','./smart-local/nor-live.mjs','./smart-local/player.mjs?v=pearl-cold-start-11','./smart-local/smart-screen.css?v=1','./smart-local/touch-zones.mjs','./smart-local/web-engine.wasm',...KIDS_PIX_OFFLINE,...LAB_KIDS,'./kids/','./kids/index.html','./kids/style.css','./kids/shelf.mjs?v=9','./kids/parent-lock.mjs','./kids/route-guard.js','./kids/kid-store.mjs','./kids/player.mjs','./kids/player.css','./kids/manifest.webmanifest','./kids/icon-192.png','./kids/icon-512.png','./neon-controls.css?v=touch-1','./t7-normal-core.mjs','./t7-normal-stage.mjs','./t7-local/local-entry.mjs','./t7-local/t7-browser-core.mjs','./t7-local/t7-local.wasm','./color-normal-runtime.mjs','./color-normal-journal.mjs','./color-normal-replay.mjs','./normal-color/color-core.wasm','./offline-clock-replay.mjs', './offline-clock-journal.mjs', './paradise-resume-storage.mjs', './paradise-offline-replay.mjs', './rtc-offline-settings.mjs', './', './index.html', './app.js?v=rtc-public-1217', './paradise-scan-worker.mjs', './classic-clock-stage.mjs', './meets-clock-stage.mjs', './meets-tabs.mjs', './star-baby-bridge.mjs', './star-baby-verify-worker.mjs', './fouru-clock-core.mjs', './fouru-clock-stage.mjs', './shared-checkpoint.mjs', './close-checkpoint.mjs', './fouru-clock-local.wasm', './pix-worker-client.mjs', './pix-worker-engine.mjs', './pix-pacer.mjs', './pix-touch-latch.mjs', './meets-studio.mjs', './meets-points.mjs', './meets-content.mjs', './pix-save-compat.mjs', './meets-studio.css', './pix-sprites.mjs', './pix-virtual-camera.mjs', './pix-photo-codec.mjs', './jpeg-scan-lab.mjs', './locate-album-photo.mjs', './pix-rtc-wake.mjs', './pix-audio.mjs', './pix-phone-camera.mjs?v=pix-public-camera-1', './care-alerts.mjs', './push-client.mjs', './style.css?v=main-build-r7', './workspace-ui.css?v=rtc-controls-release-1', './manifest.webmanifest', './icon.svg', './pkg/pocketpet_wasm.js', './pkg/pocketpet_wasm_bg.wasm', './pkg/pix_fast_bg.wasm'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...new Set(ASSETS)])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && key.startsWith(CACHE.split('-r').slice(0,-1).join('-r')+'-r')).map(key => caches.delete(key)))), self.clients.claim()]));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin ||
      (new URL(event.request.url).pathname.startsWith(new URL('my-lab/', self.registration.scope).pathname)&&!new URL(event.request.url).pathname.startsWith(new URL('my-lab/native/', self.registration.scope).pathname))) return;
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
