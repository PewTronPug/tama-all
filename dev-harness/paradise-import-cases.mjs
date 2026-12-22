// SYNTHETIC TEST ONLY: the actual storage transaction, no stock guest.
import {importParadiseCheckpoint} from '../shared-checkpoint.mjs';
const open=(idb,n)=>new Promise((r,j)=>{const q=idb.open(n,1);q.onupgradeneeded=()=>['saves','roms'].forEach(k=>q.result.createObjectStore(k,{keyPath:'id'}));q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);});
const put=(db,k,v)=>new Promise((r,j)=>{const t=db.transaction(k,'readwrite');t.objectStore(k).put(v);t.oncomplete=r;t.onabort=()=>j(t.error)});
const get=(db,k,id)=>new Promise((r,j)=>{const q=db.transaction(k).objectStore(k).get(id);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);});
const all=db=>new Promise((r,j)=>{const q=db.transaction('saves').objectStore('saves').getAll();q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);});
const check=(x,m)=>{if(!x)throw Error(m)};
export async function runParadiseImportCases(idb){
 const name='generated-paradise-import:'+crypto.randomUUID(),rom={id:'paradise:generated',model:'paradise',hash:'1'.repeat(64),name:'generated'},other={...rom,id:'paradise:peer'},cases=[];
 let db=await open(idb,name),peer=await open(idb,name);
 let baseline={id:rom.id,model:rom.model,romHash:rom.hash,storageRevision:'base',capturedAt:123,meta:{note:'kept'},state:Uint8Array.of(1).buffer};
 try{
  await put(db,'roms',rom);await put(db,'roms',other);await put(db,'saves',baseline);await put(db,'saves',{...baseline,id:other.id});
  const changed={...baseline,storageRevision:'newer',state:Uint8Array.of(2).buffer};
  await put(peer,'saves',changed);
  check(await importParadiseCheckpoint(db,{rom,seen:baseline,state:Uint8Array.of(3),isCurrent:()=>true})===null,'stale import');check((await all(db)).length===2,'stale wrote backup');cases.push('cross-tab stale CAS');
  const caller={...rom},seen={...changed},bytes=Uint8Array.of(4,5,6),op=importParadiseCheckpoint(db,{rom:caller,seen,state:bytes.subarray(1,2),isCurrent:()=>true});
  caller.id=other.id;seen.storageRevision='stale';bytes.fill(9);
  const saved=await op;check(saved&&new Uint8Array(saved.state)[0]===5&&!('capturedAt'in saved)&&saved.meta.note==='kept','owned import');check((await get(peer,'saves',other.id)).storageRevision==='base','other slot altered');cases.push('owned input and scope');
  const pointer=await get(db,'saves','paradise-import-original-latest:'+rom.id),copy=await get(db,'saves',pointer.backupId);
  check(copy.originalId===rom.id&&copy.capturedAt===123&&new Uint8Array(copy.state)[0]===2,'exact displaced backup');cases.push('backup exact and preserves prior anchor');
  let calls=0;let rejected=false;
  try{await importParadiseCheckpoint(db,{rom,seen:saved,state:Uint8Array.of(7),isCurrent:()=>++calls===1});}catch{rejected=true;}
  check(rejected&&(await all(db)).length===4&&(await get(db,'saves',rom.id)).storageRevision===saved.storageRevision,'late close did not abort atomically');cases.push('late owner change aborts all writes');
  db.close();db=await open(idb,name);check(new Uint8Array((await get(db,'saves',rom.id)).state)[0]===5&&(await get(db,'saves',pointer.backupId)).storageRevision==='newer','cold reopen');cases.push('cold-reopen stored import and retained backup');
  const rollback=await importParadiseCheckpoint(db,{rom,seen:saved,state:new Uint8Array(copy.state),isCurrent:()=>true});check(new Uint8Array(rollback.state)[0]===2,'return to prior snapshot');cases.push('prior payload reimport restores bytes');
  return {stamp:'SYNTHETIC TEST ONLY',cases,verifiedInGame:false,unlocks:false};
 }finally{db.close();peer.close();await new Promise((r,j)=>{const q=idb.deleteDatabase(name);q.onsuccess=r;q.onerror=()=>j(q.error);q.onblocked=()=>j(Error('cleanup blocked'));});}
}
