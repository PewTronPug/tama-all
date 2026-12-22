// Private disposable generated-only database. No shelf, keys or retail saves.
import {openGeneratedParadiseColdFixture} from './paradise-full-generated-guest.mjs';
export const GENERATED_COLD_DB='tama-generated-paradise-cold-fixture-v1';
const STORE='fixture',KEY='pair';
const done=tx=>new Promise((resolve,reject)=>{
 tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error??Error('Generated cold transaction aborted.'));
});
const ask=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
const hash=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a instanceof Uint8Array&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const pairSame=(a,b)=>Array.isArray(a)&&a.length===2&&same(a[0],b[0])&&same(a[1],b[1]);
export async function openGeneratedParadiseColdLedger(options={}){
 const fixture=await openGeneratedParadiseColdFixture(options);
 const baseline=fixture.snapshot('baseline'),exchanged=fixture.snapshot('exchanged');
 const wipe=()=>{[...baseline,...exchanged].forEach(raw=>raw.fill(0));fixture.close();};
 let db;
 try{
  const req=indexedDB.open(GENERATED_COLD_DB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  db=await ask(req);
 }catch(e){wipe();throw e;}
 let active=true;const writes=new Map();
 const assertActive=()=>{if(!active)throw Error('Generated cold ledger closed.');};
 const validate=r=>{
  if(!r||r.stamp!=='SYNTHETIC TEST ONLY'||!pairSame(r.baseline,baseline))throw Error('Generated baseline mismatch.');
  if(r.revision===1&&r.phase==='baseline'&&r.exchanged===null&&r.displaced===null)return;
  if(!pairSame(r.exchanged,exchanged))throw Error('Generated exchanged checkpoint mismatch.');
  if(r.revision===2&&r.phase==='exchanged'&&r.displaced===null)return;
  if(r.revision===3&&r.phase==='baseline'&&pairSame(r.displaced,exchanged))return;
  throw Error('Generated cold ledger phase/revision mismatch.');
 };
 const receipt=async(stage,pair)=>{
  const guests=fixture.restore(stage,pair);
  try{return await Promise.all(guests.map(async(g,i)=>({native:g.inspect(),checkpointSha256:await hash(pair[i]),lcdSha256:await hash(g.lcd())})));}
  finally{guests.forEach(g=>g.free());}
 };
 return Object.freeze({
  async read(){
   assertActive();const tx=db.transaction(STORE,'readonly'),completion=done(tx);
   const r=await ask(tx.objectStore(STORE).get(KEY));await completion;assertActive();
   if(r===undefined)return null;
   validate(r);const current=r.phase==='baseline'?r.baseline:r.exchanged;
   return {stamp:r.stamp,revision:r.revision,phase:r.phase,current:await receipt(r.phase,current),displaced:r.displaced?await receipt('exchanged',r.displaced):null,stockVerified:false,unlocks:false};
  },
  async advance(expectedRevision,operation,interrupt=false){
   assertActive();
   if(!Number.isInteger(expectedRevision)||expectedRevision<0||expectedRevision>2||
      !['initialize','exchange','rollback'].includes(operation)||typeof interrupt!=='boolean')throw Error('Invalid generated cold transition.');
   const tx=db.transaction(STORE,'readwrite'),completion=done(tx);completion.catch(()=>{});
   let cancel;const cancelled=new Promise((_,reject)=>{cancel=()=>reject(Error('Generated cold ledger closed.'));});cancelled.catch(()=>{});writes.set(tx,cancel);
   const wait=promise=>Promise.race([promise,cancelled]);
   try{
    const store=tx.objectStore(STORE),old=await wait(ask(store.get(KEY)));assertActive();
    if(old!==undefined)validate(old);
    if((old?.revision??0)!==expectedRevision)throw Error('Stale generated cold ledger revision.');
    let next;
    if(expectedRevision===0&&operation==='initialize')next={stamp:'SYNTHETIC TEST ONLY',revision:1,phase:'baseline',baseline,exchanged:null,displaced:null};
    else if(expectedRevision===1&&operation==='exchange')next={...old,revision:2,phase:'exchanged',exchanged};
    else if(expectedRevision===2&&operation==='rollback')next={...old,revision:3,phase:'baseline',displaced:old.exchanged};
    else throw Error('Generated cold transition out of sequence.');
    validate(next);
    await wait(ask(store.put(next,KEY)));
    if(interrupt)tx.abort();
    await wait(completion);return next.revision;
   }catch(e){try{tx.abort();}catch{} if(active)await wait(completion).catch(()=>{});throw e;}
   finally{writes.delete(tx);}
  },
  close(){if(active){active=false;for(const [tx,cancel] of writes){cancel();try{tx.abort();}catch{}}db.close();wipe();}}
 });
}
