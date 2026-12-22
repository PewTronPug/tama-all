import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {commitPixSession,updatePixSaveMetadata} from '../tests/pix/pix-save-writes.mjs';
import {stagePixReplayJournal,finalizePixReplayJournal} from '../tests/pix/pix-clock-commit.mjs';
import {stagePixClock} from '../tests/pix/pix-clock-stage.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
const b=(...values)=>Uint8Array.of(...values);
async function fixture(){
 const db=await new Promise((resolve,reject)=>{
  const r=new IDBFactory().open('generated',1);
  r.onupgradeneeded=()=>{for(const k of ['roms','saves','meta'])r.result.createObjectStore(k,{keyPath:'id'});};
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 const models=['pix','pixparty'].map(model=>({model,id:model+':generated',romHash:model+'-generated-hash',romName:model}));
 const [pix,party]=models;
 const saved=identity=>({...identity,state:b(13,14).buffer,updated:1,pixStorageRevision:identity.model+'-r1',pixClockThrough:10});
 const put=(name,val)=>new Promise((resolve,reject)=>{
  const tx=db.transaction(name,'readwrite');tx.objectStore(name).put(val);
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
 });
 const read=(name,id)=>new Promise((resolve,reject)=>{
  const r=db.transaction(name).objectStore(name).get(id);
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 for(const m of models){await put('roms',{id:m.id,hash:m.romHash,model:m.model});await put('saves',saved(m));}
 return {db,pix,party,saved,put,read};
}
const replay=scope=>({...scope,revision:scope.model+'-r1',initial:10});
const shadowId=scope=>scope.model+'-rtc-shadow:v1:'+scope.id;
const originalId=scope=>scope.model+'-original:'+scope.id;
for(const model of ['pix','pixparty']){
 test(model+' session owns legacy CAS bytes, next save and form metadata before IDB work',async()=>{
  const f=await fixture();try{
   const selected=model==='pix'?f.pix:f.party;
   const legacy={...f.saved(selected)};delete legacy.pixStorageRevision;
   await f.put('saves',legacy);
   const seen=structuredClone(legacy),state=Buffer.from([0,3,5,0]).subarray(1,3),metadata={nested:[17]};
   const pending=commitPixSession(f.db,{...selected,seen,state,metadata,capturedAt:15});
   new Uint8Array(seen.state)[0]=99;state[0]=99;metadata.nested[0]=99;
   const written=await pending;
   assert(written);assert.deepEqual(new Uint8Array(written.state),b(3,5));assert.deepEqual(written.meta,{nested:[17]});
   assert.deepEqual(await f.read('saves',selected.id),written);
  }finally{f.db.close();}
 });
}
test('mutable stale seen token cannot authorize normal/Party writes',async()=>{
 const f=await fixture();try{
  const seen={...f.saved(f.party),pixStorageRevision:'stale'};const pending=commitPixSession(f.db,{...f.party,seen,state:b(9)});
  seen.pixStorageRevision='pixparty-r1';assert.equal(await pending,null);
  assert.deepEqual(await f.read('saves',f.party.id),f.saved(f.party));
 }finally{f.db.close();}
});
test('RTC chunk owns bytes; finalization cannot redirect backup/shadow to the other model',async()=>{
 const f=await fixture();try{
  const state=Buffer.from([0,11,12]).subarray(1);
  const pending=stagePixReplayJournal(f.db,{...replay(f.pix),from:10,through:15,prior:null,state});
  state[0]=77;const head=await pending;
  assert.deepEqual(new Uint8Array((await f.read('meta',shadowId(f.pix))).state),b(11,12));
  const partyHead=await stagePixReplayJournal(f.db,{...replay(f.party),from:10,through:15,prior:null,state:b(8)});
  const args={...replay(f.pix),prior:head.version,through:15};
  const final=finalizePixReplayJournal(f.db,args);
  args.id=f.party.id;args.model=f.party.model;
  assert.equal((await final).through,15);
  assert.deepEqual(new Uint8Array((await f.read('meta',originalId(f.pix))).state),b(13,14));
  assert.equal(await f.read('meta',shadowId(f.pix)),undefined);
  assert.equal(await f.read('meta',originalId(f.party)),undefined);
  assert.equal((await f.read('meta',shadowId(f.party))).version,partyHead.version);
 }finally{f.db.close();}
});
test('RTC stage opens the exact DB-owned playable source, not caller-mutated state after await',async()=>{
 const f=await fixture();try{
  const row=f.saved(f.pix);let restored;
  const opening=stagePixClock({db:f.db,row,...f.pix,through:15,createCandidate:async()=>({
   replayClock:async({state,from,through})=>{restored=state;return {state:b(22),from,through,wakes:0};},free(){}
  })});
  new Uint8Array(row.state)[0]=99;
  const result=await opening;assert.equal(result.checkpoint.through,15);
  assert.deepEqual(restored,b(13,14));
 }finally{f.db.close();}
});
test('metadata owns nested input, then stale metadata revision/refused ownership cannot overwrite',async()=>{
 const f=await fixture();try{
  const seen=f.saved(f.pix),metadata={nested:[42]};
  const pending=updatePixSaveMetadata(f.db,{...f.pix,seen,metadata});
  metadata.nested[0]=99;
  const receipt=await pending;assert.equal(receipt.revision,'pix-r1');
  const saved=await f.read('saves',f.pix.id);assert.deepEqual(saved.meta,{nested:[42]});
  assert.equal(saved.pixClockThrough,10);
  assert.equal(await updatePixSaveMetadata(f.db,{...f.pix,seen,metadata:{nested:[24]}}),null);
  let live=true;
  const closed=updatePixSaveMetadata(f.db,{...f.pix,seen:saved,metadata:{nested:[11]},isCurrent:()=>live});
  live=false;assert.equal(await closed,null);
  assert.deepEqual(await f.read('saves',f.pix.id),saved);
 }finally{f.db.close();}
});

test('interrupted Pix Party promotion rolls back backup/save/delete while preserving staged progress',async()=>{
 const f=await fixture();try{
  const job=await stagePixReplayJournal(f.db,{...replay(f.party),from:10,through:15,prior:null,state:b(74)});
  let checks=0;
  const result=await finalizePixReplayJournal(f.db,{...replay(f.party),prior:job.version,through:15,owns:()=>++checks<3});
  assert.equal(result,null);assert.deepEqual(await f.read('saves',f.party.id),f.saved(f.party));
  assert.equal(await f.read('meta',originalId(f.party)),undefined);
  assert.equal((await f.read('meta',shadowId(f.party))).version,job.version);
 }finally{f.db.close();}
});
test('competing metadata attempts have one winner; later game save carries current metadata token and values',async()=>{
 const f=await fixture();try{
  const seen=f.saved(f.party);
  const pending=Promise.all([
   updatePixSaveMetadata(f.db,{...f.party,seen,metadata:{points:3}}),
   updatePixSaveMetadata(f.db,{...f.party,seen,metadata:{points:5}})
  ]);
  const receipt=(await pending).filter(Boolean);assert.equal(receipt.length,1);
  const edited=await f.read('saves',f.party.id);assert.equal(edited.pixMetadataRevision,receipt[0].metadataRevision);
  const snapshot=await commitPixSession(f.db,{...f.party,seen,state:b(81),metadata:{points:99},capturedAt:15});
  assert.equal(snapshot.pixMetadataRevision,receipt[0].metadataRevision);
  assert.deepEqual(snapshot.meta,edited.meta);assert.equal(snapshot.pixClockThrough,15);
 }finally{f.db.close();}
});

test('standalone Pix export handler binds exact selected filename and discards late cross-slot data',async()=>{
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 const app=readFileSync(new URL('../tests/pix/app.js',import.meta.url),'utf8');
 const handler=app.split("$('#exportSave').onclick = async () => {")[1].split("$('#importSave').onclick")[0];
 let release,offered=[];
 const nodes={};
 const env={Blob,ArrayBuffer,$:id=>nodes[id]??=( {} ),getSave:tok=>new Promise(resolve=>{release=()=>resolve({...tok,romHash:tok.hash,state:b(24).buffer});}),
  download:(blob,name)=>offered.push({blob,name}),toast:()=>{},model:'pix',activeRom:{id:'A',hash:'p',model:'pix',name:'Reviewed'}};
 runInNewContext("$('#exportSave').onclick = async () => {"+handler,env);
 let pending=nodes['#exportSave'].onclick();
 env.activeRom={id:'B',hash:'q',model:'pix',name:'Other'};release();await pending;
 assert.deepEqual(offered,[]);
 env.activeRom={id:'A',hash:'p',model:'pix',name:'Reviewed'};
 pending=nodes['#exportSave'].onclick();env.activeRom.name='Modified';release();await pending;
 assert.equal(offered[0].name,'Reviewed.ppsave');assert.deepEqual(new Uint8Array(await offered[0].blob.arrayBuffer()),b(24));
});
test('standalone Pix notes UI cannot overwrite notes changed after it rendered the review',async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const app=readFileSync(new URL('../tests/pix/app.js',import.meta.url),'utf8');
 const declarations=app.slice(app.indexOf('let pixNotesEpoch'),app.indexOf('function renderActive()'));
 const ui=app.slice(app.indexOf('async function refreshPixNotes()'),app.indexOf("$('#exportSave').onclick"));
 const f=await fixture();
 try{
  const nodes={'#notesPanel':{open:true,addEventListener(){}},'#points':{},'#character':{}},toasts=[];
  const env={model:'pix',core:null,pixWriteQuarantine:null,pixWriteEpoch:0,activeRom:{...f.pix,hash:f.pix.romHash},$:id=>nodes[id]??=( {} ),
   isPix:m=>m==='pix'||m==='pixparty',saveState(){},db:Promise.resolve(f.db),
   getSave:({id})=>f.read('saves',id),toast:message=>toasts.push(message),updatePixSaveMetadata};
  runInNewContext(declarations+ui,env);
  await env.refreshPixNotes();
  assert.equal(nodes['#points'].value,'0');
  nodes['#points'].value='90';
  const previous=await f.read('saves',f.pix.id);
  await updatePixSaveMetadata(f.db,{...f.pix,seen:previous,metadata:{points:21}});
  await nodes['#saveMeta'].onclick();
  assert.match(toasts.at(-1),/Review the latest notes/);
  assert.deepEqual((await f.read('saves',f.pix.id)).meta,{points:21});
  assert.equal((await f.read('saves',f.pix.id)).pixClockThrough,10);
 }finally{f.db.close();}
});

test('standalone Pix and Party import keep the pre-file CAS baseline and fail closed on pane changes',async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const app=readFileSync(new URL('../tests/pix/app.js',import.meta.url),'utf8');
 const start=app.indexOf('const saveImportLocked=');
 const handler=app.slice(start,app.indexOf('function download',start));
 for(const which of ['pix','pixparty']){
  const f=await fixture();
  try{
   const slot=which==='pix'?f.pix:f.party,other=which==='pix'?f.party:f.pix;
   const nodes={'#workspace':{hidden:false}},messages=[],events=[];
   let release,started;
   const env={ArrayBuffer,Uint8Array,Worker:function(){},window:{TamaKidsRoute:{}},KIDS_PLAY:null,model:which,core:null,pixWriteQuarantine:null,pixWriteEpoch:0,launchPending:false,
    activeRom:{...slot,hash:slot.romHash,name:'reviewed',rom:b(1).buffer},
    $:id=>nodes[id]??={},db:Promise.resolve(f.db),MODELS:{pix:{id:14},pixparty:{id:15}},
    isPix:m=>m==='pix'||m==='pixparty',toast:m=>messages.push(m),
    getSave:async selected=>{events.push('review');return f.read('saves',selected.id);},
    createPixWorkerCore:async(_data,{modelId})=>({restore(){events.push('restore:'+modelId);},free(){}}),
    commitPixSession
   };
   runInNewContext(handler,env);
   const importEvent=()=>{
    const ready=new Promise(r=>started=r);
    const arrayBuffer=()=>{events.push('file');return new Promise(r=>{release=()=>r(b(71).buffer);started();});};
    return {ready,task:nodes['#saveFile'].onchange({target:{files:[{arrayBuffer}],value:'file'}})};
   };
   let p=importEvent();await p.ready;
   assert.deepEqual(events,['review','file']);
   const newer=await commitPixSession(f.db,{...slot,seen:f.saved(slot),state:b(92),capturedAt:20});
   release();await p.task;
   assert.match(messages.at(-1),/Checkpoint changed/);
   assert.deepEqual(await f.read('saves',slot.id),newer);
   assert.equal(await f.read('meta',originalId(slot)),undefined);
   assert.deepEqual(await f.read('saves',other.id),f.saved(other));
   p=importEvent();await p.ready;
   nodes['#workspace'].hidden=true;release();await p.task;
   assert.equal(events.filter(x=>x.startsWith('restore:')).length,1);
   assert.deepEqual(await f.read('saves',slot.id),newer);
  }finally{f.db.close();}
 }
});

test('explicit Pix imports keep every displaced snapshot atomically without changing original backup',async()=>{
 const {pixImportBackupPointer}=await import('../tests/pix/pix-save-writes.mjs');
 for(const which of ['pix','pixparty']){
  const f=await fixture();
  try{
   const slot=which==='pix'?f.pix:f.party,peer=which==='pix'?f.party:f.pix;
   const getPointer=()=>f.read('meta',pixImportBackupPointer(which,slot.id));
   const replace=(seen,state,options={})=>commitPixSession(f.db,{...slot,seen,state,preserveOriginal:true,preserveDisplaced:true,...options});
   const first=await replace(f.saved(slot),b(71)),firstPointer=await getPointer();
   assert.deepEqual((await f.read('meta',firstPointer.backupId)).checkpoint,f.saved(slot));
   const second=await replace(first,b(72)),secondPointer=await getPointer();
   assert.notEqual(secondPointer.backupId,firstPointer.backupId);
   assert.deepEqual((await f.read('meta',secondPointer.backupId)).checkpoint,first);
   assert.deepEqual((await f.read('meta',firstPointer.backupId)).checkpoint,f.saved(slot));
   assert.deepEqual(new Uint8Array((await f.read('meta',originalId(slot))).state),b(13,14));
   assert.equal(second.pixClockThrough,undefined);
   let checks=0;
   assert.equal(await replace(second,b(73),{isCurrent:()=>++checks<4}),null);
   assert.deepEqual(await getPointer(),secondPointer);
   assert.deepEqual(await f.read('saves',slot.id),second);
   assert.equal(await f.read('meta',pixImportBackupPointer(peer.model,peer.id)),undefined);
   assert.deepEqual(await f.read('saves',peer.id),f.saved(peer));
  }finally{f.db.close();}
 }
});
