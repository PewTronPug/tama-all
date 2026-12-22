// Lightweight shared helpers for the existing per-profile IndexedDB. No schema
// or database changes. Own input before awaiting the connection; resolve writes
// only after commit and keep optional live selection guards through requests.
export function createLocalRowOps(database){
  const changed=()=>Error('The selected game or workspace changed. Nothing was written.');
  async function transaction(store,mode,queue,finish,{isCurrent=()=>true}={}){
    if(!isCurrent())throw changed();
    const db=await database;
    if(!isCurrent())throw changed();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(store,mode),s=tx.objectStore(store);
      let requests,error;
      const fail=e=>{error=e;try{tx.abort();}catch{reject(e);}};
      tx.oncomplete=()=>{try{resolve(finish(requests));}catch(e){reject(e);}};
      tx.onabort=()=>reject(error??tx.error??Error('Local storage transaction aborted.'));
      tx.onerror=()=>{if(tx.error)error??=tx.error;};
      try{
        requests=queue(s,fail);
        if(mode==='readwrite')for(const req of Array.isArray(requests)?requests:[requests]){
          req.onsuccess=()=>{try{if(!isCurrent())fail(changed());}catch(e){fail(e);}};
        }
      }catch(e){fail(e);}
    });
  }
  const all=store=>transaction(store,'readonly',s=>s.getAll(),r=>r.result.filter(row=>row&&typeof row==='object'));
  const get=(store,id)=>{
    const key=structuredClone(id);
    return transaction(store,'readonly',s=>s.get(key),r=>r.result);
  };
  async function put(store,row,options){
    const owned=structuredClone(row);
    return transaction(store,'readwrite',s=>s.put(owned),()=>undefined,options);
  }
  function writeReviewed(store,id,acceptReviewed,writeRow,{isCurrent=()=>true}={}){
    return transaction(store,'readwrite',(s,fail)=>{
      const req=s.get(id);
      req.addEventListener('success',()=>{
        // The comparison and replacement are in one readwrite transaction.
        try{
          if(!isCurrent())throw changed();
          if(!acceptReviewed(req.result))return;
          const write=writeRow(s);
          write.onsuccess=()=>{
            try{if(!isCurrent())throw changed();}catch(e){fail(e);}
          };
          req.didWrite=true;
        }catch(e){fail(e);}
      });
      return req;
    },req=>Boolean(req.didWrite),{isCurrent});
  }
  async function putReviewed(store,row,acceptReviewed,options){
    const owned=structuredClone(row);
    return writeReviewed(store,owned.id,acceptReviewed,s=>s.put(owned),options);
  }
  async function delReviewed(store,id,acceptReviewed,options){
    const key=structuredClone(id);
    return writeReviewed(store,key,acceptReviewed,s=>s.delete(key),options);
  }
  async function del(store,id,options){
    const key=structuredClone(id);
    return transaction(store,'readwrite',s=>s.delete(key),()=>undefined,options);
  }
  function getSave(rom){
    const {id,hash,model}=rom??{};
    // Primary and legacy fallback must come from the same transaction. Preserve
    // old unlabeled primary records for native validation, but reject explicit
    // cross-model/hash metadata rather than silently adopting another slot.
    const compatible=row=>row&&(row.model===undefined||row.model===model)&&(row.romHash===undefined||row.romHash===hash);
    return transaction('saves','readonly',s=>[s.get(id),...(id===hash?[]:[s.get(hash)])],rs=>{
      const primary=rs[0].result,legacy=rs[1]?.result;
      if(primary){if(!compatible(primary))throw Error('Stored checkpoint belongs to a different game.');return primary;}
      return legacy?.model===model&&compatible(legacy)?legacy:null;
    });
  }
  return Object.freeze({all,get,put,putReviewed,del,delReviewed,getSave});
}


// Firmware removal compares the local row as reviewed, including bytes. Views
// preserve the original bounds and are not copied or exported.
export function sameLocalRomRow(stored,reviewed,model){
  if(!stored||!reviewed||stored.model!==model||reviewed.model!==model||
     !['id','hash','name','bytes','added'].every(field=>stored[field]===reviewed[field]))return false;
  const view=bytes=>bytes instanceof ArrayBuffer?new Uint8Array(bytes):
    ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):null;
  const left=view(stored.rom),right=view(reviewed.rom);
  if(!left||!right||left.length!==right.length||left.length!==reviewed.bytes)return false;
  for(let i=0;i<left.length;i++)if(left[i]!==right[i])return false;
  return true;
}
