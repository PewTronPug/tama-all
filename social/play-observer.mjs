import {readMedia,writeMedia} from './profile-media.mjs';
const DB='tama-social-play-v1', STORE='sessions', PREF='tama-social:auto-capture:v1';
const allowed=new Set(['paradise','idl','fouru','on','ps','id','fouruplus','pluscolor','p1','p2','tamago','friends','smart','pix','pixparty','mylab']);
const clean=(s,l)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,l):'';
export function adultPlayAllowed(){
 if(typeof window==='undefined'||!window.TamaKidsRoute||window.TamaKidsRoute.play||window.TamaKidsRoute.locked||window.TamaKidsRoute.redirect)return false;
 try{const value=localStorage.getItem('tama-all:kids-lock:v1');return value===null||JSON.parse(value)?.active===false;}catch{return false;}
}
const captureSetting=()=>{try{const raw=localStorage.getItem(PREF);if(raw==='yes')return {enabled:true,revision:'legacy-yes'};if(raw==='no'||raw===null)return {enabled:false,revision:null};const x=JSON.parse(raw);if(typeof x?.enabled==='boolean'&&typeof x.revision==='string'&&/^[a-f0-9-]{36}$/.test(x.revision))return x;}catch{}return {enabled:false,revision:null};};
export function autoCaptureEnabled(){return captureSetting().enabled;}
export function setAutoCapture(enabled){if(typeof enabled!=='boolean')throw Error('Invalid capture setting.');const revision=crypto.randomUUID();localStorage.setItem(PREF,JSON.stringify({enabled,revision}));const current=captureSetting();return current.enabled===enabled&&current.revision===revision;}
// Observe the actual denied event, even if another tab already unlocked before
// its queued storage event arrived. This revokes telemetry, never the Kids lock.
export function bindSocialPrivacyEvents(observer){if(!observer)return()=>{};const listener=e=>{if(e.key!=='tama-all:kids-lock:v1')return;let denied=false;try{denied=e.newValue!==null&&JSON.parse(e.newValue)?.active!==false;}catch{denied=true;}if(denied)observer.revoke();};window.addEventListener('storage',listener);return()=>window.removeEventListener('storage',listener);}
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function commitPlay(record,owns=()=>true){
 if(!owns())throw Error('Playtime permission changed.');const owned=structuredClone(record);
 if(!owned||!allowed.has(owned.model)||typeof owned.session!=='string'||typeof owned.slot!=='string'||typeof owned.edition!=='string'||typeof owned.slotLabel!=='string'||!Number.isFinite(owned.ms)||owned.ms<0||!Number.isSafeInteger(owned.lastPlayed))throw Error('Invalid playtime record.');
 const db=await open();try{if(!owns())throw Error('Playtime permission changed.');return await new Promise((res,rej)=>{const t=db.transaction(STORE,'readwrite'),s=t.objectStore(STORE),r=s.get(owned.session);let result,err;t.oncomplete=()=>res(result);t.onabort=()=>rej(err??t.error??Error('Playtime transaction aborted'));
 r.onsuccess=()=>{try{if(!owns())throw Error('Playtime permission changed.');const old=r.result;if(old){for(const k of ['slot','model','edition'])if(old[k]!==owned[k])throw Error('Play session identity changed.');if(old.ms>=owned.ms){result=old;return;}}result=owned;if(!owns())throw Error('Playtime permission changed.');const put=s.put(owned,owned.session);put.onsuccess=()=>{if(!owns()){err=Error('Playtime permission changed.');t.abort();}};}catch(e){err=e;t.abort();}};});}finally{db.close();}
}
export async function readPlay(){
 const db=await open();try{return await new Promise((res,rej)=>{const t=db.transaction(STORE),r=t.objectStore(STORE).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}finally{db.close();}
}
export function topPlayed(rows){
 const by=new Map();
 for(const r of rows){
  if(!allowed.has(r.model)||!Number.isFinite(r.ms)||r.ms<0)continue;
  const key=r.model+'\0'+r.edition;
  if(!by.has(key))by.set(key,{model:r.model,edition:r.edition,ms:0,lastPlayed:0,slots:new Map()});
  const a=by.get(key);a.ms+=r.ms;a.lastPlayed=Math.max(a.lastPlayed,r.lastPlayed);
  if(!a.slots.has(r.slot))a.slots.set(r.slot,{label:r.slotLabel,ms:0,lastPlayed:0});
  const slot=a.slots.get(r.slot);slot.ms+=r.ms;slot.lastPlayed=Math.max(slot.lastPlayed,r.lastPlayed);
 }
 return [...by.values()].sort((a,b)=>b.ms-a.ms||b.lastPlayed-a.lastPlayed||a.model.localeCompare(b.model)).slice(0,3).map(a=>({...a,slots:[...a.slots.values()].sort((x,y)=>y.ms-x.ms)}));
}
export function createPlayObserver({persist=commitPlay,capture=storePlayFrame,clock=()=>performance.now(),wall=()=>Date.now(),captureAllowed=autoCaptureEnabled,captureRevision=()=>captureAllowed===autoCaptureEnabled?captureSetting().revision:null,permitted=()=>true,interval=5000}={}){
 let current=null,last=null,flushAt=0,frameAt=0,writing=null,snapshotBusy=false,captureEpoch=0,consentEpoch=0;const pending=new Map();
 const reset=()=>{last=null;captureEpoch++;};
 const revoke=()=>{pending.clear();current=null;reset();consentEpoch++;};
 async function flush(){
  if(!permitted()){revoke();return;}
  if(writing){await writing;return flush();}
  if(!pending.size)return;
  const generation=consentEpoch,owns=()=>generation===consentEpoch&&permitted();
  const pass=(async()=>{for(const [key,record] of [...pending]){if(!owns())break;try{await persist({...record},owns);if(owns()&&pending.get(key)?.ms===record.ms)pending.delete(key);}catch{/* Retain only a still-authorized cumulative watermark for retry. */}}if(!permitted())revoke();})();
  writing=pass;try{await pass;}finally{if(writing===pass)writing=null;}
 }
 function step({session,model,slot,edition,slotLabel,active,canvas,cameraActive=false}={}){
  if(!permitted()){revoke();return;}const now=clock();if(cameraActive)captureEpoch++;
  if(active!==true||!session||!allowed.has(model)||typeof slot!=='string'||!slot){reset();return;}
  const ed=clean(edition,80)||'Unspecified edition';
  if(!current||current.handle!==session||current.model!==model||current.slot!==slot||current.edition!==ed){
   if(current&&current.ms>0){pending.set(current.session,record(current));void flush();}
   current={handle:session,session:crypto.randomUUID(),model,edition:ed,slot,slotLabel:clean(slotLabel,80)||'Local slot',ms:0,lastPlayed:wall()};last=null;flushAt=now;frameAt=now;
  }
  if(last!==null){const delta=now-last;if(delta>0&&delta<=1000){current.ms+=delta;current.lastPlayed=wall();pending.set(current.session,record(current));}}
  last=now;
  if(now-flushAt>=interval){flushAt=now;void flush();}
  if(canvas&&!cameraActive&&captureAllowed()&&now-frameAt>=10000&&!snapshotBusy){frameAt=now;snapshotBusy=true;const rec=record(current),epoch=captureEpoch,revision=captureRevision();void capture(canvas,rec,()=>current?.session===rec.session&&captureEpoch===epoch&&permitted()&&captureAllowed()&&captureRevision()===revision).catch(()=>{}).finally(()=>{snapshotBusy=false;});}
 }
 function record(x){return {session:x.session,model:x.model,edition:x.edition,slot:x.slot,slotLabel:x.slotLabel,ms:x.ms,lastPlayed:x.lastPlayed};}
 return {step,reset,flush,revoke};
}
async function storePlayFrame(canvas,record,owns){
 if(!owns()||!canvas.width||!canvas.height)return;
 // Copy the painted emulator frame synchronously, before any storage await.
 const c=document.createElement('canvas'),scale=Math.min(1,640/canvas.width,480/canvas.height);c.width=Math.max(1,Math.floor(canvas.width*scale));c.height=Math.max(1,Math.floor(canvas.height*scale));
 c.getContext('2d').drawImage(canvas,0,0,c.width,c.height);
 const prior=await readMedia('latest');if(!owns())return;
 const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
 if(!blob||!owns())return;
 await writeMedia('latest',{blob,width:c.width,height:c.height,model:record.model,edition:record.edition,slot:record.slotLabel,at:Date.now()},prior.revision,owns);
}
