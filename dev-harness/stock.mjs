// Native diagnostic only. Never opens the main/Kids library and never grants a gate.
import {supportedOnEdition} from '../star-trail/studio/supported.mjs';
import {findMeetsContent,makeMeetsPicture,planMeetsInstall} from '../meets-content.mjs';
import {getMeetsAccount,commitMeetsPoints} from '../meets-points.mjs';
import {writeCheckpoint,restoreMeetsCompanionCheckpoint} from '../shared-checkpoint.mjs';
export const STOCK_LABEL='STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED';
const prefix='tama-all-dev-stock-v1:';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
function snapshotFirmware(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length!==8*1024*1024)throw Error('Expected an authorized exact 8 MiB Meets / On firmware dump.');
 return new Uint8Array(bytes);
}
async function fingerprintSnapshot(bytes,expected){
 if(!['Fairy v057','Magic v058'].includes(expected))throw Error('Choose Fairy v057 or Magic v058. Other editions are blocked.');
 const hashBytes=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),edition=supportedOnEdition(hashBytes);
 if(!edition||edition!==expected)throw Error('Firmware fingerprint rejected: wrong or unsupported edition. Nothing was stored.');
 return {edition,hash:hex(hashBytes),headerSha256:await digest(bytes.subarray(0,512)),bytes:bytes.length};
}
export async function fingerprintFirmware(bytes,expected){
 // Snapshot synchronously, so full and header digests always describe the
 // same immutable local copy rather than a caller-owned view.
 return fingerprintSnapshot(snapshotFirmware(bytes),expected);
}
export function harnessDbName(id){if(!uuid.test(id??''))throw Error('Invalid disposable run ID.');return prefix+id;}
function open(id,indexedDBImpl=globalThis.indexedDB){return new Promise((resolve,reject)=>{
 const req=indexedDBImpl.open(harnessDbName(id),1);
 req.onupgradeneeded=()=>['roms','saves','meta'].forEach(name=>req.result.createObjectStore(name,{keyPath:'id'}));
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Close other tabs of this disposable test run.'));
});}
const read=(db,table,id)=>new Promise((resolve,reject)=>{const q=db.transaction(table).objectStore(table).get(id);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
const put=(db,table,row)=>new Promise((resolve,reject)=>{const t=db.transaction(table,'readwrite');t.objectStore(table).put(row);t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error)});
const exact=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export const newStockReceipt=(id,fp)=>({schema:1,mode:STOCK_LABEL,source:'authorized stock fixture only',runId:id,edition:fp.edition,firmwareSha256:fp.hash,headerSha256:fp.headerSha256,transferLocksGranted:0,verifiedInGame:false,browser:globalThis.navigator?.userAgent??'unknown',checks:[],witnesses:[],stage:'setup',checklist:{boot:'PENDING',baseline:'PENDING',companionOperation:'PENDING',nativeObservation:'PENDING D2',coldReload:'PENDING',rollback:'PENDING',negativeCases:'PENDING D2 (synthetic separate)',regressions:'PENDING D2',browserMatrix:'PENDING D2 — physical iPhone/Android separate'}});
export async function createStockRun(bytes,edition,{authorized=false,indexedDBImpl=globalThis.indexedDB}={}){
 if(!authorized)throw Error('Confirm you are using an authorized disposable firmware copy.');
 const image=snapshotFirmware(bytes),fp=await fingerprintSnapshot(image,edition),id=crypto.randomUUID(),db=await open(id,indexedDBImpl);
 try {await put(db,'roms',{id,model:'on',hash:fp.hash,name:fp.edition,mode:'authorized-stock',rom:image.buffer});await put(db,'meta',{id:'run',revision:crypto.randomUUID(),receipt:newStockReceipt(id,fp)});return id;}
 catch(error){db.close();await deleteStockRun(id,indexedDBImpl).catch(()=>{});throw error;}
 finally{db.close();}
}
export function deleteStockRun(id,indexedDBImpl=globalThis.indexedDB){return new Promise((resolve,reject)=>{const r=indexedDBImpl.deleteDatabase(harnessDbName(id));r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close any other tab using this disposable run.'));});}
let wasmPromise;
async function nativeModule(){return wasmPromise??=(async()=>{
 const js=new URL('../pkg/pocketpet_wasm.js?build=pix-care-double-litter-v57',import.meta.url),wasm=new URL('../pkg/pocketpet_wasm_bg.wasm?build=pix-home-clock-v51',import.meta.url);
 const m=await import(js);await m.default({module_or_path:wasm});return m;
})();}
export function validateStockReceipt(row,fp,id){const r=row?.receipt;if(!r||typeof row.revision!=='string'||!row.revision||r.runId!==id||r.mode!==STOCK_LABEL||r.edition!==fp.edition||r.firmwareSha256!==fp.hash||r.headerSha256!==fp.headerSha256||r.transferLocksGranted!==0||r.verifiedInGame!==false||!r.checklist)throw Error('Invalid diagnostic receipt.');return r;}
// CAS receipt revision in the same isolated DB transaction. A second tab must
// relinquish its stale sequence before any native operation or witness write.
export function compareStockReceipt(db,{expectedRevision,receipt,fp,id}){
 // The nested receipt validated below is the only candidate the deferred
 // transaction may persist, including its permanent unverified/locked tags.
 receipt=structuredClone(receipt);fp=Object.freeze({...fp});
 validateStockReceipt({revision:expectedRevision,receipt},fp,id);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('meta','readwrite'),store=tx.objectStore('meta'),req=store.get('run');let next=null,error;
  tx.oncomplete=()=>next?resolve(next):reject(Error('Diagnostic changed in another tab. Close this stale run.'));
  tx.onabort=()=>reject(error??tx.error??Error('Diagnostic receipt transaction aborted.'));
  req.onsuccess=()=>{try{const row=req.result;validateStockReceipt(row,fp,id);if(row.revision!==expectedRevision)return;next=crypto.randomUUID();store.put({id:'run',revision:next,receipt});}catch(e){error=e;tx.abort();}};
 });
}
export async function openStockRun(id,{indexedDBImpl=globalThis.indexedDB,loadNative=nativeModule}={}){
 const db=await open(id,indexedDBImpl);let core=null;
 try{
  const rom=await read(db,'roms',id);
  if(rom?.id!==id||rom.model!=='on'||rom.mode!=='authorized-stock'||!(rom.rom instanceof ArrayBuffer))throw Error('No authorized stock firmware in this disposable run.');
  const image=new Uint8Array(rom.rom),fp=await fingerprintFirmware(image,rom.name);
  if(rom.hash!==fp.hash)throw Error('Stored firmware fingerprint changed.');
  const loadedReceipt=await read(db,'meta','run'),receipt=validateStockReceipt(loadedReceipt,fp,id);let receiptRevision=loadedReceipt.revision;
  let seen=await read(db,'saves',id);
  if(seen&&(seen.id!==id||seen.model!=='on'||seen.romHash!==fp.hash||!(seen.state instanceof ArrayBuffer)||!seen.storageRevision))throw Error('Checkpoint belongs to a different disposable game or is corrupt.');
  if(typeof receipt.stage!=='string'||receipt.stage.endsWith('-pending'))throw Error('Previous diagnostic action was interrupted. Keep this run quarantined; export its receipt or discard it and make a fresh disposable run.');
  const mod=await loadNative();
  let closed=false,busy=false;
  const makeCore=async state=>{
   const c=new mod.BrowserCore();try{c.load(3,image,0,false);if(state){await c.restore(new Uint8Array(state));const round=await c.save();if(!exact(round,new Uint8Array(state)))throw Error('Stock checkpoint did not restore byte-for-byte.');}return c;}catch(e){c.free();throw e;}
  };
  core=await makeCore(seen?.state);receipt.checklist.boot='NATIVE CORE OPENED — D2 REVIEW REQUIRED';
  const current=()=>!closed&&busy;
  const saveReceipt=async()=>{receiptRevision=await compareStockReceipt(db,{expectedRevision:receiptRevision,receipt,fp,id});};
  const account=()=>getMeetsAccount(core,mod.pixCameraExports());
  const content=()=>findMeetsContent(core,mod.pixCameraExports());
  const stockState=async()=>{const bytes=await core.save();if(!(bytes instanceof Uint8Array)||!bytes.byteLength)throw Error('Native guest returned no checkpoint.');return bytes;};
  const snapshot=async()=>{const state=await stockState();const next=await writeCheckpoint(db,{rom,seen,state,capturedAt:Date.now(),isCurrent:current});if(!next)throw Error('Disposable checkpoint changed.');seen=next;return next;};
  const frame=()=>({width:core.width(),height:core.height(),rgba:core.frame()});
  const lcdEvidence=async()=>{const f=frame(),sha256=await digest(f.rgba);let png=null;
    if(globalThis.document){const c=document.createElement('canvas');c.width=f.width;c.height=f.height;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.rgba),f.width,f.height),0,0);png=c.toDataURL('image/png');}
    return {lcdSha256:sha256,lcdPng:png};};
  const note=(step,status,data={})=>receipt.checks.push({step,status,...data});
  const exclusive=async fn=>{if(closed||busy)throw Error('Another diagnostic action is active.');busy=true;try{return await fn();}finally{busy=false;}};
  if(seen){
    if(seen.id!==id||seen.model!=='on'||seen.romHash!==fp.hash)throw Error('Checkpoint belongs to a different disposable game.');
    if(receipt.stage.endsWith('-cold')){
      const restored=await stockState(),actual=await digest(restored),stage=receipt.stage;
      if(actual!==receipt.expectedCheckpointSha256)throw Error('Cold reopen checkpoint digest mismatch.');
      if(stage==='wallpaper-cold'){
        const bytes=content().flash.subarray(0x6d0000,0x6d4000);
        if(await digest(bytes)!==receipt.wallpaperBankSha256)throw Error('Wallpaper bank did not persist.');
      }else if(stage==='points-cold'){
        if(account().read()!==receipt.expectedPoints||account().flashPoints()!==receipt.expectedPoints)throw Error('Points did not persist.');
      }else if(stage==='rollback-cold'&&actual!==receipt.baselineSha256)throw Error('Rollback did not match the original checkpoint.');
      note(stage,'PASS',{checkpointSha256:actual,engine:'native BrowserCore cold page reopen'});
      receipt.checklist.coldReload='NATIVE CHECKPOINT READBACK; visually verify each screen';
      if(stage==='rollback-cold')receipt.checklist.rollback='EXACT BASELINE CHECKPOINT DIGEST; native screen witness pending';
      receipt.stage=stage.replace('-cold','-witness');await saveReceipt();
    }
  }
  return {id,get receipt(){return structuredClone(receipt);},frame,
    tick(us){if(closed||busy)return;core.tick(Math.max(0,Math.min(50000,Math.round(us))));},
    input(mask){if(!closed&&!busy)core.input(mask&7,0);},
    async wallpaper(rgba){return exclusive(async()=>{
      if(receipt.stage!=='setup')throw Error('This disposable run already started.');
      if(!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||rgba.length!==128*128*4)throw Error('Expected owned 128 × 128 RGBA wallpaper.');
      rgba=new Uint8Array(rgba);
      const before=account().read();content();receipt.stage='wallpaper-pending';await saveReceipt();const baseline=await snapshot();
      await put(db,'meta',{id:'baseline',checkpoint:baseline});
      receipt.baselineSha256=await digest(new Uint8Array(baseline.state));receipt.baselinePoints=before;
      receipt.checklist.baseline='CAPTURED — D2 REVIEW REQUIRED';note('baseline','CAPTURED',{...await lcdEvidence(),checkpointSha256:receipt.baselineSha256,points:before});
      const record=makeMeetsPicture('room',rgba,'QA Room');const verified=content(),edit=planMeetsInstall(verified.flash,verified.state,record,1);edit.apply();
      try{await snapshot();}catch(e){edit.rollback(content());throw e;}
      receipt.expectedCheckpointSha256=await digest(new Uint8Array(seen.state));receipt.wallpaperBankSha256=await digest(content().flash.subarray(0x6d0000,0x6d4000));
      receipt.checklist.companionOperation='NATIVE WRITER SAVED — wallpaper screen pending';receipt.stage='wallpaper-cold';note('wallpaper write','SAVED',{checkpointSha256:receipt.expectedCheckpointSha256});await saveReceipt();return structuredClone(receipt);
    });},
    async witness(kind,description){return exclusive(async()=>{
      if(receipt.stage!==kind+'-witness'||typeof description!=='string'||!description.trim())throw Error('Open the native screen and enter what you actually observed.');
      receipt.witnesses.push({kind,description:description.trim().slice(0,500),...await lcdEvidence(),source:'operator observation; D2 review required'});receipt.checklist.nativeObservation='OPERATOR WITNESS CAPTURED — independent D2 review required';receipt.stage=kind+'-observed';await saveReceipt();return structuredClone(receipt);
    });},
    async points(){return exclusive(async()=>{
      if(receipt.stage!=='wallpaper-observed')throw Error('Observe the native wallpaper after cold reopen first.');
      const before=account().read();if(before>65510)throw Error('Use a disposable pet with at least 25 points of headroom.');
      receipt.stage='points-pending';await saveReceipt();const result=await commitMeetsPoints({amount:25,current,account,backup:async()=>{const backup=await snapshot();await put(db,'meta',{id:'points-backup',checkpoint:backup});},save:async()=>Boolean(await snapshot())});
      if(result.added!==25)throw Error('Expected exactly +25 points.');receipt.expectedPoints=result.after;receipt.expectedCheckpointSha256=await digest(new Uint8Array(seen.state));receipt.checklist.companionOperation='NATIVE WRITER SAVED — wallpaper and points; independent D2 review';receipt.stage='points-cold';note('points write','SAVED',{before,after:result.after,checkpointSha256:receipt.expectedCheckpointSha256});await saveReceipt();return structuredClone(receipt);
    });},
    async rollback(){return exclusive(async()=>{
      if(receipt.stage!=='points-observed')throw Error('Observe native points after cold reopen first.');
      const backup=(await read(db,'meta','baseline'))?.checkpoint;
      if(!backup||backup.id!==id||backup.romHash!==fp.hash||await digest(new Uint8Array(backup.state))!==receipt.baselineSha256)throw Error('Baseline identity or digest changed.');
      receipt.stage='rollback-pending';await saveReceipt();await snapshot();core.free();core=null;
      try{
       core=await makeCore(backup.state);const state=await stockState();const next=await restoreMeetsCompanionCheckpoint(db,{rom,seen,backup,state,capturedAt:Date.now(),isCurrent:current});if(!next)throw Error('Rollback rejected; stored checkpoint kept.');seen=next;
      }catch(e){core?.free();core=await makeCore(seen.state);throw e;}
      receipt.expectedCheckpointSha256=receipt.baselineSha256;receipt.stage='rollback-cold';note('rollback','SAVED',{checkpointSha256:receipt.baselineSha256});await saveReceipt();return structuredClone(receipt);
    });},
    close(){closed=true;core?.free();core=null;db.close();}
  };
 }catch(e){core?.free();db.close();throw e;}
}
