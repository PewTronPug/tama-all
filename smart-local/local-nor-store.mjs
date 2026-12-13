import {saveRecord} from './nor-delta.mjs';

// Separate from the existing general save store. Smart stores only native NOR
// changes, never a firmware image or a warm machine state.
const DATABASE='tama-all-smart-nor-v1';
const STORE='nor';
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
export async function writeNor(romHash,delta,database=globalThis.indexedDB){
  const record=saveRecord(romHash,delta);
  const db=await openLocal(database);
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite');
      // Explicit empty deltas represent a native deletion/reset for this exact
      // imported image; transport failures must not be represented as empty.
      if(record.delta.length)tx.objectStore(STORE).put(record);
      else tx.objectStore(STORE).delete(romHash);
      tx.oncomplete=resolve;
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error??Error('Smart save write was aborted'));
    });
  }finally{db.close();}
}
