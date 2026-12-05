// GPL-3.0-only. Dedicated local storage for compatibility save states, never firmware.
const DB='tama-all:mylab-compat:saves:v1', STORE='snapshots', INDEX='firmware';
export const ABI='mylab.compat.v1-a8810df71ff798e4-4db69d4095a479b4';
export const MAX_BYTES=16*1024*1024;
const idPattern=/^[0-9a-f-]{36}$/;
const hex64=/^[0-9a-f]{64}$/;
export const validIdentity=s=>typeof s==='string'&&s.startsWith(ABI+':')&&s.slice(ABI.length+1).split(':').length===2&&s.slice(ABI.length+1).split(':').every(x=>hex64.test(x));
export async function digest(bytes){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function db(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open(DB,1);
  r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'}).createIndex(INDEX,'identity');
  r.onerror=()=>reject(Error('storage'));r.onblocked=()=>reject(Error('storage'));
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result);};
 });
}
async function txn(mode,fn){
 const d=await db();
 try{return await new Promise((resolve,reject)=>{
  const tx=d.transaction(STORE,mode), store=tx.objectStore(STORE);
  let value, error;
  tx.oncomplete=()=>resolve(value);
  tx.onabort=()=>reject(error||Error('storage'));
  const set=v=>{value=v;};
  const stop=e=>{error=e;tx.abort();};
  try{fn(store,set,stop);}catch(e){stop(e);}
 });} finally{d.close();}
}
export async function inventory(identity){
 if(!validIdentity(identity))throw Error('identity');
 return txn('readonly',(s,set)=>{
  const entries=[];
  const r=s.index(INDEX).openCursor(identity);
  r.onsuccess=()=>{const c=r.result;
   if(!c){set(entries.sort((a,b)=>b.date-a.date));return;}
   const x=c.value;
   if(x.identity===identity&&idPattern.test(x.id)&&Number.isSafeInteger(x.date))entries.push({id:x.id,date:x.date});
   c.continue();
  };
 });
}
export async function addSave(identity,bytes){
 if(!validIdentity(identity)||!(bytes instanceof Uint8Array)||bytes.byteLength===0||bytes.byteLength>MAX_BYTES)throw Error('size');
 const hash=await digest(bytes);
 return txn('readwrite',(s,set,stop)=>{
  const n=s.index(INDEX).count(identity);
  n.onsuccess=()=>{
   if(n.result>=3){stop(Error('full'));return;}
   const total=s.count();
   total.onsuccess=()=>{
    if(total.result>=12){stop(Error('full'));return;}
    const id=crypto.randomUUID(), date=Date.now();
    const a=s.add({id,date,identity,hash,bytes});
    a.onsuccess=()=>set({id,date});
   };
  };
 });
}
export async function readSave(identity,id){
 if(!validIdentity(identity)||typeof id!=='string'||!idPattern.test(id))throw Error('identity');
 const x=await txn('readonly',(s,set)=>{const r=s.get(id);r.onsuccess=()=>set(r.result);});
 if(x?.identity!==identity||!(x.bytes instanceof Uint8Array)||!x.bytes.length||x.bytes.length>MAX_BYTES||!hex64.test(x.hash)||await digest(x.bytes)!==x.hash)throw Error('invalid');
 return x.bytes;
}
export async function deleteSave(identity,id){
 if(!validIdentity(identity)||typeof id!=='string'||!idPattern.test(id))throw Error('identity');
 return txn('readwrite',(s,set,stop)=>{
  const r=s.get(id);
  r.onsuccess=()=>{
   if(r.result?.identity!==identity){stop(Error('invalid'));return;}
   const d=s.delete(id);
   d.onsuccess=()=>set(true);
  };
 });
}
