// IndexedDB shadow state for long clock replay. Never becomes a playable save
// until the final clock marker and pre-replay backup commit in one transaction.
const journalId=rom=>'offline-rtc-progress:'+rom.id;
const backupId=rom=>'offline-rtc-original:'+rom.id;
const stamp=value=>Number.isSafeInteger(value)&&value>=0;
const valid=(row,rom)=>row?.model===rom.model&&row.romHash===rom.hash;
const revision=row=>row?.revision??null;
function same(a,b){
  if(!a||!b||a.id!==b.id)return false;
  if(a.storageRevision||b.storageRevision)return Boolean(a.storageRevision)&&a.storageRevision===b.storageRevision;
  if(a.updated!==b.updated||a.capturedAt!==b.capturedAt||!(a.state instanceof ArrayBuffer)||
     !(b.state instanceof ArrayBuffer)||a.state.byteLength!==b.state.byteLength)return false;
  const bytes=new Uint8Array(b.state);return new Uint8Array(a.state).every((x,i)=>x===bytes[i]);
}
function transaction(db,rom,seen,owns,signal,mode,action){
  if(signal?.aborted)return Promise.reject(signal.reason);
  return new Promise((resolve,reject)=>{
    const names=['roms','saves','meta'];
    let tx;
    if(mode==='readwrite')try{tx=db.transaction(names,mode,{durability:'strict'});}
      catch(error){if(!(error instanceof TypeError))throw error;}
    tx??=db.transaction(names,mode);
    const roms=tx.objectStore('roms'),saves=tx.objectStore('saves'),meta=tx.objectStore('meta');
    const abort=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
    const done=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    let result=null,failure;
    tx.oncomplete=()=>{done();resolve(result);};
    tx.onabort=()=>{done();reject(failure??signal?.reason??tx.error??new DOMException('Clock replay aborted','AbortError'));};
    const primary=saves.get(rom.id), legacy=rom.id===rom.hash?null:saves.get(rom.hash);
    const registered=roms.get(rom.id), shadow=meta.get(journalId(rom));
    const requests=[registered,primary,legacy,shadow].filter(Boolean);
    let pending=requests.length;
    for(const request of requests)request.onsuccess=()=>{
      if(--pending)return;
      try{
        const file=registered.result,current=primary.result;
        if(file?.model!==rom.model||file?.hash!==rom.hash||current&&!valid(current,rom))return;
        const source=current??(valid(legacy?.result,rom)?legacy.result:null);
        if(!owns()||!same(source,seen))return;
        result=action({source,saves,meta,shadow:shadow.result});
      }catch(error){failure=error;abort();}
    };
  });
}
export function createOfflineClockJournal(db,{rom,seen,owns,signal}){
  rom=Object.freeze({id:rom.id,model:rom.model,hash:rom.hash,name:rom.name});
  seen=seen&&Object.freeze({id:seen.id,storageRevision:seen.storageRevision,updated:seen.updated,capturedAt:seen.capturedAt,
    state:!seen.storageRevision&&seen.state instanceof ArrayBuffer?seen.state.slice(0):undefined});
  const transact=(mode,action)=>transaction(db,rom,seen,owns,signal,mode,action);
  const stateBuffer=state=>{
    if(!(state instanceof Uint8Array)||!state.byteLength)throw TypeError('Invalid clock checkpoint');
    return new Uint8Array(state).buffer;
  };
  return {
    read:()=>transact('readonly',({source,shadow})=>({
      revision:revision(shadow),
      checkpoint:source.storageRevision&&shadow?.baseRevision===source.storageRevision&&
        shadow.baseStamp===source.capturedAt&&valid(shadow,rom)&&shadow.state instanceof ArrayBuffer?shadow:null
    })),
    async stage(state,capturedAt,prior){const checkpoint=stateBuffer(state);return transact('readwrite',({source,meta,shadow})=>{
      if(revision(shadow)!==prior||!stamp(capturedAt)||capturedAt<=source.capturedAt)return null;
      // Legacy rows can replay safely but lack a durable identity for reuse.
      if(!source.storageRevision)return {revision:prior};
      const row={id:journalId(rom),model:rom.model,romHash:rom.hash,baseRevision:source.storageRevision,
        baseStamp:source.capturedAt,capturedAt,state:checkpoint,revision:crypto.randomUUID()};
      meta.put(row);return row;
    });},
    async finish(state,capturedAt,prior){const checkpoint=stateBuffer(state);return transact('readwrite',({source,saves,meta,shadow})=>{
      if(revision(shadow)!==prior||!stamp(capturedAt)||capturedAt<=source.capturedAt)return null;
      const save={...source,id:rom.id,romName:rom.name,updated:Date.now(),capturedAt,
        state:checkpoint,storageRevision:crypto.randomUUID()};
      meta.put({...source,id:backupId(rom),kind:'pre-clock-replay'});
      saves.put(save);meta.delete(journalId(rom));return save;
    });},
    skip:capturedAt=>transact('readwrite',({source,saves,meta})=>{
      if(!stamp(capturedAt)||!(source.state instanceof ArrayBuffer))return null;
      if(stamp(source.capturedAt)&&capturedAt<source.capturedAt)
        throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
      const save=capturedAt===source.capturedAt?source:{...source,id:rom.id,capturedAt,storageRevision:crypto.randomUUID()};
      if(save!==source)saves.put(save);
      meta.delete(journalId(rom));return save;
    })
  };
}
