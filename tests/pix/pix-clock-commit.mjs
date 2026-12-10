export function commitPixReplay(db, {id, romHash, revision, from, through, state, signal}) {
  if(typeof id!=='string'||!id||typeof romHash!=='string'||!romHash||
     typeof revision!=='string'||!revision||!Number.isSafeInteger(from)||from<0||
     !Number.isSafeInteger(through)||through<=from||!(state instanceof Uint8Array)||!state.byteLength)
    return Promise.reject(new TypeError('Invalid Pix replay checkpoint'));
  if(signal?.aborted)return Promise.reject(signal.reason);
  const next=crypto.randomUUID();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('saves','readwrite');
    let outcome=null;
    let failure;
    function abort(){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}
    const cleanup=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    tx.oncomplete=()=>{cleanup();resolve(outcome);};
    tx.onabort=()=>{cleanup();reject(failure??signal?.reason??tx.error??new DOMException('Save transaction aborted','AbortError'));};
    const store=tx.objectStore('saves'),read=store.get(id);
    read.onsuccess=()=>{
      const row=read.result;
      if(row?.model!=='pix'||row.romHash!==romHash||row.pixStorageRevision!==revision||row.pixClockThrough!==from)return;
      try{
        store.put({...row,state:state.buffer.slice(state.byteOffset,state.byteOffset+state.byteLength),
          pixClockThrough:through,pixStorageRevision:next,updated:Date.now()});
        outcome={revision:next,through};
      }catch(e){failure=e;abort();}
    };
  });
}
