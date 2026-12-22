import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {compareAndCommit,readPair,readSmartState} from '../smart-local/rtc-store.mjs';
import {nativeGenerationKey,readNor,readVersionedNor,writeNor} from '../smart-local/local-nor-store.mjs';
import {anchor,reopen} from '../smart-local/journal.mjs';
const {IDBFactory,IDBObjectStore}=createRequire(import.meta.url)('fake-indexeddb');
const hash='4'.repeat(64),nativeBase='a'.repeat(64);
const empty=new Uint8Array(0), d=x=>Uint8Array.of(0x10,0x10,0,0,x);
const machine=Uint8Array.of(1);
const nor=(db,seen,delta,options={})=>writeNor(hash,delta,db,{expectedDelta:seen.native?.delta??empty,
 expectedGeneration:seen.nativeGeneration,...options});
const rtc=(db,seen,next,replaceNative=false,options={})=>compareAndCommit({hash,expectedNative:seen.native?.delta??empty,
 expectedGeneration:seen.nativeGeneration,expectedRev:seen.rtc?.rev??null,next,replaceNative,...options},{database:db});
const pair=db=>readPair(hash,{database:db});
const raw=async(database,action)=>{
 const db=await new Promise((resolve,reject)=>{
  const req=database.open('tama-all-smart-nor-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('nor',{keyPath:'romHash'});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 try{await new Promise((resolve,reject)=>{
  const tx=db.transaction('nor','readwrite');action(tx.objectStore('nor'));
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
 });}finally{db.close();}
};
const initial=delta=>anchor({romHash:hash,nativeBase,wallMs:100,machine,delta});
test('migration of raw legacy rows: implicit null, normal reads unchanged, missing expected token cannot write',async()=>{
 const db=new IDBFactory();
 await raw(db,s=>s.put({romHash:hash,delta:d(8)})); // Old rows may lack version.
 assert.deepEqual(await readNor(hash,db),{romHash:hash,delta:d(8)});
 const start=await readVersionedNor(hash,db);
 assert.equal(start.nativeGeneration,null);
 await assert.rejects(writeNor(hash,d(9),db,{expectedDelta:d(8)}),/Invalid Smart NOR revision/);
 assert.deepEqual(await pair(db),{...start,rtc:null});
 const committed=await nor(db,start,d(9));
 assert.match(committed.nativeGeneration,/^[0-9a-f-]{36}$/);
 assert.deepEqual(await readNor(hash,db),{romHash:hash,version:1,delta:d(9)});
});
test('current native writers reject stale byte-identical ABA and preserve tombstones through empty deletion',async()=>{
 const db=new IDBFactory();
 const emptyBefore=await readVersionedNor(hash,db);
 await nor(db,emptyBefore,d(1));
 const sawA=await readVersionedNor(hash,db);
 const result=await nor(db,sawA,d(1));
 assert.notEqual(result.nativeGeneration,sawA.nativeGeneration);
 assert.equal(await nor(db,sawA,d(7)),false); // byte-identical newer commit
 await nor(db,await readVersionedNor(hash,db),d(2));
 await nor(db,await readVersionedNor(hash,db),d(1));
 assert.equal(await nor(db,sawA,d(7)),false); // literal A -> B -> A
 const beforeDelete=await readVersionedNor(hash,db);
 const deleted=await nor(db,beforeDelete,empty);
 assert.equal(await readNor(hash,db),null); // ordinary legacy API still sees missing delta
 assert.equal((await pair(db)).nativeGeneration,deleted.nativeGeneration);
 assert.equal(await nor(db,emptyBefore,d(7)),false); // absent -> write -> absent
 await nor(db,await readVersionedNor(hash,db),d(1));
 assert.equal(await nor(db,beforeDelete,d(7)),false); // delete -> same bytes recreated
 assert.deepEqual((await pair(db)).native.delta,d(1));
});
test('RTC and native-only CAS fail each other’s stale heads; only native writes advance generation',async()=>{
 const db=new IDBFactory();
 const start=await pair(db);assert.equal(start.nativeGeneration,null);
 const progress=await rtc(db,start,initial(d(1)));
 assert.equal(progress.nativeGeneration,null);
 const head=await pair(db);
 const first=await rtc(db,head,reopen(head.rtc,100),true,{alsoSaveSlot:'manual'});
 assert.equal(await nor(db,head,d(9)),false);
 const manual=await readSmartState(hash,'manual',{database:db});
 assert.equal(manual.nativeGeneration,first.nativeGeneration);
 const one=await pair(db);
 assert.equal(one.rtc.nativeGeneration,one.nativeGeneration);
 const slow=await rtc(db,one,reopen(one.rtc,101));
 const two=await pair(db);
 assert.equal(two.nativeGeneration,one.nativeGeneration);assert.equal(slow.nativeGeneration,one.nativeGeneration);
 assert.equal(two.rtc.rev,one.rtc.rev+1);
 await nor(db,two,d(1)); // Native-only identical re-save invalidates old warm head.
 const newer=await pair(db);
 assert.notEqual(newer.rtc.nativeGeneration,newer.nativeGeneration);
 assert.equal(await rtc(db,two,reopen(two.rtc,102),true),false);
 assert.deepEqual(await pair(db),newer);
});
test('malformed marker fails closed for both paths and does not damage legacy read data',async()=>{
 const db=new IDBFactory();
 const start=await pair(db);
 await raw(db,s=>{s.put({romHash:hash,version:1,delta:d(8)});s.put({romHash:nativeGenerationKey(hash),version:1,generation:'bad'});});
 await assert.rejects(readVersionedNor(hash,db),/Invalid Smart native save generation/);
 await assert.rejects(pair(db),/Invalid Smart native save generation/);
 await assert.rejects(nor(db,start,d(2)),/Invalid Smart native save generation/);
 await assert.rejects(rtc(db,start,initial(d(2)),true),/Invalid Smart native save generation/);
 assert.deepEqual(await readNor(hash,db),{romHash:hash,version:1,delta:d(8)});
});
test('forced marker failure rolls back native delta, RTC row and manual slot atomically',async()=>{
 const db=new IDBFactory(),before=await pair(db);
 const put=IDBObjectStore.prototype.put;
 IDBObjectStore.prototype.put=function(row,...args){
  if(row?.romHash===nativeGenerationKey(hash))throw Error('Generated marker failure');
  return put.call(this,row,...args);
 };
 try{
  await assert.rejects(nor(db,before,d(3)),/Generated marker failure/);
  await assert.rejects(rtc(db,before,initial(d(3)),true,{alsoSaveSlot:'manual'}),/Generated marker failure/);
 }finally{IDBObjectStore.prototype.put=put;}
 assert.deepEqual(await pair(db),before);
 assert.equal(await readSmartState(hash,'manual',{database:db}),null);
});
test('closing on a pending write rolls back the moved generation too',async()=>{
 const db=new IDBFactory(),before=await pair(db);let probes=0;
 const result=await nor(db,before,d(4),{isCurrent:()=>++probes<4});
 assert.equal(result,false);assert.deepEqual(await pair(db),before);
});

test('native sampler adopts its own generation for the second periodic write',async()=>{
 const {openLiveNor}=await import('../smart-local/nor-live.mjs');
 const db=new IDBFactory(),size=16*1024*1024;
 const original=new Uint8Array(size);original.set(new TextEncoder().encode('GP-SPIF-HEADER--'));
 const tokens=[];
 const norLive=await openLiveNor(original,hash,h=>readVersionedNor(h,db),async(h,delta,options)=>{
  tokens.push(options.expectedGeneration);
  return writeNor(h,delta,db,options);
 });
 const memory={buffer:new ArrayBuffer(size+16+4096)};
 const flash=new Uint8Array(memory.buffer,16,size);flash.set(norLive.image);flash[0x1010]=1;
 const touched=new Uint8Array(memory.buffer,16+size,4096);touched[1]=1;
 let revision=1;
 const live={memory,web_flash_snapshot:()=>16,web_flash_touched_pages:()=>16+size,web_flash_revision:()=>revision};
 assert.equal(await norLive.sample(live,0),false);
 assert.equal(await norLive.sample(live,2),true);
 const first=await pair(db);
 revision++;flash[0x1010]=2;
 assert.equal(await norLive.sample(live,4),false);
 assert.equal(await norLive.sample(live,6),true);
 const second=await pair(db);
 assert.deepEqual(tokens,[null,first.nativeGeneration]);
 assert.notEqual(first.nativeGeneration,second.nativeGeneration);
 assert.deepEqual(second.native.delta,d(2));
 norLive.close();
});
