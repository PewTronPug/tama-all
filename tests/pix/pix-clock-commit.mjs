const originalKey=(model,id)=>model+'-original:'+id;
const shadowKey=(model,id)=>model+'-rtc-shadow:v1:'+id;
const marker=v=>Number.isSafeInteger(v)&&v>=0;
const array=v=>v instanceof ArrayBuffer&&v.byteLength>0;
const text=v=>typeof v==='string'&&v.length>0;

// All mutations compare the same playable head and ROM inside one transaction.
// A superseded shadow is ignored; it cannot displace or erase the current head.
function transact(db,{id,romHash,revision,initial,signal,model='pix',owns=()=>true},mutate){
  if(!['pix','pixparty'].includes(model)||!text(id)||!text(romHash)||!text(revision)||!marker(initial))
    return Promise.reject(new TypeError('Invalid Pix replay identity'));
  if(signal?.aborted)return Promise.reject(signal.reason);
  if(!owns())return Promise.resolve(null);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['saves','meta','roms'],mutate?'readwrite':'readonly');
    let outcome=null,failure,closed=false;
    function abort(){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}
    const cleanup=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    tx.oncomplete=()=>{cleanup();resolve(outcome);};
    tx.onabort=()=>{cleanup();if(closed&&!failure&&!signal?.aborted&&!tx.error)resolve(null);else reject(failure??signal?.reason??tx.error??new DOMException('Save transaction aborted','AbortError'));};
    const watch=request=>{request.onsuccess=()=>{try{if(!owns()){closed=true;abort();}}catch(e){failure=e;abort();}}};
    const saves=tx.objectStore('saves'),meta=tx.objectStore('meta'),roms=tx.objectStore('roms');
    const head=saves.get(id),shadow=meta.get(shadowKey(model,id)),original=meta.get(originalKey(model,id)),rom=roms.get(id);
    let left=4;
    head.onsuccess=shadow.onsuccess=original.onsuccess=rom.onsuccess=()=>{
      if(--left)return;
      const row=head.result,job=shadow.result;
      if(rom.result?.hash!==romHash||rom.result?.model!==model||row?.id!==id||row.model!==model||
        row.romHash!==romHash||row.pixStorageRevision!==revision||row.pixClockThrough!==initial||!array(row.state))return;
      const current=job?.romHash===romHash&&job?.sourceRevision===revision&&job?.sourceThrough===initial&&
        marker(job.through)&&job.through>initial&&(job.through-initial)%5===0&&text(job.version)&&array(job.state)?job:null;
      try{
        if(!owns())return;
        outcome=mutate?mutate({saves,meta,row,current,original:original.result,watch}):{shadow:current,baseState:current?null:row.state};
      }catch(e){failure=e;abort();}
    };
  });
}
export const readPixReplayJournal=(db,args)=>transact(db,args);
export async function stagePixReplayJournal(db,args){
  const {id,romHash,revision,initial,prior,from,through,state,model='pix',signal,owns}=args;
  if(!marker(from)||!marker(through)||through<=from||(through-from)%5!==0||!(state instanceof Uint8Array)||!state.byteLength)
    return Promise.reject(new TypeError('Invalid Pix replay chunk'));
  const snapshot=new Uint8Array(state).buffer;
  return transact(db,{id,romHash,revision,initial,model,signal,owns},({meta,current,watch})=>{
    if((current?.version??null)!==prior||(current?.through??initial)!==from)return null;
    const version=crypto.randomUUID();
    watch(meta.put({id:shadowKey(model,id),romHash,sourceRevision:revision,sourceThrough:initial,version,through,state:snapshot}));
    return {version,through};
  });
}
export async function finalizePixReplayJournal(db,args){
  const {id,romHash,revision,initial,model='pix',signal,owns,prior,through}=args;
  if(!text(prior)||!marker(through)||through<=initial)return null;
  return transact(db,{id,romHash,revision,initial,model,signal,owns},({saves,meta,row,current,original,watch})=>{
    if(!current||current.version!==prior||current.through!==through)return null;
    const nextRevision=crypto.randomUUID();
    if(!original)watch(meta.put({id:originalKey(model,id),state:row.state}));
    watch(saves.put({...row,state:current.state,pixClockThrough:current.through,pixStorageRevision:nextRevision,updated:Date.now()}));
    watch(meta.delete(shadowKey(model,id)));
    return {revision:nextRevision,through:current.through};
  });
}
