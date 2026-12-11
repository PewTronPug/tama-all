const originalKey=(model,id)=>model+'-original:'+id;
const shadowKey=(model,id)=>model+'-rtc-shadow:v1:'+id;
const marker=v=>Number.isSafeInteger(v)&&v>=0;
const array=v=>v instanceof ArrayBuffer&&v.byteLength>0;
const text=v=>typeof v==='string'&&v.length>0;

// All mutations compare the same playable head and ROM inside one transaction.
// A superseded shadow is ignored; it cannot displace or erase the current head.
function transact(db,{id,romHash,revision,initial,signal,model='pix'},mutate){
  if(!['pix','pixparty'].includes(model)||!text(id)||!text(romHash)||!text(revision)||!marker(initial))
    return Promise.reject(new TypeError('Invalid Pix replay identity'));
  if(signal?.aborted)return Promise.reject(signal.reason);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['saves','meta','roms'],mutate?'readwrite':'readonly');
    let outcome=null,failure;
    function abort(){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}
    const cleanup=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    tx.oncomplete=()=>{cleanup();resolve(outcome);};
    tx.onabort=()=>{cleanup();reject(failure??signal?.reason??tx.error??new DOMException('Save transaction aborted','AbortError'));};
    const saves=tx.objectStore('saves'),meta=tx.objectStore('meta'),roms=tx.objectStore('roms');
    const head=saves.get(id),shadow=meta.get(shadowKey(model,id)),original=meta.get(originalKey(model,id)),rom=roms.get(id);
    let left=4;
    head.onsuccess=shadow.onsuccess=original.onsuccess=rom.onsuccess=()=>{
      if(--left)return;
      const row=head.result,job=shadow.result;
      if(rom.result?.hash!==romHash||rom.result?.model!==model||row?.model!==model||
        row.romHash!==romHash||row.pixStorageRevision!==revision||row.pixClockThrough!==initial||!array(row.state))return;
      const current=job?.romHash===romHash&&job?.sourceRevision===revision&&job?.sourceThrough===initial&&
        marker(job.through)&&job.through>initial&&(job.through-initial)%5===0&&text(job.version)&&array(job.state)?job:null;
      try{
        outcome=mutate?mutate({saves,meta,row,current,original:original.result}):{shadow:current};
      }catch(e){failure=e;abort();}
    };
  });
}
export const readPixReplayJournal=(db,args)=>transact(db,args);
export function stagePixReplayJournal(db,args){
  const {id,romHash,revision,initial,prior,from,through,state,model='pix'}=args;
  if(!marker(from)||!marker(through)||through<=from||(through-from)%5!==0||!(state instanceof Uint8Array)||!state.byteLength)
    return Promise.reject(new TypeError('Invalid Pix replay chunk'));
  return transact(db,args,({meta,current})=>{
    if((current?.version??null)!==prior||(current?.through??initial)!==from)return null;
    const version=crypto.randomUUID();
    meta.put({id:shadowKey(model,id),romHash,sourceRevision:revision,sourceThrough:initial,version,through,
      state:state.buffer.slice(state.byteOffset,state.byteOffset+state.byteLength)});
    return {version,through};
  });
}
export function finalizePixReplayJournal(db,args){
  return transact(db,args,({saves,meta,row,current,original})=>{
    if(!current||current.version!==args.prior||current.through!==args.through)return null;
    const revision=crypto.randomUUID();
    if(!original)meta.put({id:originalKey(args.model??'pix',args.id),state:row.state});
    saves.put({...row,state:current.state,pixClockThrough:current.through,pixStorageRevision:revision,updated:Date.now()});
    meta.delete(shadowKey(args.model??'pix',args.id));
    return {revision,through:current.through};
  });
}
