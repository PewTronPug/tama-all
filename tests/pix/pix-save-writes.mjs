// Pix save writes use the same revision contract as closed-app replay.
const rev=row=>row?.pixStorageRevision;
const timeOk=x=>Number.isSafeInteger(x)&&x>=0;
const textOk=x=>typeof x==='string'&&x.length>0;
function sameBytes(a,b){
  if(!(a instanceof ArrayBuffer)||!(b instanceof ArrayBuffer)||a.byteLength!==b.byteLength)return false;
  const x=new Uint8Array(a),y=new Uint8Array(b);
  for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false;
  return true;
}
function sameState(row,seen){
  if(!row||!seen)return !row&&!seen;
  if(row.model!==seen.model||row.id!==seen.id||row.romHash!==seen.romHash)return false;
  if(rev(row)||rev(seen))return textOk(rev(row))&&rev(row)===rev(seen)&&row.pixClockThrough===seen.pixClockThrough;
  return row.updated===seen.updated&&sameBytes(row.state,seen.state);
}
const revision=()=>crypto.randomUUID();
// Resolve only after durable transaction completion; aborts never report success.
function modify(db,{id,romHash,signal,model='pix'},op){
  if(!['pix','pixparty'].includes(model)||!textOk(id)||!textOk(romHash))return Promise.reject(new TypeError('Invalid Pix save identity'));
  if(signal?.aborted)return Promise.reject(signal.reason);
  return new Promise((ok,bad)=>{
    const tx=db.transaction(['saves','meta','roms'],'readwrite');
    let result=null,error;
    const abort=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
    signal?.addEventListener('abort',abort,{once:true});
    const cleanup=()=>signal?.removeEventListener('abort',abort);
    tx.oncomplete=()=>{cleanup();ok(result);};
    tx.onabort=()=>{cleanup();bad(error??signal?.reason??tx.error??new DOMException('Pix save aborted','AbortError'));};
    const saves=tx.objectStore('saves'), meta=tx.objectStore('meta');
    const originalId=model+'-original:'+id;
    const rom=tx.objectStore('roms').get(id), current=saves.get(id);
    const legacy=id!==romHash?saves.get(romHash):null;
    const original=meta.get(originalId);
    const reads=[rom,current,original,...(legacy?[legacy]:[])];
    let pending=reads.length;
    for(const r of reads)r.onsuccess=()=>{
      if(--pending)return;
      if(rom.result?.model!==model||rom.result?.hash!==romHash)return;
      if(current.result&&(current.result.model!==model||current.result.romHash!==romHash))return;
      const fallback=legacy?.result?.model===model&&legacy.result.romHash===romHash?legacy.result:null;
      try{result=op({saves,meta,originalId,original:original.result,current:current.result,fallback,source:current.result??fallback});}
      catch(e){error=e;abort();}
    };
  });
}
export function commitPixSession(db,{id,romHash,seen,state,capturedAt=null,romName,metadata,preserveOriginal=false,signal,model='pix'}){
  if(!(state instanceof Uint8Array)||!state.byteLength||(capturedAt!==null&&!timeOk(capturedAt)))
    return Promise.reject(new TypeError('Invalid Pix snapshot'));
  return modify(db,{id,romHash,signal,model},({saves,meta,originalId,original,current,source})=>{
    if(!sameState(source,seen))return null;
    if(capturedAt!==null&&timeOk(current?.pixClockThrough)&&capturedAt<current.pixClockThrough)return null;
    if(preserveOriginal&&!original&&source?.state)meta.put({id:originalId,state:source.state});
    const row={id,romHash,model,romName,state:state.buffer.slice(state.byteOffset,state.byteOffset+state.byteLength),
      updated:Date.now(),pixStorageRevision:revision(),meta:source?.meta??metadata??{}};
    // Import/fallback may overwrite explicitly but never seeds a wall-clock interval.
    if(capturedAt!==null)row.pixClockThrough=capturedAt;
    saves.put(row);
    return row;
  });
}
// Metadata writes do not copy stale snapshot bytes or advance the clock.
export function updatePixSaveMetadata(db,{id,romHash,metadata,signal,model='pix'}){
  return modify(db,{id,romHash,signal,model},({saves,current,source})=>{
    if(!source)return null;
    const row=current?{...current,meta:metadata}:{id,romHash,model,romName:source.romName,state:source.state,
      updated:Date.now(),meta:metadata,pixStorageRevision:revision()};
    saves.put(row);
    return {revision:row.pixStorageRevision};
  });
}
