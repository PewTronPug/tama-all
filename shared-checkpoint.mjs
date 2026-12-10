// Compare and write in one transaction. Legacy saves remain readable and are not deleted.
const valid=(row,rom)=>row?.model===rom.model&&row.romHash===rom.hash;
function same(a,b){
  if(!a||!b)return !a&&!b;
  if(a.id!==b.id)return false;
  if(a.storageRevision||b.storageRevision)return Boolean(a.storageRevision)&&a.storageRevision===b.storageRevision;
  if(a.updated!==b.updated||!(a.state instanceof ArrayBuffer)||!(b.state instanceof ArrayBuffer)||a.state.byteLength!==b.state.byteLength)return false;
  const x=new Uint8Array(a.state),y=new Uint8Array(b.state);
  return x.every((v,i)=>v===y[i]);
}
function transaction(db,rom,operation,signal){
  if(signal?.aborted)return Promise.reject(signal.reason);
  return new Promise((resolve,reject)=>{
    const storeNames=['saves','roms'];
    let tx;
    if(['fouru','paradise','p1','p2','on'].includes(rom.model)){
      try{tx=db.transaction(storeNames,'readwrite',{durability:'strict'});}
      catch(error){if(!(error instanceof TypeError))throw error;}
    }
    tx??=db.transaction(storeNames,'readwrite');
    const saves=tx.objectStore('saves');
    let result=null,error;
    const abort=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
    const clean=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    tx.oncomplete=()=>{clean();resolve(result);};
    tx.onabort=()=>{clean();reject(error??signal?.reason??tx.error??new DOMException('Save aborted','AbortError'));};
    const primary=saves.get(rom.id), legacy=rom.id===rom.hash?null:saves.get(rom.hash), registered=tx.objectStore('roms').get(rom.id);
    const legacyCopyId=rom.model==='fouru'?('fouru-legacy-original:'+rom.id):null;
    const backup=legacyCopyId?saves.get(legacyCopyId):null;
    const requests=[primary,legacy,registered,backup].filter(Boolean);
    let pending=requests.length;
    for(const request of requests)request.onsuccess=()=>{
      if(--pending)return;
      if(registered.result?.model!==rom.model||registered.result.hash!==rom.hash)return;
      const current=primary.result;
      if(current&&!valid(current,rom))return;
      const source=current??(valid(legacy?.result,rom)?legacy.result:null);
      try{result=operation(saves,source,current,legacyCopyId,backup?.result);}catch(e){error=e;tx.abort();}
    };
  });
}
export function writeCheckpoint(db,{rom,seen,state,capturedAt=null,meta,isCurrent=()=>true,signal}){
  if(!(state instanceof Uint8Array)||!state.byteLength||capturedAt!==null&&(!Number.isSafeInteger(capturedAt)||capturedAt<0))
    return Promise.reject(new TypeError('Invalid checkpoint'));
  return transaction(db,rom,(saves,source,_current,legacyCopyId,backup)=>{
    if(!isCurrent()||!same(source,seen)||capturedAt!==null&&Number.isSafeInteger(source?.capturedAt)&&capturedAt<source.capturedAt)return null;
    const next={id:rom.id,romHash:rom.hash,model:rom.model,romName:rom.name,updated:Date.now(),storageRevision:crypto.randomUUID(),meta:source?.meta??meta??{},
      state:state.buffer.slice(state.byteOffset,state.byteOffset+state.byteLength)};
    if(capturedAt!==null)next.capturedAt=capturedAt;
    if(legacyCopyId&&!backup && source?.state instanceof ArrayBuffer && !source.isFullFouruClock &&
        (new Uint8Array(source.state,0,1)[0]===123||source.state.byteLength===0x800000))
       saves.put({...source,id:legacyCopyId,kind:'4u-legacy-original'});
    if(legacyCopyId)next.isFullFouruClock=true;
    saves.put(next);
    return next;
  },signal);
}
export function updateCheckpointMeta(db,rom,meta){
  return transaction(db,rom,(saves,source,current)=>{
    if(!source)return null;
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
  if(!Number.isSafeInteger(capturedAt)||capturedAt<0)
    return Promise.reject(new TypeError('Invalid checkpoint time'));
  return transaction(db,rom,(saves,source)=>{
    if(!isCurrent()||!same(source,seen)||!(source?.state instanceof ArrayBuffer))return null;
    if(Number.isSafeInteger(source.capturedAt)&&capturedAt<source.capturedAt)
      throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
    if(source.capturedAt===capturedAt)return source;
    const next={...source,id:rom.id,capturedAt,storageRevision:crypto.randomUUID()};
    saves.put(next);
    return next;
  },signal);
}
