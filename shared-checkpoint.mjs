import {supportedOnEdition} from './star-trail/studio/supported.mjs';
// Compare and write in one transaction. Legacy saves remain readable and are not deleted.
const t7Model=m=>m==='tamago'||m==='friends';
const t7Full=b=>{const a=b instanceof Uint8Array?b:new Uint8Array(b??0);return a.length===6532&&a[0]===84&&a[1]===55&&a[2]===80&&a[3]===49;};
const sharedColor=(model)=>['id','idl','ps','fouruplus','pluscolor'].includes(model);
const colorFull=(b)=>b?.byteLength>=4&&String.fromCharCode(...new Uint8Array(b,0,4))==='CCP1';
const valid=(row,rom)=>row?.model===rom.model&&row.romHash===rom.hash;
function same(a,b){
  if(!a||!b)return !a&&!b;
  if(a.id!==b.id)return false;
  if(a.storageRevision||b.storageRevision)return Boolean(a.storageRevision)&&a.storageRevision===b.storageRevision;
  if(a.updated!==b.updated||!(a.state instanceof ArrayBuffer)||!(b.state instanceof ArrayBuffer)||a.state.byteLength!==b.state.byteLength)return false;
  const x=new Uint8Array(a.state),y=new Uint8Array(b.state);
  return x.every((v,i)=>v===y[i]);
}
// Keep the selected identity and expected CAS fields fixed across deferred
// reads. Versioned rows compare metadata only; legacy rows compare exact
// owned bytes. Live isCurrent callbacks/signals intentionally stay live.
const ownRom=rom=>Object.freeze({id:rom?.id,model:rom?.model,hash:rom?.hash,name:rom?.name});
const ownSeen=row=>!row?row:Object.freeze({id:row.id,model:row.model,romHash:row.romHash,
  storageRevision:row.storageRevision,updated:row.updated,capturedAt:row.capturedAt,
  state:!row.storageRevision&&row.state instanceof ArrayBuffer?row.state.slice(0):undefined});
const t7JournalId=rom=>'t7-rtc-shadow-v1:'+rom.id;
const meetsJournalId=rom=>'meets-rtc-shadow-v1:'+rom.id;
// Same authority key as v1. Older readers fail closed on a compact marker;
// older live writers see its new revision and lose CAS. The payload never has authority alone.
const meetsPayloadId=rom=>'meets-rtc-shadow-payload-v2:'+rom.id;
const meetsCompact=marker=>marker?.format===2&&Number.isSafeInteger(marker.bytes)&&marker.bytes>0;

function transaction(db,rom,operation,signal,withMeetsJournal=false){
  if(signal?.aborted)return Promise.reject(signal.reason);
  return new Promise((resolve,reject)=>{
    const storeNames=withMeetsJournal?['saves','roms','meta']:['saves','roms'];
    let tx;
    if(t7Model(rom.model)||sharedColor(rom.model)||['fouru','paradise','p1','p2','on'].includes(rom.model)){
      try{tx=db.transaction(storeNames,'readwrite',{durability:'strict'});}
      catch(error){if(!(error instanceof TypeError))throw error;}
    }
    tx??=db.transaction(storeNames,'readwrite');
    const saves=tx.objectStore('saves'), journal=withMeetsJournal?tx.objectStore('meta'):null;
    let result=null,error;
    const abort=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
    const clean=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    tx.oncomplete=()=>{clean();resolve(result);};
    tx.onabort=()=>{clean();reject(error??signal?.reason??tx.error??new DOMException('Save aborted','AbortError'));};
    const primary=saves.get(rom.id), legacy=rom.id===rom.hash?null:saves.get(rom.hash), registered=tx.objectStore('roms').get(rom.id);
    const legacyCopyId=rom.model==='fouru'?('fouru-legacy-original:'+rom.id):sharedColor(rom.model)?('color-legacy-original:'+rom.id):t7Model(rom.model)?('t7-legacy-original:'+rom.id):null;
    const backup=legacyCopyId?saves.get(legacyCopyId):null;
    const shadow=journal?.get(withMeetsJournal==='t7'?t7JournalId(rom):meetsJournalId(rom));
    const requests=[primary,legacy,registered,backup,shadow].filter(Boolean);
    let pending=requests.length;
    for(const request of requests)request.onsuccess=()=>{
      if(--pending)return;
      if(registered.result?.model!==rom.model||registered.result.hash!==rom.hash)return;
      const current=primary.result;
      if(current&&!valid(current,rom))return;
      const source=current??(valid(legacy?.result,rom)?legacy.result:null);
      try{result=operation(saves,source,current,legacyCopyId,backup?.result,journal,shadow?.result);}catch(e){error=e;tx.abort();}
    };
  });
}
export const supportsNativeCheckpointImport=model=>t7Model(model)||sharedColor(model)||['fouru','p1','p2','on'].includes(model);
export const nativeImportBackupPrefix=id=>'native-import-original:'+id+':';
export const nativeImportBackupPointer=id=>'native-import-original-latest:'+id;
// Take the exact current baseline before the caller starts reading the import
// file. A later native restore may take time, but cannot adopt a newer head.
export async function reviewNativeCheckpointImport({rom,load,isCurrent}){
  const selected=ownRom(rom);
  if(!supportsNativeCheckpointImport(selected.model)||!selected.id||!selected.hash||
     typeof isCurrent!=='function'||!isCurrent())throw Error('Finish the current game action before importing.');
  const source=await load(selected);
  if(!isCurrent())throw Error('Device changed. Import again.');
  if(source&&(!valid(source,selected)||source.id!==selected.id&&source.id!==selected.hash))
    throw Error('Checkpoint does not match the selected game.');
  const approved=ownSeen(source);
  return Object.freeze({
    commit:(db,state,{capturedAt=null}={})=>writeCheckpoint(db,{rom:selected,seen:approved,state,capturedAt,
      isCurrent,preserveImportOriginal:true})
  });
}
export function writeCheckpoint(db,{rom,seen,state,capturedAt=null,meta,isCurrent=()=>true,signal,preserveImportOriginal=false}){
  rom=ownRom(rom);seen=ownSeen(seen);if(meta!==undefined)meta=structuredClone(meta);
  if(!(state instanceof Uint8Array)||!state.byteLength||capturedAt!==null&&(!Number.isSafeInteger(capturedAt)||capturedAt<0))
    return Promise.reject(new TypeError('Invalid checkpoint'));
  // IndexedDB callbacks run later, so validate and persist one owned snapshot.
  state=new Uint8Array(state);
  if(preserveImportOriginal&&!supportsNativeCheckpointImport(rom.model))return Promise.reject(new TypeError('Unsupported native checkpoint import'));
  if(t7Model(rom.model)&&!t7Full(state))return Promise.reject(new TypeError('Expected a full T7 checkpoint'));
  return transaction(db,rom,(saves,source,_current,legacyCopyId,backup,_journal)=>{
    if(!isCurrent()||!same(source,seen)||capturedAt!==null&&Number.isSafeInteger(source?.capturedAt)&&capturedAt<source.capturedAt)return null;
    const next={id:rom.id,romHash:rom.hash,model:rom.model,romName:rom.name,updated:Date.now(),storageRevision:crypto.randomUUID(),meta:source?.meta??meta??{},
      state:state.buffer};
    if(capturedAt!==null)next.capturedAt=capturedAt;
    const watch=request=>{
      if(preserveImportOriginal)request.onsuccess=()=>{
        if(!isCurrent())saves.transaction.abort();
      };
    };
    if(preserveImportOriginal&&source){
      const backupId=nativeImportBackupPrefix(rom.id)+next.storageRevision;
      watch(saves.add({...source,id:backupId,kind:'native-import-original',originalId:source.id}));
      watch(saves.put({id:nativeImportBackupPointer(rom.id),kind:'native-import-original-pointer',
        romHash:rom.hash,model:rom.model,backupId}));
    }
    if(rom.model==='fouru'&&legacyCopyId&&!backup && source?.state instanceof ArrayBuffer && !source.isFullFouruClock &&
        (new Uint8Array(source.state,0,1)[0]===123||source.state.byteLength===0x800000))
       watch(saves.put({...source,id:legacyCopyId,kind:'4u-legacy-original'}));
    if(rom.model==='fouru')next.isFullFouruClock=true;
    if(sharedColor(rom.model)){
      if(!backup&&source?.state instanceof ArrayBuffer&&!colorFull(source.state))
        watch(saves.put({...source,id:legacyCopyId,kind:'color-legacy-original'}));
      watch(saves.delete('color-rtc-journal:'+rom.id));
    }
    if(t7Model(rom.model)&&_journal)watch(_journal.delete(t7JournalId(rom)));
    if(t7Model(rom.model)&&!backup&&source?.state instanceof ArrayBuffer&&!t7Full(source.state))
      watch(saves.put({...source,id:legacyCopyId,kind:'t7-legacy-original'}));
    watch(saves.put(next));
    return next;
  },signal,t7Model(rom.model)?'t7':false);
}
// Explicit imported Paradise checkpoint: one serializable transaction preserves
// the displaced row and refuses stale selections/revisions. Native validation
// happens on a disposable BrowserCore before this storage boundary.
export function importParadiseCheckpoint(db,{rom,seen,state,isCurrent=()=>false}){
  rom=ownRom(rom);seen=ownSeen(seen);
  if(rom.model!=='paradise'||!(state instanceof Uint8Array)||!state.byteLength)
    return Promise.reject(new TypeError('Invalid Paradise import checkpoint.'));
  const snapshot=new Uint8Array(state).buffer;
  return transaction(db,rom,(saves,source)=>{
    if(!isCurrent()||!same(source,seen))return null;
    const next={id:rom.id,romHash:rom.hash,model:rom.model,romName:rom.name,
      state:snapshot,meta:source?.meta??{},updated:Date.now(),storageRevision:crypto.randomUUID()};
    // Imports are time-unanchored; only normal guest progression anchors RTC.
    // Keep a unique displaced copy even for unversioned legacy rows.
    const requests=[];
    if(source){
      const backupId='paradise-import-original:'+rom.id+':'+next.storageRevision;
      requests.push(saves.add({...source,id:backupId,kind:'paradise-import-original',originalId:source.id}));
      requests.push(saves.put({id:'paradise-import-original-latest:'+rom.id,kind:'paradise-import-original-pointer',romHash:rom.hash,model:rom.model,backupId}));
    }
    requests.push(saves.put(next));
    for(const request of requests)request.onsuccess=()=>{
      if(!isCurrent())saves.transaction.abort();
    };
    return next;
  });
}
// Explicit, closed-slot restoration of an existing Studio pre-edit checkpoint.
// Keep the displaced checkpoint atomically. Reject live/stale/cross-edition and
// in-progress replay state; the caller validates the native restore separately.
export function restoreMeetsCompanionCheckpoint(db,{rom,seen,backup,state,capturedAt,isCurrent=()=>false}){
  rom=ownRom(rom);
  // Copy before comparing against the independently approved baseline. The
  // exact same private bytes must reach the deferred transaction.
  if(state instanceof Uint8Array)state=new Uint8Array(state);
  const edition=typeof rom?.hash==='string'&&/^[a-f0-9]{64}$/i.test(rom.hash)&&
    supportedOnEdition(Uint8Array.from(rom.hash.match(/../g),b=>parseInt(b,16)));
  const identity=row=>row?.id===rom.id&&valid(row,rom)&&typeof row.storageRevision==='string'&&
    row.storageRevision.length>0&&row.state instanceof ArrayBuffer&&row.state.byteLength>0;
  const original=backup?.state instanceof ArrayBuffer?new Uint8Array(backup.state):null;
  if(rom?.model!=='on'||!edition||!identity(seen)||!identity(backup)||
     !(state instanceof Uint8Array)||state.length!==backup.state.byteLength||
     !state.every((value,index)=>value===original[index])||
     !Number.isSafeInteger(capturedAt)||capturedAt<0)
    return Promise.reject(new TypeError('Invalid Meets / On rollback checkpoint.'));
  seen=ownSeen(seen);
  return transaction(db,rom,(saves,source,current,_legacy,_backup,journal,shadow)=>{
    if(!isCurrent()||!identity(current)||!same(source,seen)||shadow||
       Number.isSafeInteger(source.capturedAt)&&capturedAt<source.capturedAt)return null;
    const next={...source,id:rom.id,state:state.buffer,
      capturedAt,updated:Date.now(),storageRevision:crypto.randomUUID()};
    // Preserve the current checkpoint before replacing it with the approved
    // pre-edit state. A quota/Safari transaction failure aborts both writes.
    const pointer='meets-studio-rollback-safety:'+rom.id;
    const key=pointer+':'+source.storageRevision;
    journal.put({id:key,checkpoint:source});
    journal.put({id:pointer,latestKey:key});
    saves.put(next);return next;
  },undefined,true);
}
export function updateCheckpointMeta(db,rom,meta,{isCurrent=()=>true}={}){
  rom=ownRom(rom);meta=structuredClone(meta);
  return transaction(db,rom,(saves,source,current)=>{
    if(!source||!isCurrent())return null;
    // Editing notes must not copy stale state or invalidate a live session.
    const next={...source,id:rom.id,meta};
    if(!current)next.storageRevision=crypto.randomUUID();
    saves.put(next);
    return next;
  });
}
// Pause consumes the closed gap without mutating snapshot bytes or promoting
// legacy payloads. Protect the selected slot with the normal transactional CAS.
export function rebaseCheckpointClock(db,{rom,seen,capturedAt,isCurrent=()=>true,signal}){
  rom=ownRom(rom);seen=ownSeen(seen);
  if(!Number.isSafeInteger(capturedAt)||capturedAt<0)
    return Promise.reject(new TypeError('Invalid checkpoint time'));
  return transaction(db,rom,(saves,source,_current,_id,_backup,journal)=>{
    if(!isCurrent()||!same(source,seen)||!(source?.state instanceof ArrayBuffer))return null;
    if(Number.isSafeInteger(source.capturedAt)&&capturedAt<source.capturedAt)
      throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
    journal?.delete(t7Model(rom.model)?t7JournalId(rom):meetsJournalId(rom));
    if(rom.model==='on')journal?.delete(meetsPayloadId(rom));
    if(source.capturedAt===capturedAt&&source.storageRevision)return source;
    const next={...source,id:rom.id,capturedAt,storageRevision:crypto.randomUUID()};
    saves.put(next);
    return next;
  },signal,t7Model(rom.model)?'t7':rom.model==='on');
}


// Reads and writes replay-only state in a separate row. The playable row is
// the CAS anchor for the entire run, including restarts and cross-tab races.
// A different live play/autosave/RTC pause invalidates that old replay.
export async function openMeetsShadowReplay(db,{rom,seen,target,isCurrent=()=>true,signal}){
  rom=ownRom(rom);
  if(rom?.model!=='on'||seen?.model!=='on'||!(seen.state instanceof ArrayBuffer)||
    !Number.isSafeInteger(seen.capturedAt)||seen.capturedAt<0||!Number.isSafeInteger(target))
    throw Error('Invalid Meets / On checkpoint.');
  if(target<seen.capturedAt)throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
  const id=meetsJournalId(rom), payloadId=meetsPayloadId(rom),baseSeen=ownSeen(seen);
  const legacyHash=async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',baseSeen.state)),x=>x.toString(16).padStart(2,'0')).join('');
  const base=JSON.stringify([baseSeen.id,baseSeen.capturedAt,baseSeen.storageRevision||('legacy:'+baseSeen.updated+':'+await legacyHash())]);
  const scope=source=>isCurrent()&&same(source,baseSeen)&&source.capturedAt===baseSeen.capturedAt;
  const latest=await transaction(db,rom,(_saves,source,_current,_id,_backup,store,found)=>{
    if(!scope(source))return null;
    if(found?.format!==undefined&&!meetsCompact(found))throw Error('Unknown Meets / On shadow format; original save was kept.');
    if(found?.base!==base){
      // Any mismatched marker belongs to an earlier active revision. Retire it
      // only after checking active identity in this same serializable transaction.
      if(found)store.delete(id);
      store.delete(payloadId);
      return {found:null,head:seen};
    }
    if(found.id!==id||found.model!=='on'||found.romHash!==rom.hash||typeof found.storageRevision!=='string'||
       (!meetsCompact(found)&&(!(found.state instanceof ArrayBuffer)||found.state.byteLength===0))||
       !Number.isSafeInteger(found.capturedAt)||found.capturedAt<=baseSeen.capturedAt)
      throw Error('The Meets / On catch-up checkpoint is invalid. Use Pause RTC to reopen the original save.');
    if(found.capturedAt>target)
      throw Error('The device clock is earlier than your catch-up checkpoint. Your original save was kept.');
    if(meetsCompact(found))return {found,head:found,pending:store.get(payloadId)};
    store.delete(payloadId);
    return {found,head:found};
  },signal,true);
  if(!latest)throw Error('Meets / On checkpoint changed in another tab. Launch again to use the latest save.');
  let {found,head}=latest;
  if(latest.pending){
    const body=latest.pending.result;
    if(body?.id!==payloadId||body.format!==2||body.bytes!==head.bytes||body.base!==head.base||body.model!==head.model||body.romHash!==head.romHash||
       body.storageRevision!==head.storageRevision||body.capturedAt!==head.capturedAt||
       !(body.state instanceof ArrayBuffer)||body.state.byteLength!==head.bytes)
      throw Error('The Meets / On catch-up payload is invalid. Use Pause RTC to reopen the original save.');
    head={...head,state:body.state};
  }
  let headCapturedAt=head===seen?baseSeen.capturedAt:head.capturedAt,foundRevision=found?.storageRevision??null,foundFormat=found?.format;
  return {head,commit:async(state,capturedAt,expected)=>{
    if(!(state instanceof Uint8Array)||!state.byteLength||!Number.isSafeInteger(capturedAt)||
       capturedAt<headCapturedAt||capturedAt>target||expected!==head||
       (capturedAt===headCapturedAt&&(capturedAt!==target||head===seen)))
      throw Error('Invalid Meets / On catch-up checkpoint.');
    const snapshot=new Uint8Array(state).buffer;
    const row=await transaction(db,rom,(saves,source,_current,_id,_backup,store,existing)=>{
      if(!scope(source)||(existing?.storageRevision??null)!==foundRevision||existing?.format!==foundFormat)return null;
      if(capturedAt===target){
        const next={...source,id:rom.id,capturedAt,updated:Date.now(),storageRevision:crypto.randomUUID(),state:snapshot};
        saves.put(next);store.delete(id);store.delete(payloadId);return next;
      }
      const metadata={id,base,model:'on',romHash:rom.hash,capturedAt,storageRevision:crypto.randomUUID(),format:2,bytes:snapshot.byteLength};
      store.put(metadata);
      store.put({...metadata,id:payloadId,state:snapshot});
      return {...metadata,state:snapshot};
    },signal,true);
    if(row){head=row;headCapturedAt=row.capturedAt;foundRevision=row.storageRevision;foundFormat=row.format;}
    return row;
  }};
}

// Offline replay is never the active row until the target transaction.
export async function openT7ShadowReplay(db,{rom,seen,target,isCurrent=()=>true,signal}){
  rom=ownRom(rom);
  if(!t7Model(rom?.model)||seen?.model!==rom.model||seen.romHash!==rom.hash||!t7Full(seen.state)||
     !seen.storageRevision||!Number.isSafeInteger(seen.capturedAt)||seen.capturedAt<0||
     !Number.isSafeInteger(target)||target<=seen.capturedAt)throw Error('Invalid T7 shadow checkpoint.');
  const id=t7JournalId(rom),baseSeen=ownSeen(seen);
  const base=JSON.stringify([rom.hash,baseSeen.id,baseSeen.storageRevision,baseSeen.capturedAt]);
  const scope=source=>isCurrent()&&same(source,baseSeen)&&source.capturedAt===baseSeen.capturedAt;
  const latest=await transaction(db,rom,(_saves,source,_current,_id,_backup,_store,found)=>{
    if(!scope(source))return null;
    if(found?.base!==base)return {found,head:seen};
    if(found.id!==id||found.model!==rom.model||found.romHash!==rom.hash||!found.storageRevision||
       !t7Full(found.state)||!Number.isSafeInteger(found.capturedAt)||found.capturedAt<=baseSeen.capturedAt||found.capturedAt>=target)
      throw Error('T7 shadow checkpoint cannot be resumed. The original save was kept.');
    return {found,head:found};
  },signal,'t7');
  if(!latest)throw Error('The T7 save changed. Reopen to load the latest checkpoint.');
  let {found,head}=latest;
  let headCapturedAt=head===seen?baseSeen.capturedAt:head.capturedAt,foundRevision=found?.storageRevision??null;
  return {head,commit:async(state,capturedAt,expected)=>{
   if(!(state instanceof Uint8Array)||!Number.isSafeInteger(capturedAt)||capturedAt<=headCapturedAt||
     capturedAt>target||expected!==head)throw Error('Invalid T7 shadow result.');
   const copy=new Uint8Array(state);
   if(!t7Full(copy))throw Error('Invalid T7 shadow result.');
   const snapshot=copy.buffer;
   const row=await transaction(db,rom,(saves,source,_current,_id,_backup,store,existing)=>{
    if(!scope(source)||(existing?.storageRevision??null)!==foundRevision)return null;
    if(capturedAt===target){
      const next={...source,id:rom.id,capturedAt,updated:Date.now(),storageRevision:crypto.randomUUID(),state:snapshot};
      saves.put(next);store.delete(id);return next;
    }
    const next={id,base,model:rom.model,romHash:rom.hash,capturedAt,storageRevision:crypto.randomUUID(),state:snapshot};
    store.put(next);return next;
   },signal,'t7');
   if(row){head=row;headCapturedAt=row.capturedAt;foundRevision=row.storageRevision;}
   return row;
  }};
}
