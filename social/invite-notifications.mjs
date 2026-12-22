import {EDITIONS,GIFT_ITEMS} from './peer-link.mjs';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const PREF='tama-social:invite-notify:v1', INTENT=PREF+':intent', DB='tama-social-inbox-v1', CONSENT='__tama-social-notification-consent-v1';
export function notificationCapability(){
 const installed=Boolean(matchMedia('(display-mode: standalone)').matches||navigator.standalone===true);
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 return {installed,ios,available:isSecureContext&&'Notification' in window,permission:window.Notification?.permission??'unavailable',pushAvailable:'PushManager' in window&&'serviceWorker' in navigator};
}
export function notificationText(){
 const c=notificationCapability();
 if(c.ios&&!c.installed)return 'On iPhone or iPad, install Tama All to Home Screen (iOS/iPadOS 16.4+) for web notifications. Browser-tab lock-screen delivery is not available.';
 if(!c.available)return 'System notifications are unavailable; incoming invites appear here.';
 return 'System notifications: '+c.permission+(c.permission==='granted'&&!enabled()?' (invite notifications off)':'')+'. Open-session invites only; closed-app push delivery is not configured.';
}
export function enabled(){try{return localStorage.getItem(PREF)==='yes';}catch{return false;}}
const fallbackAlerts=new Map();
function closeFallback(id,expected=null){
 const record=fallbackAlerts.get(id);if(!record||expected&&record.notification!==expected)return;
 fallbackAlerts.delete(id);clearTimeout(record.timer);try{record.notification.close();}catch{}
}
function closeFallbacks(){for(const id of fallbackAlerts.keys())closeFallback(id);}
async function closeWorkerTag(id){
 try{const reg=await navigator.serviceWorker?.getRegistration('../');if(typeof reg?.getNotifications!=='function')return;
  const tag='tama-invite:'+id;for(const n of await reg.getNotifications({tag}))if(n.tag===tag)n.close();
 }catch{}
}
async function closeWorkerOptOut(intent){
 try{const reg=await navigator.serviceWorker?.getRegistration('../');if(typeof reg?.getNotifications!=='function')return;
  for(const n of await reg.getNotifications()){
   if(localStorage.getItem(INTENT)!==intent||enabled())return;
   if(typeof n.tag==='string'&&n.tag.startsWith('tama-invite:')&&UUID.test(n.tag.slice('tama-invite:'.length)))n.close();
  }
 }catch{}
}
export function disableNotifications(){
 let intent=null;try{intent=crypto.randomUUID();localStorage.setItem(INTENT,intent);}catch{}try{localStorage.removeItem(PREF);}catch{}
 closeFallbacks();if(intent)void closeWorkerOptOut(intent);
 return intent?persistRouteConsent(intent,false).catch(()=>false):Promise.resolve(false);
}
if(typeof window!=='undefined'){
 window.addEventListener('storage',e=>{if(e.key===PREF||e.key===INTENT||e.key===null)try{for(const [id,r] of fallbackAlerts)if(!enabled()||localStorage.getItem(INTENT)!==r.intent)closeFallback(id);}catch{closeFallbacks();}});
 window.addEventListener('pagehide',closeFallbacks);
}
export async function enableNotificationsFromGesture(owns=()=>true){
 const c=notificationCapability();if(!c.available||c.ios&&!c.installed)throw Error(notificationText());
 // Record the user's latest intent across tabs before a permission prompt.
 const intent=crypto.randomUUID();localStorage.setItem(INTENT,intent);localStorage.removeItem(PREF);closeFallbacks();
 // Invoke synchronously from the click path, before any await.
 const perm=Notification.permission==='granted'?Notification.permission:await Notification.requestPermission();
 if(owns()&&localStorage.getItem(INTENT)===intent){if(perm==='granted'){const ok=await persistRouteConsent(intent,true,owns);if(owns()&&localStorage.getItem(INTENT)===intent){if(!ok)throw Error('System permission granted, but durable invite consent could not be saved. Invite notifications remain off.');localStorage.setItem(PREF,'yes');}}else await disableNotifications();}
 return perm;
}
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('invites');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function tx(mode,fn){
 const db=await open();try{return await new Promise((resolve,reject)=>{const t=db.transaction('invites',mode),s=t.objectStore('invites');let result;fn(s,r=>result=r);t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error??Error('Inbox write aborted'));});}finally{db.close();}
}
// Worker clicks require a durable exact opt-in intent; localStorage is
// not visible to a cold service worker. Commit only the current tab intent.
async function persistRouteConsent(intent,allowed,owns=()=>true){
 if(!UUID.test(intent)||typeof allowed!=='boolean')return false;
 const same=()=>{try{return owns()&&localStorage.getItem(INTENT)===intent;}catch{return false;}};
 if(!same())return false;
 try{return await tx('readwrite',(s,set)=>{if(!same()){s.transaction.abort();return;}const r=s.put({kind:'tama-invite-consent-v1',intent,enabled:allowed},CONSENT);r.onsuccess=()=>{if(!same()){s.transaction.abort();return;}set(true);};});}catch{return false;}
}
async function routeConsentCurrent(intent){
 if(!UUID.test(intent??''))return false;
 try{return await tx('readonly',(s,set)=>{const r=s.get(CONSENT);r.onsuccess=()=>set(r.result?.kind==='tama-invite-consent-v1'&&r.result.intent===intent&&r.result.enabled===true);});}catch{return false;}
}
export function inviteDeadlineOpen(invite,wall=Date.now(),mono=performance.now()){
 return Number.isFinite(invite?.wallDeadline)&&Number.isFinite(invite?.monoDeadline)&&invite.wallDeadline>wall&&invite.monoDeadline>mono;
}
export async function putIncoming(invite,owns=()=>true,routing=null){
 // The reviewed peer callback owns its original absolute deadlines. Snapshot
 // both clocks before the first await; an inbox write may never restart them.
 const v=invite&&{...invite},wall=Date.now(),mono=performance.now(),bound=routing===null?null:{...routing};
 const fingerprint=x=>x===null||typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
 if(bound&&(Object.keys(bound).sort().join(',')!=='friendFingerprint,ownerFingerprint,ownerId,policyRevision'||!UUID.test(bound.ownerId)||!Number.isSafeInteger(bound.policyRevision)||bound.policyRevision<1||!fingerprint(bound.friendFingerprint)||!fingerprint(bound.ownerFingerprint)||(bound.friendFingerprint===null)!==(bound.ownerFingerprint===null)))throw Error('Invalid reviewed notification identity binding.');
 if(!UUID.test(v?.request??'')||!UUID.test(v.room??'')||!UUID.test(v.friendId??'')||(v.action==='profile-request'?v.edition!==null:!EDITIONS.includes(v.edition))||!((v.action===undefined||v.action==='playdate')&&(v.itemId===undefined||v.itemId===null)||v.action==='profile-request'&&v.itemId===null||v.action==='gift-request'&&typeof v.itemId==='string'&&Object.hasOwn(GIFT_ITEMS,v.itemId))||!owns()||!inviteDeadlineOpen(v,wall,mono))throw Error('Invalid or stale incoming invite.');
 const initialExpiry=Math.min(v.wallDeadline,wall+Math.min(60000,v.monoDeadline-mono));
 const row={id:v.request,room:v.room,friendId:v.friendId,edition:v.edition,action:v.action??'playdate',itemId:v.itemId??null,status:'pending',receivedAt:wall,expires:initialExpiry,...(bound?{routing:bound}:{})};
 return tx('readwrite',(s,set)=>{const r=s.get(row.id);r.onsuccess=()=>{
  const at=Date.now(),native=performance.now();
  if(r.result||!owns()||at<wall||!inviteDeadlineOpen(v,at,native)){s.transaction.abort();return;}
  row.expires=Math.min(initialExpiry,v.wallDeadline,at+Math.min(60000,v.monoDeadline-native));if(row.expires<=at){s.transaction.abort();return;}
  const add=s.add(row,row.id);
  // add() queues a request, not a durable row. A peer cancel/expiry can
  // arrive before success; abort while the inbox transaction is still live.
  add.onsuccess=()=>{try{const commitWall=Date.now(),commitMono=performance.now();
   if(!owns()||commitWall<at||commitMono<native||row.expires<=commitWall||!inviteDeadlineOpen(v,commitWall,commitMono)||row.expires>commitWall+(v.monoDeadline-commitMono)+5){s.transaction.abort();return;}
   set(row);
  }catch{s.transaction.abort();}};
 };});
}
export async function getIncoming(id){
 if(!UUID.test(id??''))return null;
 const result=await tx('readwrite',(s,set)=>{const r=s.get(id);r.onsuccess=()=>{
  const v=r.result,now=Date.now();
  if(v?.status!=='pending'||v.id!==id){set({row:null,terminal:false});return;}
  if(Number.isFinite(v.receivedAt)&&Number.isFinite(v.expires)&&now>=v.receivedAt&&v.expires>now){set({row:v,terminal:false});return;}
  // Observed expiry or clock rewind is terminal. A later wall-clock rewind
  // must not resurrect this same persisted invite on another tab/worker.
  s.put({...v,status:'timed-out'},id);set({row:null,terminal:true});
 };});
 if(result?.terminal){closeFallback(id);void closeWorkerTag(id);}
 return result?.row??null;
}
export async function finishIncoming(id,status,expected=null){
 if(!UUID.test(id??'')||!['accepted','declined','countered','canceled','timed-out','unconfirmed','disconnected'].includes(status))return Promise.resolve(null);
 const expectedRoom=expected?.room,expectedFriend=expected?.friendId;
 if(expected!==null&&(!UUID.test(expectedRoom??'')||!UUID.test(expectedFriend??'')))return null;
 const result=await tx('readwrite',(s,set)=>{const r=s.get(id);r.onsuccess=()=>{if(r.result?.status==='pending'&&(expected===null||r.result.room===expectedRoom&&r.result.friendId===expectedFriend)){const row={...r.result,status};s.put(row,id);set(row);}};});
 if(result){closeFallback(id);await closeWorkerTag(id);}
 return result;
}
// Ask the exact controlling worker for the local source client; peer payloads
// never provide this ID. A missing/old controller falls back to the inbox.
async function sourceClientId(reg){
 const sw=navigator.serviceWorker?.controller;if(!sw||!reg?.scope)return null;
 const scope=new URL(reg.scope),base=new URL('./social/',scope),here=new URL(location.href);
 if(here.origin!==scope.origin||![base.pathname,base.pathname+'index.html'].includes(here.pathname)||sw.scriptURL!==new URL('sw.js',scope).href)return null;
 return new Promise(resolve=>{const ch=new MessageChannel();let done=false;
  const finish=(v=null)=>{if(done)return;done=true;clearTimeout(timer);ch.port1.close();resolve(v);};
  const timer=setTimeout(()=>finish(),400);
  ch.port1.onmessage=e=>{const v=e.data?.clientId;finish(e.data?.kind==='tama-invite-client'&&typeof v==='string'&&v.length>=1&&v.length<=128&&/^[A-Za-z0-9_-]+$/.test(v)?v:null);};
  try{sw.postMessage({kind:'tama-invite-client',v:1},[ch.port2]);}catch{finish();}
 });
}
export async function notifyIncoming(id,onOpen,owns=()=>true,verify=async()=>true){
 const intent=localStorage.getItem(INTENT);
 const current=()=>owns()&&enabled()&&notificationCapability().available&&Notification.permission==='granted'&&localStorage.getItem(INTENT)===intent;
 if(!current()||!await verify()||!current()||!await getIncoming(id))return false;
 const opts={body:'Open Tama All to review the invite.',tag:'tama-invite:'+id,data:{v:2,kind:'tama-invite',id,intent}};
 // No personal profile info in lock-screen text.
 const reg=await navigator.serviceWorker?.getRegistration('../');
 const clientId=await sourceClientId(reg);if(clientId)opts.data.ownerClientId=clientId;
 if(!current()||!await verify())return false;
 // Policy may wait on IDB/peer verification. Inspect the inbox after that
 // await, and recheck wall-time expiry immediately before native dispatch.
 const reviewed=await getIncoming(id);
 if(!current()||!reviewed||reviewed.expires<=Date.now())return false;
 if(reg&&typeof reg.showNotification==='function'){if(!reviewed.routing||!await routeConsentCurrent(intent)||!current())return false;await reg.showNotification('Tama All friend request',opts);
  const after=await getIncoming(id);
  if(!current()||!after||after.expires<=Date.now()||!await routeConsentCurrent(intent)||!current()){for(const n of await reg.getNotifications({tag:opts.tag}))if(n.tag===opts.tag)n.close();return false;}return true;}
 if(notificationCapability().ios)return false;
 try{
  closeFallback(id);
  const n=new Notification('Tama All friend request',opts);
  const record={notification:n,intent,timer:setTimeout(()=>closeFallback(id,n),Math.max(0,reviewed.expires-Date.now()))};fallbackAlerts.set(id,record);
  n.onclose=()=>{if(fallbackAlerts.get(id)===record){fallbackAlerts.delete(id);clearTimeout(record.timer);}};
  n.onclick=async()=>{closeFallback(id,n);try{if(current()&&await verify()&&await getIncoming(id)&&current()){window.focus();void onOpen(id);}}catch{/* Stale or unavailable inbox: no action. */}};
  return true;
 }catch{return false;}
}
