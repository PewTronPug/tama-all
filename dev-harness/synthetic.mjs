// Generated diagnostics only. No emulator, production DB, or unlock path.
import {findMeetsContent, makeMeetsWallpaper, planMeetsInstall, parseMeetsRecord} from '../meets-content.mjs';
import {getMeetsAccount, commitMeetsPoints} from '../meets-points.mjs';
import {writeCheckpoint, restoreMeetsCompanionCheckpoint} from '../shared-checkpoint.mjs';
import {isFouruClockCheckpoint} from '../fouru-clock-core.mjs';
import {isNormalColorCheckpoint} from '../color-normal-runtime.mjs';
export const SYNTHETIC_STAMP='SYNTHETIC TEST ONLY';
const metadata=[
 ['Fairy v057','a10b5d827123b5959e7af33b177f7324cd00685f6c955c7e6ad95557ca68fa10'],
 ['Magic v058','0be297694ea52d39bd96452ce352c1e78ae7db7e9df2035717211f663c0539d2']
];
const expect=(condition)=>{if(!condition)throw Error('Generated invariant failed');};
const rejected=async f=>{try{await f();}catch{return true;}return false;};
const view=row=>new Uint8Array(row.state);
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const diff=(a,b)=>{expect(a.length===b.length);return a.reduce((n,v,i)=>n+Number(v!==b[i]),0);};
function fixture(){
 const memory=new WebAssembly.Memory({initial:130});
 const ram=0x100,flashBase=0x2000;
 new Uint8Array(memory.buffer)[ram+0xc000]=42;
 new Uint8Array(memory.buffer)[flashBase+0x7fe000]=43;
 const core={care_profile:()=>0xf800c000};
 const api={memory,meets_sram_base:()=>ram,meets_flash_base:()=>flashBase};
 const {flash,state}=findMeetsContent(core,api);
 const account=()=>getMeetsAccount(core,api);
 account().set(100,99);state[0x70]=4;flash[0x7fe070]=5;
 const snapshot=()=>{
   const room=flash.subarray(0x6d0000,0x6d4000), a=new Uint8Array(0x80+0x4000+3);
   a.set(state);a.set(room,0x80);a.set(flash.subarray(0x7fe020,0x7fe022),0x4080);a[0x4082]=flash[0x7fe070];
   return a;
 };
 return {account,flash,state,snapshot};
}
function request(r){return new Promise((y,n)=>{r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error);r.onblocked=()=>n(Error('Disposable database blocked'));});}
function open(idb,name){const r=idb.open(name,1);r.onupgradeneeded=()=>['roms','saves','meta'].forEach(k=>r.result.createObjectStore(k,{keyPath:'id'}));return request(r);}
// Resolve only when the read transaction has finished, not merely its request.
// Closing immediately after onsuccess can temporarily block deleteDatabase.
const get=(db,name,id)=>new Promise((y,n)=>{const tx=db.transaction(name,'readonly'),req=tx.objectStore(name).get(id);tx.oncomplete=()=>y(req.result);tx.onabort=()=>n(tx.error??req.error);});
function removeDisposable(idb,name){return new Promise((y,n)=>{const req=idb.deleteDatabase(name);let done=false;const finish=(f,v)=>{if(done)return;done=true;clearTimeout(timer);f(v);};const timer=setTimeout(()=>finish(n,Error('Disposable database deletion did not complete.')),10000);req.onsuccess=()=>finish(y);req.onerror=()=>finish(n,req.error);req.onblocked=()=>{/* closed transactions may still be finishing; wait for success */};});}
function put(db,name,row){return new Promise((y,n)=>{const tx=db.transaction(name,'readwrite');tx.objectStore(name).put(row);tx.oncomplete=y;tx.onabort=()=>n(tx.error);});}

export async function runSyntheticDiagnostics({indexedDBImpl=globalThis.indexedDB}={}){
 if(!indexedDBImpl)throw Error(SYNTHETIC_STAMP+': IndexedDB unavailable.');
 const receipts=[];
 for(const [edition,hash] of metadata){
  const checks=[];
  const name='tama-all-dev-harness-synthetic-'+crypto.randomUUID();
  const rom={id:'synthetic-slot',model:'on',hash,name:'Generated metadata only'};
  let db;
  const mark=(check,extra={})=>checks.push({check,passed:true,stamp:SYNTHETIC_STAMP,...extra});
  try{
   db=await open(indexedDBImpl,name);
   await put(db,'roms',rom);
   const f=fixture(), before=f.snapshot();
   const marker=new TextEncoder();
   expect(!isFouruClockCheckpoint(before)&&!isNormalColorCheckpoint(before)&&
     !isFouruClockCheckpoint(marker.encode('CCP1'))&&!isNormalColorCheckpoint(marker.encode('4UQ1')));
   mark('foreign save markers rejected (header only)');
   const base=await writeCheckpoint(db,{rom,seen:null,state:before,capturedAt:1});expect(base);
   const rgba=new Uint8Array(128*128*4).fill(127);
   const record=makeMeetsWallpaper(rgba,'Synthetic only');
   const bad=record.bytes.slice();bad[bad.length-1]^=1;
   expect(await rejected(()=>parseMeetsRecord(bad)));mark('bad content checksum rejected');
   const plan=planMeetsInstall(f.flash,f.state,record);plan.apply();expect(diff(before,f.snapshot())>1);
   plan.rollback();expect(equal(before,f.snapshot()));plan.apply();
   const backupId='synthetic-baseline:'+rom.id;
   let edited;
   const points=await commitMeetsPoints({account:f.account,current:()=>true,
    backup:()=>put(db,'meta',{id:backupId,checkpoint:base}),amount:25,
    save:async()=>Boolean(edited=await writeCheckpoint(db,{rom,seen:base,state:f.snapshot(),capturedAt:2}))});
   expect(points.after===125&&f.account().flashPoints()===125);mark('existing content and points writers');
   db.close();db=await open(indexedDBImpl,name);
   const head=await get(db,'saves',rom.id),backup=(await get(db,'meta',backupId)).checkpoint;
   expect(equal(view(head),f.snapshot())&&equal(view(backup),before));mark('checkpoint survived reopen',{changedBytes:diff(before,view(head)),comparedBytes:before.length});
   const opts={rom,seen:head,backup,state:view(backup),capturedAt:3,isCurrent:()=>true};
   const otherHash=metadata.find(x=>x[1]!==hash)[1];
   for(const input of [{...opts,backup:{...backup,romHash:otherHash}},{...opts,rom:{...rom,hash:'ff'.repeat(32)}},{...opts,state:Uint8Array.from(view(backup).map((v,i)=>i===0?v^1:v))}])
     expect(await rejected(()=>restoreMeetsCompanionCheckpoint(db,input)));
   expect(await restoreMeetsCompanionCheckpoint(db,{...opts,isCurrent:()=>false})===null);mark('wrong edition, unknown variant, altered bytes, cancel');
   const abort=new AbortController();
   const aborting=writeCheckpoint(db,{rom,seen:head,state:before,capturedAt:3,signal:abort.signal,isCurrent:()=>{abort.abort();return false;}});
   expect(await rejected(()=>aborting));expect(equal(view(await get(db,'saves',rom.id)),view(head)));mark('mid-transaction abort preserves bytes');
   const race=await writeCheckpoint(db,{rom,seen:head,state:f.snapshot(),capturedAt:3});expect(race);
   expect(await restoreMeetsCompanionCheckpoint(db,{...opts,capturedAt:4})===null);
   const pointer='meets-studio-rollback-safety:'+rom.id;
   expect(!(await get(db,'meta',pointer)));mark('stale revision writes no safety record');
   const restored=await restoreMeetsCompanionCheckpoint(db,{...opts,seen:race,capturedAt:4});expect(restored);
   const first=(await get(db,'meta',pointer)).latestKey;
   expect(equal(view((await get(db,'meta',first)).checkpoint),view(race)));mark('displaced backup and exact diff',{changedBytes:diff(view(race),view(restored)),remainingDiff:diff(before,view(restored))});
   expect(equal(view(restored),before));
   expect(await restoreMeetsCompanionCheckpoint(db,{...opts,seen:restored,capturedAt:5}));
   const second=(await get(db,'meta',pointer)).latestKey;
   db.close();db=await open(indexedDBImpl,name);
   expect(first!==second&&equal(view((await get(db,'meta',first)).checkpoint),view(race))&&equal(view((await get(db,'meta',second)).checkpoint),before)&&equal(view(await get(db,'saves',rom.id)),before));
   mark('prior and latest safety copies survive reopen');
  }catch(error){checks.push({stamp:SYNTHETIC_STAMP,check:'diagnostic stopped',passed:false,error:String(error?.message??error)});}
  finally{db?.close();try{await removeDisposable(indexedDBImpl,name);mark('disposable storage removed');}catch{checks.push({stamp:SYNTHETIC_STAMP,check:'disposable storage cleanup failed',passed:false});}}
  receipts.push({stamp:SYNTHETIC_STAMP,edition,source:'generated metadata and bytes',unlocks:false,passed:checks.every(x=>x.passed),checks});
 }
 return receipts;
}
