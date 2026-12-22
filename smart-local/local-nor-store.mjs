import {saveRecord} from './nor-delta.mjs';

// Separate from the existing general save store. Smart stores only native NOR
// changes, never a firmware image or a warm machine state.
const DATABASE='tama-all-smart-nor-v1';
const STORE='nor', ZERO=new Uint8Array(0);
const hashPattern=/^[0-9a-f]{64}$/;
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const nativeGenerationKey=hash=>'native-revision:'+hash;
export const isNativeGeneration=value=>value===null||typeof value==='string'&&uuidPattern.test(value);
export function readNativeGeneration(hash,row){
 if(row===undefined)return null; // Existing unversioned native rows are still readable.
 if(!row||row.romHash!==nativeGenerationKey(hash)||row.version!==1||
    typeof row.generation!=='string'||!isNativeGeneration(row.generation))
  throw Error('Invalid Smart native save generation.');
 return row.generation;
}
export function updateNativeGeneration(store,hash){
 const generation=crypto.randomUUID();
 // Retain this tiny tombstone even if the native delta is deleted.
 return {generation,request:store.put({romHash:nativeGenerationKey(hash),version:1,generation})};
}
export function nativeDeltaOf(hash,row){
 if(row===undefined||row===null)return ZERO;
 if(row.romHash!==hash||row.version!==undefined&&row.version!==1||!(row.delta instanceof Uint8Array))
  throw Error('Invalid Smart native save row.');
 return row.delta;
}
export const sameNativeDelta=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((v,i)=>v===b[i]);
function openLocal(database) {
  return new Promise((resolve,reject)=>{
    const req=database.open(DATABASE,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'romHash'});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
    req.onblocked=()=>reject(Error('Smart save store is blocked'));
  });
}
export async function readNor(romHash,database=globalThis.indexedDB){
  const db=await openLocal(database);
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(romHash);
      tx.oncomplete=()=>resolve(req.result??null);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error??Error('Smart save read was aborted'));
    });
  }finally{db.close();}
}
export async function readVersionedNor(romHash,database=globalThis.indexedDB){
  if(typeof romHash!=='string'||!hashPattern.test(romHash))throw Error('Invalid Smart firmware digest.');
  const db=await openLocal(database);
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readonly'),store=tx.objectStore(STORE);
      const native=store.get(romHash), marker=store.get(nativeGenerationKey(romHash));
      tx.oncomplete=()=>{
        try{
          const row=native.result??null;
          nativeDeltaOf(romHash,row);
          resolve({native:row,nativeGeneration:readNativeGeneration(romHash,marker.result)});
        }catch(error){reject(error);}
      };
      tx.onabort=()=>reject(tx.error??Error('Smart save read was aborted'));
    });
  }finally{db.close();}
}
export async function writeNor(romHash,delta,database=globalThis.indexedDB,{expectedDelta,expectedGeneration,isCurrent=()=>true}={}){
  const checked=saveRecord(romHash,delta);
  const record={...checked,delta:new Uint8Array(checked.delta)};
  if(!(expectedDelta instanceof Uint8Array)||!isNativeGeneration(expectedGeneration))
    throw Error('Invalid Smart NOR revision.');
  const expected=new Uint8Array(expectedDelta);
  if(typeof isCurrent!=='function'||!isCurrent())return false;
  const db=await openLocal(database);
  try{
    if(!isCurrent())return false;
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
      const native=store.get(romHash),marker=store.get(nativeGenerationKey(romHash));
      let result=false,problem,closed=false,pending=2;
      const fail=error=>{problem=error;tx.abort();};
      const checkPending=()=>{
        try{if(!isCurrent()){closed=true;tx.abort();}}catch(e){fail(e);}
      };
      const ready=()=>{
        if(--pending)return;
        try{
          if(!isCurrent()||readNativeGeneration(romHash,marker.result)!==expectedGeneration||
             !sameNativeDelta(nativeDeltaOf(romHash,native.result),expected))return;
          const payload=record.delta.length?store.put(record):store.delete(romHash);
          const next=updateNativeGeneration(store,romHash);
          payload.onsuccess=next.request.onsuccess=checkPending;
          result={nativeGeneration:next.generation};
        }catch(e){fail(e);}
      };
      native.onsuccess=marker.onsuccess=ready;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>{if(closed&&!problem&&!tx.error)resolve(false);else reject(problem??tx.error??Error('Smart save write was aborted'));};
    });
  }finally{db.close();}
}
