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
export const pixImportBackupPrefix=(model,id)=>model+'-import-before:'+id+':';
export const pixImportBackupPointer=(model,id)=>model+'-import-before-latest:'+id;
const ownSeen=(row,{metadata=false}={})=>!row?row:Object.freeze({
 id:row.id,model:row.model,romHash:row.romHash,updated:row.updated,
 pixStorageRevision:row.pixStorageRevision,pixClockThrough:row.pixClockThrough,pixMetadataRevision:row.pixMetadataRevision,
 state:!rev(row)&&row.state instanceof ArrayBuffer?row.state.slice(0):undefined,
 meta:metadata&&!row.pixMetadataRevision&&row.meta!==undefined?structuredClone(row.meta):undefined
});
const sameMetadata=(row,seen)=>row.pixMetadataRevision===seen.pixMetadataRevision&&
 (row.pixMetadataRevision||JSON.stringify(row.meta)===JSON.stringify(seen.meta));
// Resolve only after durable transaction completion; aborts never report success.
function modify(db,{id,romHash,signal,model='pix',isCurrent=()=>true},op){
  if(!['pix','pixparty'].includes(model)||!textOk(id)||!textOk(romHash))return Promise.reject(new TypeError('Invalid Pix save identity'));
  if(signal?.aborted)return Promise.reject(signal.reason);
  if(!isCurrent())return Promise.resolve(null);
  return new Promise((ok,bad)=>{
    const tx=db.transaction(['saves','meta','roms'],'readwrite');
    let result=null,error,closed=false;
    const abort=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
    signal?.addEventListener('abort',abort,{once:true});
    const cleanup=()=>signal?.removeEventListener('abort',abort);
    tx.oncomplete=()=>{cleanup();ok(result);};
    tx.onabort=()=>{cleanup();if(closed&&!error&&!signal?.aborted&&!tx.error)ok(null);else bad(error??signal?.reason??tx.error??new DOMException('Pix save aborted','AbortError'));};
    const watch=request=>{request.onsuccess=()=>{try{if(!isCurrent()){closed=true;abort();}}catch(e){error=e;abort();}}};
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
      try{
        if(!isCurrent())return;
        result=op({saves,meta,originalId,original:original.result,current:current.result,fallback,source:current.result??fallback,watch});
      }
      catch(e){error=e;abort();}
    };
  });
}
export async function commitPixSession(db,{id,romHash,seen,state,capturedAt=null,romName,metadata,preserveOriginal=false,preserveDisplaced=false,signal,model='pix',isCurrent}){
  if(!(state instanceof Uint8Array)||!state.byteLength||(capturedAt!==null&&!timeOk(capturedAt)))
    return Promise.reject(new TypeError('Invalid Pix snapshot'));
  const approved=ownSeen(seen), snapshot=new Uint8Array(state).buffer;
  const notes=metadata===undefined?undefined:structuredClone(metadata);
  return modify(db,{id,romHash,signal,model,isCurrent},({saves,meta,originalId,original,current,source,watch})=>{
    if(!sameState(source,approved))return null;
    if(capturedAt!==null&&timeOk(current?.pixClockThrough)&&capturedAt<current.pixClockThrough)return null;
    if(preserveOriginal&&!original&&source?.state)watch(meta.put({id:originalId,state:source.state}));
    const row={id,romHash,model,romName,state:snapshot,
      updated:Date.now(),pixStorageRevision:revision(),meta:source?.meta??notes??{}};
    if(source?.pixMetadataRevision)row.pixMetadataRevision=source.pixMetadataRevision;
    if(preserveDisplaced&&source){
      const key=pixImportBackupPrefix(model,id)+row.pixStorageRevision;
      watch(meta.add({id:key,slot:id,model,romHash,checkpoint:source}));
      watch(meta.put({id:pixImportBackupPointer(model,id),slot:id,model,romHash,backupId:key}));
    }
    // Import/fallback may overwrite explicitly but never seeds a wall-clock interval.
    if(capturedAt!==null)row.pixClockThrough=capturedAt;
    watch(saves.put(row));
    return row;
  });
}
// Metadata writes do not copy stale snapshot bytes or advance the clock.
export async function updatePixSaveMetadata(db,{id,romHash,seen,metadata,signal,model='pix',isCurrent}){
  const approved=ownSeen(seen,{metadata:true}),notes=structuredClone(metadata);
  return modify(db,{id,romHash,signal,model,isCurrent},({saves,current,source,watch})=>{
    if(!source||!approved||!sameState(source,approved)||!sameMetadata(source,approved))return null;
    const pixMetadataRevision=revision();
    const row=current?{...current,meta:notes,pixMetadataRevision}:{id,romHash,model,romName:source.romName,state:source.state,
      updated:Date.now(),meta:notes,pixMetadataRevision,pixStorageRevision:revision()};
    watch(saves.put(row));
    return {revision:row.pixStorageRevision,metadataRevision:pixMetadataRevision};
  });
}
