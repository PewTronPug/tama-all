/* Explicit local Web Push setup. No automatic subscription, upload, key
 * generation or external sender; separate from regular care alerts. */
import './push-wake.js';
import {notificationCapability,enabled} from './invite-notifications.mjs';
import {adultPlayAllowed} from './play-observer.mjs';
import {localSocial} from './profile-store.mjs';
import {loadIdentityKey,identityFingerprint} from './identity-key-store.mjs';
export function vapidPublicKey(text){
 if(typeof text!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(text))throw Error('Provide a reviewed P-256 VAPID public key (base64url).');
 const b=Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 if(b.length!==65||b[0]!==4||btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==text)throw Error('Invalid canonical VAPID public key.');
 return b;
}
const sameKey=(a,b)=>{try{const x=new Uint8Array(a);return x.length===b.length&&x.every((v,i)=>v===b[i]);}catch{return false;}};
export function subscribeReviewed({registration,existing,key,owns,capability=notificationCapability,consent=enabled}={}){
 // Call synchronously from the real user gesture: do not await readiness/permission
 // inside this function before invoking PushManager.subscribe.
 if(typeof owns!=='function'||!owns()||!consent())return Promise.reject(Error('Enable and review invite notifications first.'));
 const c=capability();if(!c.available||c.permission!=='granted'||c.ios&&!c.installed||!registration?.pushManager)return Promise.reject(Error('Installed PWA and granted notification permission are required.'));
 let applicationServerKey;try{applicationServerKey=vapidPublicKey(key);}catch(e){return Promise.reject(e);}
 if(existing&&!sameKey(existing.options?.applicationServerKey,applicationServerKey))return Promise.reject(Error('A different push subscription already exists. This tool will not replace it.'));
 let result;try{result=existing?Promise.resolve(existing):registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});}catch(e){return Promise.reject(e);}
 return Promise.resolve(result).then(sub=>{if(!owns()||!consent())throw Error('Setup changed; no subscription details will be exported.');if(!sub||!sameKey(sub.options?.applicationServerKey,applicationServerKey))throw Error('Subscription public key could not be independently matched. No replacement attempted.');return sub;});
}
export function privateSubscriptionExport(sub,ownerId,serverKey){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(ownerId??'')||!sameKey(sub?.options?.applicationServerKey,vapidPublicKey(serverKey)))throw Error('Review the exact local subscription first.');
 const raw=sub.toJSON(),url=new URL(raw.endpoint);
 if(url.protocol!=='https:'||url.username||url.password||url.hash||! /^[A-Za-z0-9_-]{87}$/.test(raw.keys?.p256dh??'')||! /^[A-Za-z0-9_-]{22}$/.test(raw.keys?.auth??''))throw Error('Invalid private push subscription.');
 // Explicitly never include avatar, bio, save, peer identity keys or profile data.
 return {kind:'tama-private-push-subscription',v:1,ownerId,serverKey,subscription:{endpoint:url.href,keys:{p256dh:raw.keys.p256dh,auth:raw.keys.auth}}};
}
export async function wakeExportAllowed({held,owns,readState=localSocial,readFingerprint=identityFingerprint}={}){
 if(!held||typeof owns!=='function'||!owns()||Date.now()>=held.wake.expires)return false;
 const current=s=>{const f=s.friends?.[held.wake.to];return s.profile?.id===held.wake.from&&s.revision===held.revision&&!s.blocked?.[held.wake.to]&&f?.playdates===true&&f?.proof?.fingerprint===held.friendFingerprint;};
 const before=await readState();if(!owns()||!current(before))return false;
 const fingerprint=await readFingerprint(held.wake.from,owns);if(!owns()||fingerprint!==held.ownerFingerprint)return false;
 const after=await readState();return owns()&&Date.now()<held.wake.expires&&current(after);
}
const $=id=>document.getElementById(id),state={epoch:0,registration:null,existing:null,subscription:null,ownerId:null,wake:null};
function status(t){$('setupStatus').textContent=t;}
function revoke(){state.epoch++;state.registration=state.existing=state.subscription=state.wake=null;state.ownerId=null;$('subscribe').disabled=$('exportSubscription').disabled=$('exportWake').disabled=true;$('exportConsent').checked=false;}
const owns=token=>token===state.epoch&&adultPlayAllowed();
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function refreshFriends(){const token=state.epoch,s=await localSocial();if(!owns(token))return;$('wakeFriend').replaceChildren(new Option('Choose a reviewed pinned friend',''));for(const f of Object.values(s.friends))if(f.proof&&f.playdates&&!s.blocked[f.id])$('wakeFriend').append(new Option(f.username+'#'+f.tag,f.id));}
if(typeof document!=='undefined'&&$('prepare')){
 $('vapidKey').oninput=()=>{revoke();status('Key changed. Review availability again.');};
 $('prepare').onclick=async()=>{revoke();const token=state.epoch;try{const c=notificationCapability();if(!adultPlayAllowed()||!c.available||c.ios&&!c.installed||c.permission!=='granted'||!enabled())throw Error('Enable invite notifications first; on iPhone install the Home Screen PWA.');const key=vapidPublicKey($('vapidKey').value.trim()),reg=await navigator.serviceWorker?.getRegistration('../');if(!owns(token)||!reg?.active||!reg.pushManager)throw Error('Active PushManager registration unavailable.');
 const existing=await reg.pushManager.getSubscription(),profile=await localSocial();if(!owns(token)||!profile.profile?.id)throw Error('Create a local profile first.');if(existing&&!sameKey(existing.options?.applicationServerKey,key))throw Error('Different existing push subscription; no replacement or unsubscribe attempted.');state.registration=reg;state.existing=existing;state.ownerId=profile.profile.id;$('subscribe').disabled=false;status(existing?'Exact reviewed existing subscription found; no replacement.':'Subscription ready for explicit user gesture.');}catch(e){if(owns(token))status(e.message);}};
 $('subscribe').onclick=()=>{const token=state.epoch,request=subscribeReviewed({registration:state.registration,existing:state.existing,key:$('vapidKey').value.trim(),owns:()=>owns(token)});$('subscribe').disabled=true;void request.then(sub=>{if(!owns(token))return;state.subscription=sub;status('Browser subscription obtained. No server registration or delivery configured. Review before exporting private setup.');},e=>{if(owns(token))status(e.message);});};
 $('exportConsent').onchange=()=>{$('exportSubscription').disabled=!state.subscription||!$('exportConsent').checked;};
 $('exportSubscription').onclick=async()=>{const token=state.epoch,profile=await localSocial();if(!owns(token)||!$('exportConsent').checked||!enabled()||profile.profile?.id!==state.ownerId||!state.subscription)return;try{download('private-tama-push-subscription.json',privateSubscriptionExport(state.subscription,state.ownerId,$('vapidKey').value.trim()));status('Private setup downloaded locally. Send only to your explicitly trusted sender.');}catch(e){status(e.message);}};
 for(const id of ['wakeFriend','wakeEdition','wakeRoom'])$(id).onchange=()=>{state.wake=null;$('exportWake').disabled=true;};
 $('prepareWake').onclick=async()=>{const token=state.epoch,friendId=$('wakeFriend').value,room=$('wakeRoom').value.trim(),edition=$('wakeEdition').value;state.wake=null;$('exportWake').disabled=true;
 try{const s=await localSocial(),f=s.friends[friendId];if(!owns(token)||!s.profile?.id||!f?.proof||!f.playdates||s.blocked[friendId])throw Error('Select an allowed, pinned friend.');const local=await loadIdentityKey(s.profile.id,()=>owns(token));if(!local)throw Error('Create the local identity key first.');
 const wake=await TamaSocialWake.sign({id:crypto.randomUUID(),room,from:s.profile.id,to:friendId,edition,privateKey:local.privateKey}),latest=await localSocial();if(!owns(token)||latest.revision!==s.revision||$('wakeFriend').value!==friendId||$('wakeRoom').value.trim()!==room||$('wakeEdition').value!==edition)return;
 state.wake={wake,revision:s.revision,ownerFingerprint:local.proof.fingerprint,friendFingerprint:f.proof.fingerprint};$('exportWake').disabled=false;status('Signed wake prepared for 60 seconds. Export to a trusted sender; no message sent.');}catch(e){if(owns(token))status(e.message);}};
 $('exportWake').onclick=async()=>{const held=state.wake,token=state.epoch;if(!held)return;const current=()=>owns(token)&&held===state.wake&&$('wakeFriend').value===held.wake.to&&$('wakeRoom').value.trim()===held.wake.room&&$('wakeEdition').value===held.wake.edition;try{if(!await wakeExportAllowed({held,owns:current})||!current())return status('Wake review expired or friend policy changed; prepare a new one.');download('tama-signed-wake.json',held.wake);status('Signed wake downloaded locally, not sent.');}catch(e){if(owns(token))status(e.message);}};
 const policyChanged=()=>{revoke();status('Friend policy changed. Review again before exporting.');void refreshFriends().catch(()=>{});};
 window.addEventListener('tama-social-policy-changed',policyChanged);
 if(typeof BroadcastChannel==='function'){const channel=new BroadcastChannel('tama-social-policy-v1');channel.onmessage=policyChanged;window.addEventListener('pagehide',()=>channel.close());}

 window.addEventListener('storage',e=>{if(e.key==='tama-all:kids-lock:v1'||e.key?.startsWith('tama-social:invite-notify')){revoke();status('Permissions changed; review again.');}});window.addEventListener('pagehide',revoke);
 refreshFriends().catch(e=>status(e.message));
}
