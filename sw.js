importScripts('./social/push-wake.js');
const EXACT_BOOT_DEPENDENCIES = ["./meets-studio.css?v=star-guide-v1", "./my-lab/native/lab-audio.mjs", "./pix-rtc-wake.mjs?v=pix-home-clock-v51", "./pix-sprites.mjs?v=pix-coffee-v72", "./pix-virtual-camera.mjs?v=pix-album-v52", "./pix-worker-client.mjs?v=pix-care-double-litter-v57", "./pix-worker-engine.mjs?v=pix-care-double-litter-v57", "./pkg/pix_fast_bg.wasm?build=pix-album-v52", "./pkg/pocketpet_wasm.js?build=pix-care-double-litter-v57", "./pkg/pocketpet_wasm.js?v=pix-care-double-litter-v57", "./pkg/pocketpet_wasm_bg.wasm?build=pix-home-clock-v51", "./tests/pix/device-icons/fouru.svg?v=2", "./tests/pix/device-icons/fouruplus.svg?v=2", "./tests/pix/device-icons/friends.svg?v=2", "./tests/pix/device-icons/id.svg?v=2", "./tests/pix/device-icons/idl.svg?v=2", "./tests/pix/device-icons/mylab.svg?v=sharp", "./tests/pix/device-icons/on.svg?v=2", "./tests/pix/device-icons/p1.svg?v=2", "./tests/pix/device-icons/p2.svg?v=2", "./tests/pix/device-icons/paradise.svg?v=2", "./tests/pix/device-icons/pix.svg?v=2", "./tests/pix/device-icons/pixparty.svg?v=2", "./tests/pix/device-icons/pluscolor.svg?v=2", "./tests/pix/device-icons/ps.svg?v=2", "./tests/pix/device-icons/smart.svg?v=2", "./tests/pix/device-icons/tamago.svg?v=2", "./tests/pix/pix-absence.mjs?v=pix-rtc-normal-1", "./tests/pix/pix-sprites.mjs?v=pix-coffee-v72", "./tests/pix/pkg/pocketpet_wasm.js?build=pix-coffee-v72", "./tests/pix/pkg/pocketpet_wasm.js?build=pix-fast-main-v62&visual=v72", "./tests/pix/pkg/pocketpet_wasm_bg.wasm?build=pix-home-clock-v51"];
const PIX_EXACT_ASSETS = ['./tests/pix/style.css?v=pix-swipe-v73', './tests/pix/meets-studio.css?v=fairy-inline-v1', './tests/pix/pix-rtc-wake.mjs?v=pix-home-clock-v51', './tests/pix/pix-virtual-camera.mjs?v=pix-album-v52-optical-read-1'];
const COMPANION_ASSETS = ["./social/wake-reconnect.mjs","./social/push-setup.html","./social/push-setup.mjs","./social/push-wake.js","./social/paradise-picker-context.mjs","./dev-harness/native-byte-length.mjs","./social/","./social/index.html","./social/social.css","./social/entry.mjs","./social/entry.mjs?v=drawer-1","./social/friends-drawer.mjs?v=1","./social/friends-drawer.css?v=1","./social/peer-page.mjs?v=drawer-1","./social/social.css?v=social-shell-1","./social/profile-page.mjs?v=social-shell-1","./social/peer-page.mjs?v=social-shell-1","./social/social-shell.mjs?v=1","./social/profile-page.mjs","./social/profile-qr.mjs","./social/profile-store.mjs","./social/profile-media.mjs","./social/play-observer.mjs","./social/peer-link.mjs","./social/peer-proof.mjs","./social/identity-key-store.mjs","./social/peer-page.mjs","./social/profile-review-window.mjs","./social/invite-notifications.mjs","./social/presence.mjs","./root-game-departure.mjs","./tests/pix/pix-navigation.mjs","./tests/pix/pix-save-writes.mjs?v=pix-owned-writes-3-import","./local-db-row-ops.mjs","./dev-harness/color-meal-slot-inspector.mjs","./dev-harness/pix-dma-wasm-runner.mjs","./dev-harness/pix-dma-generated-fixture.wasm","./dev-harness/paradise-uart-wasm-runner.mjs","./dev-harness/paradise-uart-generated-fixture.wasm","./dev-harness/fouruplus-pn512-wasm-runner.mjs","./dev-harness/fouruplus-pn512-generated-fixture.wasm","./dev-harness/plus-color-gpio-wasm-runner.mjs","./dev-harness/plus-color-gpio-generated-fixture.wasm","./dev-harness/smart-card-wasm-runner.mjs","./dev-harness/smart-card-generated-fixture.wasm","./dev-harness/pn512-wasm-runner.mjs","./dev-harness/pn512-generated-fixture.wasm","./companion/devices/color-download-container.mjs","./dev-harness/t7-figure-wasm-runner.mjs","./dev-harness/t7-figure-generated-fixture.wasm","./dev-harness/ir-wasm-runner.mjs","./dev-harness/ir-generated-fixture.wasm","./companion/devices/paradise-native-boundary.mjs","./dev-harness/paradise-uart-boundary.mjs","./companion/devices/smart-native-boundary.mjs","./dev-harness/smart-boundary.mjs","./companion/devices/fouru-native-boundary.mjs","./dev-harness/nfc-fixture-boundary.mjs","./companion/devices/ps-native-boundary.mjs","./dev-harness/ps-boundary.mjs","./dev-harness/pix-optical-boundary.mjs","./dev-harness/","./dev-harness/index.html","./dev-harness/stock.mjs","./dev-harness/ui.mjs","./dev-harness/synthetic.mjs","./companion/game-checkpoint-export.mjs", "./star-trail/studio/supported.mjs", "./companion/action-guide.mjs", "./companion/art-sources.mjs", "./assets/companion/ps/hardware/aikatsu-device.webp", "./assets/companion/friends/hardware/eu-device.webp", "./device-icons/paradise.svg", "./device-icons/idl.svg", "./device-icons/fouru.svg", "./device-icons/on.svg", "./device-icons/ps.svg", "./device-icons/id.svg", "./device-icons/fouruplus.svg", "./device-icons/pluscolor.svg", "./device-icons/p1.svg", "./device-icons/p2.svg", "./device-icons/tamago.svg", "./device-icons/friends.svg", "./device-icons/smart.svg", "./device-icons/pix.svg", "./device-icons/pixparty.svg", "./companion/lab-handoff.mjs", "./companion/asset-manifest.mjs", "./companion/asset-preview.mjs", "./companion/lab-study-panel.mjs", "./companion/ps-pack-panel.mjs", "./companion/devices/lab-study.mjs", "./companion/devices/ps-pack-preview.mjs", "./companion/finish-panel.mjs", "./companion/devices/deka-town.mjs", "./companion/devices/friends.mjs", "./companion/devices/classic-care.mjs", "./companion/smart-panel.mjs", "./companion/pix-panel.mjs", "./companion/devices/smart.mjs", "./companion/devices/pix-code-studio.mjs", "./companion/vendor/qrcode-generator.mjs", "./companion/fouru-panel.mjs", "./companion/devices/fouru-hub.mjs", "./companion/devices/meets-on.mjs", "./companion/batch-b.mjs", "./companion/devices/paradise.mjs", "./companion/devices/id.mjs", "./companion/devices/idl.mjs", "./companion/devices/id-atelier.mjs", "./companion/workspace.css", "./companion/workspace-tab.mjs", "./companion/player-hook.mjs", "./companion/registry.mjs", "./companion/types.mjs", "./companion/transfer.mjs", "./companion/local-store.mjs", "./companion/devices/ps.mjs", "./companion/catalog/archive.mjs", "./app.js?v=rtc-public-1217-companion-u66-picker-pause-pearl-v30-portal-1","./tests/pix/app.js?v=pix-rtc-replay-15b90e5d-adult-rtc-fullscreen-1-companion-u50-social-active-pearl-v30-portal-1"];
const CACHE = 'tama-all-offline-v2-root-126-pearl-portal-button-grid';
const LAB_KIDS=['./my-lab/native/','./my-lab/native/index.html','./my-lab/native/preview.css?v=fullscreen-fit-care-3','./my-lab/native/preview.mjs?v=lab-frame-17-social-observer-pearl-v30-portal-1','./my-lab/native/preview-worker.mjs?v=preserve-live-save-v3-appdata-identity','./my-lab/native/mylab-appdata-storage.mjs?v=appdata-native-identity-1','./my-lab/native/native-key-prepare.mjs','./my-lab/native/key-scan-worker.mjs','./my-lab/native/key-search.wasm','./my-lab/native/mylab-profile.mjs','./my-lab/native/lab-audio.mjs?v=audio-reopen-v1','./my-lab/native/pocketpet_wasm.js','./my-lab/native/pocketpet_wasm_bg.wasm','./my-lab/native/logo.svg?v=sharp'];
const KIDS_PIX_OFFLINE = ["./tests/pix/", "./tests/pix/index.html", "./rtc-offline-settings.mjs?v=adult-rtc-switch-1", "./tests/pix/app.js?v=pix-rtc-replay-15b90e5d-adult-rtc-fullscreen-1-optical-read-1", "./tests/pix/pix-worker-client.mjs?v=pix-rtc-replay-15b90e5d-optical-read-1", "./tests/pix/pix-worker-engine.mjs?v=pix-rtc-replay-15b90e5d-optical-read-1", "./tests/pix/pix-pacer.mjs", "./tests/pix/pix-absence.mjs?v=pix-combined-rtc-1", "./tests/pix/pix-clock-commit.mjs?v=pix-combined-rtc-2-owned", "./tests/pix/pix-clock-stage.mjs?v=pix-combined-rtc-2-owned", "./tests/pix/pix-save-writes.mjs", "./tests/pix/pix-frame-gate.mjs", "./tests/pix/pix-swipe.mjs", "./tests/pix/pix-touch-latch.mjs", "./tests/pix/meets-studio.mjs", "./tests/pix/meets-points.mjs", "./tests/pix/meets-content.mjs", "./tests/pix/pix-save-compat.mjs", "./tests/pix/meets-studio.css", "./tests/pix/pix-sprites.mjs", "./tests/pix/pix-virtual-camera.mjs", "./tests/pix/pix-photo-codec.mjs", "./tests/pix/jpeg-scan-lab.mjs", "./tests/pix/locate-album-photo.mjs", "./tests/pix/pix-rtc-wake.mjs", "./tests/pix/pix-audio.mjs", "./tests/pix/pix-phone-camera.mjs?v=pix-public-camera-1", "./tests/pix/care-alerts.mjs", "./tests/pix/push-client.mjs", "./tests/pix/style.css", "./tests/pix/workspace-ui.css", "./tests/pix/workspace-ui.css?v=pix-fullscreen-v30","./exclusive-fullscreen.css?v=pearl-v30-button-grid-1", "./tests/pix/manifest.webmanifest", "./tests/pix/icon.svg", "./tests/pix/pkg/pocketpet_wasm.js", "./tests/pix/pkg/pocketpet_wasm_bg.wasm", "./tests/pix/pkg/pix_fast_bg.wasm","./tests/pix/pkg/pix_fast_bg.wasm?build=pix-album-v52","./tests/pix/pkg/pocketpet_wasm.js?v=pix-coffee-v72","./tests/pix/pkg/pocketpet_wasm.js?v=pix-rtc-replay-15b90e5d","./tests/pix/pkg/pix_fast_direct_15b90e5d.wasm"];
const ASSETS = ["./fullscreen-viewport.mjs?v=1","./pearl-care-ui.mjs?v=20","./care-gems/hungry.svg?v=20","./care-gems/sleepy.svg?v=20","./care-gems/bored.svg?v=20","./care-gems/sick.svg?v=20","./care-gems/dirty.svg?v=20","./care-gems/attention.svg?v=20","./exclusive-fullscreen.css?v=pearl-v30-button-grid-1",...EXACT_BOOT_DEPENDENCIES,...PIX_EXACT_ASSETS,...COMPANION_ASSETS,'./device-connections.html', './smart-local/journal.mjs','./smart-local/rtc-store.mjs','./smart-local/player-rtc.mjs?v=smart-rtc-808247c6-companion-save-resume-1-card-read-1-native-generation-activity-boundary','./smart-local/smart-rtc-worker.mjs?v=smart-rtc-808247c6-card-read-1-native-generation','./smart-local/web-engine-rtc.wasm?v=smart-rtc-808247c6','./normal-color/fouruplus-core.wasm','./color-normal-runtime.mjs?v=rtc-r33-immutable-firmware','./meets-clock-stage.mjs?v=meets-rtc-split-2005','./shared-checkpoint.mjs?v=meets-rtc-split-2005-companion-rollback5-reviewed-import','./pearl-last-frame.mjs?v=crisp15','./star-core/front-hd.webp','./star-core/spin-hd.webp','./app.js?v=rtc-public-1217','./pearl.css?v=pearl-care-gems-20','./device-icons/fouru.svg?v=9','./device-icons/fouruplus.svg?v=9','./device-icons/friends.svg?v=9','./device-icons/id.svg?v=9','./device-icons/idl.svg?v=9','./device-icons/mylab.svg?v=9','./device-icons/on.svg?v=9','./device-icons/p1.svg?v=9','./device-icons/p2.svg?v=9','./device-icons/paradise.svg?v=9','./device-icons/pix.svg?v=9','./device-icons/pixparty.svg?v=9','./device-icons/pluscolor.svg?v=9','./device-icons/ps.svg?v=9','./device-icons/smart.svg?v=9','./device-icons/tamago.svg?v=9','./pearl.css?v=pearl-care-gems-20','./pearl-logo.css?v=star-core-hd14','./pearl-theme.js?v=3','./pearl.mjs?v=pearl-care-gems-20','./smart-local/browser-av.mjs','./smart-local/display-wait.mjs','./smart-local/engine-worker.mjs','./smart-local/engine-worker.mjs?v=native-generation1','./smart-local/lifecycle-observer.mjs','./smart-local/local-nor-store.mjs','./smart-local/nor-delta.mjs','./smart-local/nor-live.mjs','./smart-local/player.mjs?v=pearl-cold-start-11','./smart-local/smart-screen.css?v=1','./smart-local/touch-zones.mjs','./smart-local/web-engine.wasm',...KIDS_PIX_OFFLINE,...LAB_KIDS,'./kids/','./kids/index.html','./kids/style.css','./kids/shelf.mjs?v=9','./kids/parent-lock.mjs','./kids/route-guard.js','./kids/kid-store.mjs','./kids/player.mjs','./kids/player.css','./kids/manifest.webmanifest','./kids/icon-192.png','./kids/icon-512.png','./neon-controls.css?v=touch-1','./t7-normal-core.mjs','./t7-normal-stage.mjs','./t7-local/local-entry.mjs','./t7-local/t7-browser-core.mjs','./t7-local/t7-local.wasm','./color-normal-runtime.mjs','./color-normal-journal.mjs','./color-normal-replay.mjs','./normal-color/color-core.wasm','./offline-clock-replay.mjs', './offline-clock-journal.mjs', './paradise-resume-storage.mjs', './paradise-offline-replay.mjs', './rtc-offline-settings.mjs', './', './index.html', './app.js?v=rtc-public-1217', './paradise-scan-worker.mjs', './classic-clock-stage.mjs', './meets-clock-stage.mjs', './meets-tabs.mjs', './star-baby-bridge.mjs', './star-baby-verify-worker.mjs', './fouru-clock-core.mjs', './fouru-clock-stage.mjs', './shared-checkpoint.mjs', './close-checkpoint.mjs?v=retry-unconfirmed-1', './fouru-clock-local.wasm', './pix-worker-client.mjs', './pix-worker-engine.mjs', './pix-pacer.mjs', './pix-touch-latch.mjs', './meets-studio.mjs', './meets-points.mjs', './meets-content.mjs', './pix-save-compat.mjs', './meets-studio.css', './pix-sprites.mjs', './pix-virtual-camera.mjs', './pix-photo-codec.mjs', './jpeg-scan-lab.mjs', './locate-album-photo.mjs', './pix-rtc-wake.mjs', './pix-audio.mjs', './pix-phone-camera.mjs?v=pix-public-camera-1', './care-alerts.mjs', './push-client.mjs', './style.css?v=main-build-r7', './workspace-ui.css?v=rtc-controls-release-1', './manifest.webmanifest', './icon.svg', './pkg/pocketpet_wasm.js', './pkg/pocketpet_wasm_bg.wasm', './pkg/pix_fast_bg.wasm'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...new Set(ASSETS)].map(url => new Request(url,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  // Legacy workers clean their own prefixes. Never delete or mutate their caches.
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin ||
      (new URL(event.request.url).pathname.startsWith(new URL('my-lab/', self.registration.scope).pathname)&&!new URL(event.request.url).pathname.startsWith(new URL('my-lab/native/', self.registration.scope).pathname))) return;
  const requestURL = new URL(event.request.url);
  const freshShell = event.request.mode === 'navigate' || requestURL.pathname.endsWith('/index.html') ||
    requestURL.pathname.startsWith(new URL('./companion/', self.registration.scope).pathname) ||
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
  if(payload?.kind==='tama-social-wake'){event.waitUntil(handleSignedWake(payload));return;}
  const allowed = ['hungry', 'bored', 'sick', 'dirty', 'sleepy', 'attention'];
  if (!payload.deviceId || !allowed.includes(payload.reason)) return;
  event.waitUntil(self.registration.showNotification(String(payload.name || 'Tama All'), {
    body: String(payload.need || 'Needs care'),
    tag: String(payload.tag || `care-${payload.deviceId}-${payload.reason}`),
    data: {deviceId: String(payload.deviceId)}, icon: './icon.svg',
  }));
});
// Local social-window identity only. Never derive routing authority from a
// remote invite or a profile. Missing/closed source can only open an inbox.
const isSocialClient=c=>{try{const base=new URL('./social/',self.registration.scope),u=new URL(c.url);return c.type==='window'&&u.origin===base.origin&&[base.pathname,base.pathname+'index.html'].includes(u.pathname);}catch{return false;}};
const validSocialClientId=id=>typeof id==='string'&&id.length>=1&&id.length<=128&&/^[A-Za-z0-9_-]+$/.test(id);
const validInviteId=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
// A notification is not authority to focus a stale/finished invitation.
// Recheck the local durable inbox; missing/unreadable storage fails closed.
function pendingSocialInvite(id){
 if(!validInviteId(id)||typeof indexedDB==='undefined')return Promise.resolve(false);
 return new Promise(resolve=>{
  let request;
  try{request=indexedDB.open('tama-social-inbox-v1');}catch{return resolve(false);}
  request.onupgradeneeded=()=>{try{request.transaction.abort();}catch{}resolve(false);};
  request.onerror=()=>resolve(false);
  request.onblocked=()=>resolve(false);
  request.onsuccess=()=>{
   const db=request.result;
   try{const tx=db.transaction('invites','readwrite'),store=tx.objectStore('invites'),r=store.get(id);let pending=false;
    r.onsuccess=()=>{const row=r.result,now=Date.now();if(row?.id!==id||row.status!=='pending')return;pending=validInviteId(row.room)&&validInviteId(row.friendId)&&Number.isFinite(row.receivedAt)&&Number.isFinite(row.expires)&&now>=row.receivedAt&&row.expires>now;if(!pending)store.put({...row,status:'timed-out'},id);};
    tx.oncomplete=()=>{db.close();resolve(pending);};
    tx.onabort=()=>{db.close();resolve(false);};
   }catch{db.close();resolve(false);}
  };
 });
}
// Check both durable current opt-in and current friend policy before
// routing any OS invite click, including when the old page is gone.
function readSocialRow(dbName,store,key){
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 return new Promise(resolve=>{let request;try{request=indexedDB.open(dbName);}catch{return resolve(null);}
  request.onupgradeneeded=()=>{try{request.transaction.abort();}catch{}resolve(null);};
  request.onerror=request.onblocked=()=>resolve(null);
  request.onsuccess=()=>{const db=request.result;try{const tx=db.transaction(store,'readonly'),r=tx.objectStore(store).get(key);let row=null;r.onsuccess=()=>{row=r.result??null;};tx.oncomplete=()=>{db.close();resolve(row);};tx.onabort=()=>{db.close();resolve(null);};}catch{db.close();resolve(null);}};
 });
}
async function authorizedSocialNotification(id,intent){
 if(!validInviteId(id)||!validInviteId(intent)||!await pendingSocialInvite(id))return false;
 const [row,consent,state]=await Promise.all([
  readSocialRow('tama-social-inbox-v1','invites',id),
  readSocialRow('tama-social-inbox-v1','invites','__tama-social-notification-consent-v1'),
  readSocialRow('tama-social-v1','state','adult')]);
 const now=Date.now(),friend=row&&state?.friends?.[row.friendId],blocked=row&&state?.blocked?.[row.friendId],binding=row?.routing;
 const fingerprint=v=>v===null||typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
 if(!row||row.id!==id||row.status!=='pending'||!validInviteId(row.room)||!validInviteId(row.friendId)||!Number.isFinite(row.receivedAt)||!Number.isFinite(row.expires)||now<row.receivedAt||row.expires<=now||
    consent?.kind!=='tama-invite-consent-v1'||consent.enabled!==true||consent.intent!==intent||
    !validInviteId(state?.profile?.id)||state.profile.id===row.friendId||blocked||friend?.id!==row.friendId||!binding||Object.keys(binding).sort().join(',')!=='friendFingerprint,ownerFingerprint,ownerId,policyRevision'||binding.ownerId!==state.profile.id||!Number.isSafeInteger(binding.policyRevision)||binding.policyRevision<1||binding.policyRevision!==state.revision||!fingerprint(binding.friendFingerprint)||!fingerprint(binding.ownerFingerprint)||(binding.friendFingerprint===null)!==(binding.ownerFingerprint===null)||(friend.proof?.fingerprint??null)!==binding.friendFingerprint)return false;
 if(binding.ownerFingerprint!==null){const ownKey=await readSocialRow('tama-social-identity-keys-v1','keys',binding.ownerId);if(ownKey?.proof?.fingerprint!==binding.ownerFingerprint)return false;}
 return row.action==='playdate'&&friend.playdates===true||row.action==='gift-request'&&friend.gifts===true;
}
// Closed-app wake is signed by the reviewed friend. It creates only a
// cached request to reconnect; no live acceptance or game state mutation.
// The actual external Web Push subscription/sender remains separately gated.
async function wakePolicy(v){
 const [state,consent,ownKey]=await Promise.all([
  readSocialRow('tama-social-v1','state','adult'),
  readSocialRow('tama-social-inbox-v1','invites','__tama-social-notification-consent-v1'),
  readSocialRow('tama-social-identity-keys-v1','keys',v.to)]);
 const friend=state?.friends?.[v.from];
 if(state?.profile?.id!==v.to||!Number.isSafeInteger(state.revision)||state.revision<1||state.blocked?.[v.from]||friend?.id!==v.from||friend.playdates!==true||!friend.proof||
   consent?.kind!=='tama-invite-consent-v1'||consent.enabled!==true||!validInviteId(consent.intent)||!ownKey?.proof?.fingerprint)return null;
 return {revision:state.revision,friendProof:friend.proof,ownerFingerprint:ownKey.proof.fingerprint,intent:consent.intent};
}
async function putWakeRow(v,policy){
 // No DB creation on an unconfigured worker; user must opt in first.
 return new Promise(resolve=>{let req;try{req=indexedDB.open('tama-social-inbox-v1');}catch{return resolve(false);}
  req.onupgradeneeded=()=>{try{req.transaction.abort();}catch{}resolve(false);};req.onerror=req.onblocked=()=>resolve(false);
  req.onsuccess=()=>{const db=req.result;try{const tx=db.transaction('invites','readwrite'),s=tx.objectStore('invites');
   const existing=s.get(v.id),consent=s.get('__tama-social-notification-consent-v1');let count=0,committed=false;
   const check=()=>{if(++count!==2)return;const now=Date.now(),c=consent.result;
    if(existing.result||v.issuedAt>now||v.expires<=now||c?.kind!=='tama-invite-consent-v1'||c.enabled!==true||c.intent!==policy.intent){tx.abort();return;}
    const row={id:v.id,room:v.room,friendId:v.from,edition:v.edition,action:'playdate',itemId:null,status:'pending',receivedAt:now,expires:v.expires,wakeOnly:true,
      routing:{ownerId:v.to,policyRevision:policy.revision,friendFingerprint:policy.friendProof.fingerprint,ownerFingerprint:policy.ownerFingerprint}};
    const put=s.add(row,v.id);put.onsuccess=()=>{if(Date.now()>=v.expires){tx.abort();return;}committed=true;};
   };
   existing.onsuccess=check;consent.onsuccess=check;tx.oncomplete=()=>{db.close();resolve(committed);};tx.onabort=()=>{db.close();resolve(false);};
  }catch{db.close();resolve(false);}};
 });
}
function cancelStoredWake(id){
 if(!validInviteId(id))return Promise.resolve();
 return new Promise(resolve=>{let req;try{req=indexedDB.open('tama-social-inbox-v1');}catch{return resolve();}
  req.onupgradeneeded=()=>{try{req.transaction.abort();}catch{}resolve();};req.onerror=req.onblocked=()=>resolve();
  req.onsuccess=()=>{const db=req.result;try{const tx=db.transaction('invites','readwrite'),s=tx.objectStore('invites'),r=s.get(id);
   r.onsuccess=()=>{if(r.result?.id===id&&r.result.wakeOnly===true&&r.result.status==='pending')s.put({...r.result,status:'canceled'},id);};
   tx.oncomplete=tx.onabort=()=>{db.close();resolve();};
  }catch{db.close();resolve();}};
 });
}
async function handleSignedWake(raw){
 try{
  const wake=self.TamaSocialWake.shape(raw,Date.now()),policy=await wakePolicy(wake);if(!policy)return false;
  await self.TamaSocialWake.verify(wake,policy.friendProof);const latest=await wakePolicy(wake);
  if(!latest||latest.revision!==policy.revision||latest.intent!==policy.intent||latest.friendProof.fingerprint!==policy.friendProof.fingerprint||latest.ownerFingerprint!==policy.ownerFingerprint||Date.now()>=wake.expires)return false;
  if(!await putWakeRow(wake,policy))return false;
  if(!await authorizedSocialNotification(wake.id,policy.intent)){await cancelStoredWake(wake.id);return false;}
  const tag='tama-invite:'+wake.id;await self.registration.showNotification('Tama All playdate request',{body:'Open Tama All to reconnect and review the request.',tag,data:{v:2,kind:'tama-invite',id:wake.id,intent:policy.intent}});
  if(!await authorizedSocialNotification(wake.id,policy.intent)){await cancelStoredWake(wake.id);for(const n of await self.registration.getNotifications({tag}))if(n.tag===tag)n.close();return false;}
  return true;
 }catch{return false;}
}
self.addEventListener('message',event=>{
 if(event.data?.kind!=='tama-invite-client'||event.data.v!==1||!event.ports?.[0]||!isSocialClient(event.source)||!validSocialClientId(event.source.id))return;
 event.ports[0].postMessage({kind:'tama-invite-client',clientId:event.source.id});
});
self.addEventListener('notificationclick', event => {
  const invite=event.notification.data;
  if(invite?.kind==='tama-invite'){
    event.notification.close();
    if(invite.v!==2||!validInviteId(invite.id)||!validInviteId(invite.intent))return;
    const base=new URL('./social/',self.registration.scope),target=new URL(base);target.searchParams.set('invite',invite.id);
    event.waitUntil((async()=>{
      if(!await authorizedSocialNotification(invite.id,invite.intent))return;
      // Client discovery can fail if the browser is closing or unavailable.
      // In that case leave the durable pending inbox untouched, not rerouted.
      let windows;try{windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});}catch{return;}
      if(!await authorizedSocialNotification(invite.id,invite.intent))return;const existing=validSocialClientId(invite.ownerClientId)?windows.find(c=>c.id===invite.ownerClientId&&isSocialClient(c)):null;
      if(existing){try{const focused=await existing.focus();if(focused?.id===existing.id&&isSocialClient(focused)){if(await authorizedSocialNotification(invite.id,invite.intent))focused.postMessage({v:1,kind:'tama-invite',id:invite.id});return;}}catch{/* Source closed or focus refused. */}}
      if(!await authorizedSocialNotification(invite.id,invite.intent))return;
      // Browser activation or window-opening permission can be unavailable.
      // A failed open is not an acceptance, timeout or a successful focus;
      // keep the authorized request available in the local inbox for later.
      try{await self.clients.openWindow(target.href);}catch{/* No usable activation/window. */}
    })().catch(()=>{/* Routing unavailable; never mutate the invite as fallback. */}));return;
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
