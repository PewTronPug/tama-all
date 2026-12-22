import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {compareAndCommit,readPair,readSmartState} from '../smart-local/rtc-store.mjs';
import {readNor,readVersionedNor,writeNor} from '../smart-local/local-nor-store.mjs';
import {anchor,commitReplay,reopen,replaceIfCurrent} from '../smart-local/journal.mjs';
import {openParadiseJournal} from '../paradise-resume-storage.mjs';
import {createOfflineClockJournal} from '../offline-clock-journal.mjs';
import {mainColorReplayBase,mainColorReplayStore} from '../color-normal-journal.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
const hash='4'.repeat(64),anchorId='7'.repeat(64);
const bytes=(...values)=>Uint8Array.of(...values);
async function writeLatest(delta,database){
 const pair=await readVersionedNor(hash,database);
 return writeNor(hash,delta,database,{expectedDelta:pair.native?.delta??bytes(),expectedGeneration:pair.nativeGeneration});
}

test('Smart pair saves exact reviewed RTC machine/delta to all three rows before DB open',async()=>{
 const database=new IDBFactory();
 const initial=anchor({romHash:hash,nativeBase:anchorId,wallMs:10,machine:bytes(1),delta:bytes(1,2,3,4,5)});
 assert(await compareAndCommit({hash,expectedNative:bytes(),expectedGeneration:null,expectedRev:null,next:initial,replaceNative:true},{database}));
 const previous=await readPair(hash,{database});
 const next=anchor({romHash:hash,nativeBase:anchorId,wallMs:11,machine:bytes(8),delta:bytes(9,8,7,6,5),rev:1});
 const task=compareAndCommit({hash,expectedNative:previous.native.delta,expectedGeneration:previous.nativeGeneration,expectedRev:0,next,replaceNative:true,alsoSaveSlot:'manual'},{database});
 previous.native.delta[0]=42;next.machine[0]=42;next.delta[0]=42;next.romHash='a'.repeat(64);next.rev=57;
 assert.match((await task).nativeGeneration,/^[0-9a-f-]{36}$/);
 const stored=await readPair(hash,{database});
 assert.deepEqual(stored.rtc.machine,bytes(8));assert.deepEqual(stored.rtc.delta,bytes(9,8,7,6,5));
 assert.deepEqual(stored.native.delta,bytes(9,8,7,6,5));assert.equal(stored.rtc.rev,1);assert.equal(stored.rtc.romHash,hash);
 assert.deepEqual(await readSmartState(hash,'manual',{database}),stored.rtc);
});

test('Smart legacy NOR defends Buffer alias across DB open',async()=>{
 const database=new IDBFactory(),delta=Buffer.from([1,2,3,4,5]);
 const pending=writeNor(hash,delta,database,{expectedDelta:bytes(),expectedGeneration:null});
 delta[0]=99;await pending;
 assert.deepEqual((await readNor(hash,database)).delta,bytes(1,2,3,4,5));
});

test('Smart RTC transitions and generic replacement own machine and receipt bytes',async()=>{
 const source=bytes(8), delta=bytes(1,2,3,4,5);
 const old=anchor({romHash:hash,nativeBase:anchorId,wallMs:10,machine:source,delta});
 source[0]=9;delta[0]=99;
 assert.deepEqual(old.machine,bytes(8));assert.deepEqual(old.delta,bytes(1,2,3,4,5));
 const target=reopen(old,20), machine=bytes(7);
 const next=commitReplay(target,{rev:target.rev,romHash:hash,startMs:10,ranMs:10,machine,delta:bytes()});
 machine[0]=99;assert.deepEqual(next.machine,bytes(7));
 let release,saved; const current=structuredClone(target);
 const pending=replaceIfCurrent({get:()=>new Promise(r=>{release=()=>r(current);}),put:r=>{saved=structuredClone(r);}},target,next);
 target.rev=99;next.machine[0]=99;
 release();assert(await pending);assert.deepEqual(saved.machine,bytes(7));
});

test('Paradise shadow stage takes exact captured bytes before queued IndexedDB read',async()=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:new IDBFactory()});
 try{
  const j=await openParadiseJournal('paradise:'+hash);
  try{
   const capture=Buffer.from([3,5,7]);
   const p=j.stage('base',15,capture);
   capture[0]=99;await p;
   assert.deepEqual((await j.read('base')).state,bytes(3,5,7));
  }finally{j.close();}
 }finally{if(descriptor)Object.defineProperty(globalThis,'indexedDB',descriptor);else delete globalThis.indexedDB;}
});

async function rootFixture(model='ps'){
 const i=new IDBFactory();
 const db=await new Promise((resolve,reject)=>{
  const req=i.open('generated',1);
  req.onupgradeneeded=()=>{for(const s of ['roms','saves','meta'])req.result.createObjectStore(s,{keyPath:'id'});};
  req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
 });
 const rom={id:model+':generated',model,hash,name:'Reviewed'};
 const saved={id:rom.id,model,romHash:hash,storageRevision:'reviewed-v1',capturedAt:10,state:bytes(1,2).buffer};
 await new Promise((resolve,reject)=>{
  const t=db.transaction(['roms','saves'],'readwrite');
  t.objectStore('roms').put(rom);t.objectStore('saves').put(saved);
  t.oncomplete=resolve;t.onabort=()=>reject(t.error);
 });
 const read=(name,id)=>new Promise((resolve,reject)=>{
  const req=db.transaction(name).objectStore(name).get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return {db,rom,saved,read};
}
test('offline stage and promotion capture ROM/seen identifiers and caller subarray',async()=>{
 const {db,rom,saved,read}=await rootFixture('fouru');
 try{
  const id=rom.id,j=createOfflineClockJournal(db,{rom,seen:saved,owns:()=>true});
  const cap=Buffer.from([0,3,7,0]).subarray(1,3);
  const task=j.stage(cap,15,null);
  cap[0]=99;rom.name='Unreviewed';rom.id='other';saved.storageRevision='rewritten';
  const staged=await task;
  assert.deepEqual(new Uint8Array(staged.state),bytes(3,7));
  const final=bytes(9,4), pending=j.finish(final,20,staged.revision);final[0]=99;
  const result=await pending;
  assert.equal(result.id,id);assert.equal(result.romName,'Reviewed');assert.deepEqual(new Uint8Array(result.state),bytes(9,4));
  assert.equal((await read('meta','offline-rtc-original:'+id)).storageRevision,'reviewed-v1');
  assert.equal(await read('meta','offline-rtc-progress:'+id),undefined);
 }finally{db.close();}
});

test('Color journal owns native/ROM snapshots and archived base authority during deferred writes',async()=>{
 const {db,rom,saved,read}=await rootFixture();
 try{
  const id=rom.id,replay=mainColorReplayBase(saved),initial=structuredClone(saved);
  const j=mainColorReplayStore(db,{rom,saved,owns:()=>true});
  new Uint8Array(saved.state)[0]=99;
  assert.deepEqual(replay.bytes,bytes(1,2));
  const cap=Buffer.from([4,5]),p=j.stage(null,replay,15,cap);
  cap[0]=99;replay.rev='retarget';rom.id='other';rom.name='other';saved.storageRevision='wrong';
  const staged=await p;
  assert.deepEqual(staged.bytes,bytes(4,5));assert.equal(staged.base,'reviewed-v1');
  assert.equal(await j.stage(null,{rev:'retarget',stamp:10},16,bytes(1)),null);
  const final=Buffer.from([8,9]),finish=j.put(null,mainColorReplayBase(initial),20,final);final[0]=99;
  const result=await finish;
  assert.deepEqual(result.bytes,bytes(8,9));assert.equal(result.mainRow.id,id);
  assert.equal(result.mainRow.romName,'Reviewed');
  assert.equal(await read('saves','color-rtc-journal:'+id),undefined);
 }finally{db.close();}
});

test('Smart native-only sampler does not overwrite a newer native delta from a competing writer',async()=>{
 const {openLiveNor}=await import('../smart-local/nor-live.mjs');
 const database=new IDBFactory(),size=16*1024*1024;
 const original=new Uint8Array(size);original.set(new TextEncoder().encode('GP-SPIF-HEADER--'));
 const nor=await openLiveNor(original,hash,h=>readVersionedNor(h,database),(h,d,options)=>writeNor(h,d,database,options));
 const memory={buffer:new ArrayBuffer(size+16)};
 const flash=new Uint8Array(memory.buffer,16,size);flash.set(nor.image);flash[0x1010]=8;
 const live={memory,web_flash_snapshot:()=>16,web_flash_revision:()=>1};
 assert.equal(await nor.sample(live,0),false);
 const competing=bytes(0x11,0x10,0,0,9);
 await writeLatest(competing,database);
 await assert.rejects(nor.sample(live,2),/changed in another tab/);
 assert.deepEqual((await readNor(hash,database)).delta,competing);
 assert.equal(await nor.sample(live,4),false);
 nor.close();
});

test('a closed NOR owner cannot clear a valid native save; matched empty delta still deletes',async()=>{
 const database=new IDBFactory(),prior=bytes(0x11,0x10,0,0,9);
 const {nativeGeneration}=await writeLatest(prior,database);
 let live=true;
 const pending=writeNor(hash,bytes(),database,{expectedDelta:prior,expectedGeneration:nativeGeneration,isCurrent:()=>live});
 live=false;
 assert.equal(await pending,false);
 assert.deepEqual((await readNor(hash,database)).delta,prior);
 assert.equal(await writeNor(hash,bytes(),database,{expectedDelta:bytes(0x12,0x10,0,0,9),expectedGeneration:nativeGeneration}),false);
 assert.deepEqual((await readNor(hash,database)).delta,prior);
 assert(await writeNor(hash,bytes(),database,{expectedDelta:prior,expectedGeneration:nativeGeneration}));
 assert.equal(await readNor(hash,database),null);
});

test('offline replay retains privately copied legacy source bytes while selection stays live',async()=>{
 const {db,rom,saved,read}=await rootFixture('p1');
 try{
  await new Promise((resolve,reject)=>{
   const t=db.transaction('saves','readwrite');const row={...saved};delete row.storageRevision;
   t.objectStore('saves').put(row);t.oncomplete=resolve;t.onabort=()=>reject(t.error);
  });
  delete saved.storageRevision;let live=true;
  const j=createOfflineClockJournal(db,{rom,seen:saved,owns:()=>live});
  new Uint8Array(saved.state)[0]=99;
  assert.equal((await j.stage(bytes(4),15,null)).revision,null);
  const finish=j.finish(bytes(8),20,null);live=false;
  assert.equal(await finish,null);
  assert.deepEqual(new Uint8Array((await read('saves',rom.id)).state),bytes(1,2));
  assert.equal(await read('meta','offline-rtc-original:'+rom.id),undefined);
 }finally{db.close();}
});
