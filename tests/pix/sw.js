const EXACT_BOOT_DEPENDENCIES = ["../../kids/shelf.mjs?v=9", "../../pearl-logo.css?v=star-core-hd14", "./device-icons/fouru.svg?v=2", "./device-icons/fouruplus.svg?v=2", "./device-icons/friends.svg?v=2", "./device-icons/id.svg?v=2", "./device-icons/idl.svg?v=2", "./device-icons/mylab.svg?v=sharp", "./device-icons/on.svg?v=2", "./device-icons/p1.svg?v=2", "./device-icons/p2.svg?v=2", "./device-icons/paradise.svg?v=2", "./device-icons/pix.svg?v=2", "./device-icons/pixparty.svg?v=2", "./device-icons/pluscolor.svg?v=2", "./device-icons/ps.svg?v=2", "./device-icons/smart.svg?v=2", "./device-icons/tamago.svg?v=2", "./pix-absence.mjs?v=pix-rtc-normal-1", "./pix-sprites.mjs?v=pix-coffee-v72", "./pkg/pocketpet_wasm.js?build=pix-coffee-v72", "./pkg/pocketpet_wasm.js?build=pix-fast-main-v62&visual=v72", "./pkg/pocketpet_wasm_bg.wasm?build=pix-home-clock-v51"];
const PIX_EXACT_ASSETS = ['../../pearl.css?v=pearl-care-gems-20','../../pearl-theme.js?v=3','./style.css?v=pix-swipe-v73', './meets-studio.css?v=fairy-inline-v1', './pix-rtc-wake.mjs?v=pix-home-clock-v51', './pix-virtual-camera.mjs?v=pix-album-v52-optical-read-1'];
const COMPANION_ASSETS = ["../../social/","../../social/index.html","../../social/social.css","../../social/entry.mjs","../../social/entry.mjs?v=drawer-1","../../social/friends-drawer.mjs?v=1","../../social/friends-drawer.css?v=1","../../social/peer-page.mjs?v=drawer-1","../../social/social.css?v=social-shell-1","../../social/profile-page.mjs?v=social-shell-1","../../social/peer-page.mjs?v=social-shell-1","../../social/social-shell.mjs?v=1","../../social/profile-page.mjs","../../social/profile-qr.mjs","../../social/profile-store.mjs","../../social/profile-media.mjs","../../social/play-observer.mjs","../../social/peer-link.mjs","../../social/peer-proof.mjs","../../social/identity-key-store.mjs","../../social/peer-page.mjs","../../social/invite-notifications.mjs","../../social/presence.mjs","../../local-db-row-ops.mjs","../../companion/devices/color-download-container.mjs","../../companion/devices/paradise-native-boundary.mjs","../../dev-harness/paradise-uart-boundary.mjs","../../companion/devices/smart-native-boundary.mjs","../../dev-harness/smart-boundary.mjs","../../companion/devices/fouru-native-boundary.mjs","../../dev-harness/nfc-fixture-boundary.mjs","../../companion/devices/ps-native-boundary.mjs","../../dev-harness/ps-boundary.mjs","../../dev-harness/pix-optical-boundary.mjs","../../companion/game-checkpoint-export.mjs", "../../companion/action-guide.mjs", "../../companion/art-sources.mjs", "../../assets/companion/ps/hardware/aikatsu-device.webp", "../../assets/companion/friends/hardware/eu-device.webp", "../../device-icons/paradise.svg", "../../device-icons/idl.svg", "../../device-icons/fouru.svg", "../../device-icons/on.svg", "../../device-icons/ps.svg", "../../device-icons/id.svg", "../../device-icons/fouruplus.svg", "../../device-icons/pluscolor.svg", "../../device-icons/p1.svg", "../../device-icons/p2.svg", "../../device-icons/tamago.svg", "../../device-icons/friends.svg", "../../device-icons/smart.svg", "../../device-icons/pix.svg", "../../device-icons/pixparty.svg", "../../companion/asset-manifest.mjs", "../../companion/asset-preview.mjs", "../../companion/lab-study-panel.mjs", "../../companion/ps-pack-panel.mjs", "../../companion/devices/lab-study.mjs", "../../companion/devices/ps-pack-preview.mjs", "../../companion/finish-panel.mjs", "../../companion/devices/deka-town.mjs", "../../companion/devices/friends.mjs", "../../companion/devices/classic-care.mjs", "../../companion/smart-panel.mjs", "../../companion/pix-panel.mjs", "../../companion/devices/smart.mjs", "../../companion/devices/pix-code-studio.mjs", "../../companion/vendor/qrcode-generator.mjs", "../../companion/fouru-panel.mjs", "../../companion/devices/fouru-hub.mjs", "../../companion/devices/meets-on.mjs", "../../companion/batch-b.mjs", "../../companion/devices/paradise.mjs", "../../companion/devices/id.mjs", "../../companion/devices/idl.mjs", "../../companion/devices/id-atelier.mjs", "../../companion/workspace.css", "../../companion/workspace-tab.mjs", "../../companion/player-hook.mjs", "../../companion/registry.mjs", "../../companion/types.mjs", "../../companion/transfer.mjs", "../../companion/local-store.mjs", "../../companion/devices/ps.mjs", "../../companion/catalog/archive.mjs", "./app.js?v=pix-rtc-replay-15b90e5d-adult-rtc-fullscreen-1-companion-u50-social-active-pearl-v30-portal-1"];
const CACHE = 'tama-all-offline-v2-pix-66-social-invite-epoch-pearl-v30-button-grid';
const ASSETS = ["../../fullscreen-viewport.mjs?v=1","../../pearl-care-ui.mjs?v=20","../../care-gems/hungry.svg?v=20","../../care-gems/sleepy.svg?v=20","../../care-gems/bored.svg?v=20","../../care-gems/sick.svg?v=20","../../care-gems/dirty.svg?v=20","../../care-gems/attention.svg?v=20",...EXACT_BOOT_DEPENDENCIES,...PIX_EXACT_ASSETS,...COMPANION_ASSETS,'../../pearl-last-frame.mjs?v=crisp15','../../kids/','../../kids/index.html','../../kids/style.css','../../kids/shelf.mjs','../../kids/parent-lock.mjs','../../kids/route-guard.js','../../kids/kid-store.mjs','../../kids/player.mjs','../../kids/player.css','../../kids/manifest.webmanifest','../../kids/icon-192.png','../../kids/icon-512.png','../../neon-controls.css?v=touch-1','./', './index.html', '../../rtc-offline-settings.mjs?v=adult-rtc-switch-1','./app.js?v=pix-rtc-replay-15b90e5d-adult-rtc-fullscreen-1-optical-read-1', './pix-worker-client.mjs?v=pix-rtc-replay-15b90e5d-optical-read-1', './pix-worker-engine.mjs?v=pix-rtc-replay-15b90e5d-optical-read-1', './pix-pacer.mjs', './pix-absence.mjs?v=pix-combined-rtc-1', './pix-clock-commit.mjs?v=pix-combined-rtc-2-owned', './pix-clock-stage.mjs?v=pix-combined-rtc-2-owned', './pix-save-writes.mjs','./pix-save-writes.mjs?v=pix-owned-writes-3-import','./pix-navigation.mjs', './pix-frame-gate.mjs', './pix-swipe.mjs', './pix-touch-latch.mjs', './meets-studio.mjs', './meets-points.mjs', './meets-content.mjs', './pix-save-compat.mjs', './meets-studio.css', './pix-sprites.mjs', './pix-virtual-camera.mjs', './pix-photo-codec.mjs', './jpeg-scan-lab.mjs', './locate-album-photo.mjs', './pix-rtc-wake.mjs', './pix-audio.mjs', './pix-phone-camera.mjs?v=pix-public-camera-1', './care-alerts.mjs', './push-client.mjs', './style.css', './workspace-ui.css', './workspace-ui.css?v=pix-fullscreen-v30','../../exclusive-fullscreen.css?v=pearl-v30-button-grid-1', './manifest.webmanifest', './icon.svg', './pkg/pocketpet_wasm.js', './pkg/pocketpet_wasm_bg.wasm', './pkg/pix_fast_bg.wasm','./pkg/pix_fast_bg.wasm?build=pix-album-v52','./pkg/pocketpet_wasm.js?v=pix-coffee-v72','./pkg/pocketpet_wasm.js?v=pix-rtc-replay-15b90e5d','./pkg/pix_fast_direct_15b90e5d.wasm'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...new Set(ASSETS)].map(url => new Request(url,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  // Legacy workers clean their own prefixes. Never delete or mutate their caches.
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin ||
      (new URL(event.request.url).pathname.startsWith('/api/') ||
       new URL(event.request.url).pathname.startsWith('/my-lab/'))) return;
  if (new URL(event.request.url).pathname.startsWith(new URL('meets-trial/', self.registration.scope).pathname)) return;
  const requestURL = new URL(event.request.url);
  const freshShell = event.request.mode === 'navigate' || requestURL.pathname.endsWith('/index.html') ||
    requestURL.pathname.startsWith(new URL('../../companion/', self.registration.scope).pathname) ||
    (requestURL.searchParams.get('v') || '').includes('-companion-');
  event.respondWith(fetch(event.request, freshShell ? {cache:'no-store'} : undefined).then(response => {
    if (!freshShell && response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE + '-runtime').then(cache => cache.put(event.request, copy)).catch(() => {}));
    }
    return response;
  }).catch(() => caches.open(CACHE).then(async cache => {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const isNavigation = event.request.mode === 'navigate';
    if (isNavigation) {
      const clean = new URL(event.request.url);
      clean.search = ''; clean.hash = '';
      const exact = await cache.match(clean.href);
      if (exact) return exact;
      if (clean.pathname === new URL('./', self.registration.scope).pathname)
        return (await cache.match('./index.html')) || Response.error();
    }
    return (await (await caches.open(CACHE + '-runtime')).match(event.request)) || Response.error();
  })));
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
  const invite=event.notification.data;
  if(invite?.kind==='tama-invite'){
    event.notification.close();
    if(invite.v!==1||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/).test(invite.id??''))return;
    const base=new URL('../../social/',self.registration.scope),target=new URL(base);target.searchParams.set('invite',invite.id);
    event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
      const existing=windows.find(c=>{const u=new URL(c.url);return u.origin===base.origin&&[base.pathname,base.pathname+'index.html'].includes(u.pathname);});
      if(existing){await existing.focus();existing.postMessage({v:1,kind:'tama-invite',id:invite.id});}else await self.clients.openWindow(target.href);
    })());return;
  }

  event.notification.close();
  const deviceId = event.notification.data?.deviceId;
  if(typeof deviceId!=='string'||deviceId.length>256||!/^[a-z0-9]+:/i.test(deviceId))return;
  const target = new URL('./', self.registration.scope);
  // Focus only a player that handles care routing, not Social/Playroom/other same-origin tabs.
  target.searchParams.set('device', deviceId);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => {const u=new URL(client.url);return u.origin===target.origin&&[target.pathname,target.pathname+'index.html'].includes(u.pathname);});
    if (existing) { try{const focused=await existing.focus();(focused||existing).postMessage({ type: 'open-device', deviceId });return;}catch{} }
    await self.clients.openWindow(target.href);
  })().catch(()=>{}));
});

self.addEventListener('message',event=>{if(event.data==='offline-verify-version') event.ports[0]?.postMessage(CACHE);});

self.addEventListener('message', event => {
  if (event.data !== 'offline-cache-inspect') return;
  event.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    const keys=await c.keys();
    const index=new URL('./index.html',self.registration.scope).href;
    const match=await c.match(index);
    event.ports[0].postMessage({name:CACHE,index,match:!!match,count:keys.length,entries:keys.filter(k=>k.url.endsWith('index.html')).map(k=>k.url)});
  })());
});
