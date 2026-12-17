// Existing Smart native save database, no destructive schema upgrade.
// Original firmware digest remains the native key. Namespaced RTC rows are
// invisible to the original player and stored in the same transaction.
import {validate} from './journal.mjs';
const DB='tama-all-smart-nor-v1', STORE='nor', ZERO=new Uint8Array(0);
const pref=hash=>'rtc:'+hash;
const saveKey=(hash,slot)=>'smart-state:'+slot+':'+hash;
const allowedSlot=slot=>slot==='manual'||slot==='before-load';
const sameBytes=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((x,i)=>x===b[i]);
function dbOpen(db){
 return new Promise((resolve,reject)=>{
  const q=db.open(DB,1);
  q.onupgradeneeded=()=>q.result.createObjectStore(STORE,{keyPath:'romHash'});
  q.onsuccess=()=>resolve(q.result);
  q.onerror=()=>reject(q.error||Error('Cannot open Smart saves'));
  q.onblocked=()=>reject(Error('Smart save database is blocked'));
 });
}
function transact(db,mode,hash,onPair){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),s=tx.objectStore(STORE);
  const native=s.get(hash), rtc=s.get(pref(hash));
  let done=0,value,thrown;
  const inspect=()=>{
   if(++done!==2)return;
   try{value=onPair(s,native.result??null,rtc.result?.data??null);}
   catch(e){thrown=e;tx.abort();}
  };
  native.onsuccess=rtc.onsuccess=inspect;
  tx.oncomplete=()=>resolve(value);
  tx.onabort=tx.onerror=()=>reject(thrown||tx.error||Error('Smart save transaction aborted'));
 });
}
export async function readPair(hash,{database=globalThis.indexedDB}={}){
 if(!/^[0-9a-f]{64}$/.test(hash))throw Error('Invalid original firmware hash');
 const db=await dbOpen(database);
 try{return await transact(db,'readonly',hash,(_s,native,rtc)=>({native,rtc}));}finally{db.close();}
}
export async function readSmartState(hash,slot,{database=globalThis.indexedDB}={}){
 if(!/^[0-9a-f]{64}$/.test(hash)||!allowedSlot(slot))throw Error('Invalid Smart save slot');
 const db=await dbOpen(database);
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(saveKey(hash,slot));
  tx.oncomplete=()=>resolve(r.result?.data??null);
  tx.onerror=tx.onabort=()=>reject(tx.error||Error('Smart save slot could not be read'));
 });}finally{db.close();}
}
export async function compareAndCommit({hash,expectedNative,expectedRev,next,replaceNative=false,alsoSaveSlot=null,preserveBeforeLoad=false},
 {database=globalThis.indexedDB}={}){
 validate(next);
 if(alsoSaveSlot!==null&&!allowedSlot(alsoSaveSlot))throw Error('Invalid Smart save slot');
 if(hash!==next.romHash||!(expectedNative instanceof Uint8Array)||
    !(expectedRev===null||(Number.isSafeInteger(expectedRev)&&expectedRev>=0))||
    (expectedRev!==null&&next.rev!==expectedRev+1))throw Error('Invalid Smart save commit');
 const db=await dbOpen(database);
 try{
  return await transact(db,'readwrite',hash,(s,native,rtc)=>{
   // A concurrent tab or the unchanged native-only player may have saved.
   // Never replace their state with stale replay data.
   if(!sameBytes(native?.delta??ZERO,expectedNative))return false;
   if((rtc?.rev??null)!==expectedRev)return false;
   if(rtc&&next.cursorMs<rtc.cursorMs)return false;
   if(preserveBeforeLoad){
    if(!rtc)return false;
    s.put({romHash:saveKey(hash,'before-load'),data:rtc});
   }
   s.put({romHash:pref(hash),data:next});
   if(alsoSaveSlot)s.put({romHash:saveKey(hash,alsoSaveSlot),data:next});
   if(replaceNative){
    if(next.delta.length)s.put({version:1,romHash:hash,delta:next.delta});
    else s.delete(hash);
   }
   return true;
  });
 }finally{db.close();}
}
