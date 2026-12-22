import {test} from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {createStockRun,openStockRun,deleteStockRun,fingerprintFirmware,harnessDbName,newStockReceipt,STOCK_LABEL,validateStockReceipt,compareStockReceipt} from './stock.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
test('wrong size, unsupported edition, unknown 8 MiB hash and missing authorization never create a database',async()=>{
 const idb=new IDBFactory(),fake=new Uint8Array(8*1024*1024);
 await assert.rejects(createStockRun(fake,'Fairy v057',{indexedDBImpl:idb}),/authorization|authorized/);
 await assert.rejects(createStockRun(fake,'Wonder Garden v063',{authorized:true,indexedDBImpl:idb}),/Other editions/);
 await assert.rejects(createStockRun(fake,'Magic v058',{authorized:true,indexedDBImpl:idb}),/fingerprint rejected/);
 await assert.rejects(fingerprintFirmware(fake.subarray(0,512),'Fairy v057'),/8 MiB/);
 assert.deepEqual(await idb.databases(),[]);
});
test('arbitrary adult/Kids DB names cannot be opened or removed and stock receipts never promote',async()=>{
 const idb=new IDBFactory();const req=idb.open('pocketpet-browser-v1',1);const normal=await new Promise(resolve=>{req.onsuccess=()=>resolve(req.result)});normal.close();
 for(const invalid of ['pocketpet-browser-v1','kids-play','synthetic-slot','../../adult','']){
  assert.throws(()=>harnessDbName(invalid),/Invalid disposable/);
  await assert.rejects(openStockRun(invalid,{indexedDBImpl:idb}),/Invalid disposable/);
  await assert.rejects(deleteStockRun(invalid,idb),/Invalid disposable/);
 }
 const id=crypto.randomUUID();assert.match(harnessDbName(id),/^tama-all-dev-stock-v1:/);
 const r=newStockReceipt(id,{edition:'Fairy v057',hash:'test',headerSha256:'test'});assert.equal(r.mode,STOCK_LABEL);assert.equal(r.verifiedInGame,false);assert.equal(r.transferLocksGranted,0);assert.equal(r.stage,'setup');
 assert.deepEqual((await idb.databases()).map(x=>x.name),['pocketpet-browser-v1']);
});

test('recomputed header mismatch rejected, stale tabs cannot overwrite newer receipt',async()=>{
 const idb=new IDBFactory(),id=crypto.randomUUID(),fp={edition:'Fairy v057',hash:'aa'.repeat(32),headerSha256:'bb'.repeat(32)};
 const initial={id:'run',revision:'r1',receipt:newStockReceipt(id,fp)};
 assert.throws(()=>validateStockReceipt(initial,{...fp,headerSha256:'wrong'},id),/Invalid diagnostic/);
 const db=await new Promise((y,n)=>{const q=idb.open(harnessDbName(id),1);q.onupgradeneeded=()=>q.result.createObjectStore('meta',{keyPath:'id'});q.onsuccess=()=>y(q.result);q.onerror=n;});
 await new Promise((y,n)=>{const t=db.transaction('meta','readwrite');t.objectStore('meta').put(initial);t.oncomplete=y;t.onabort=n;});
 const pending={...initial.receipt,stage:'wallpaper-pending'};
 const rev=await compareStockReceipt(db,{expectedRevision:'r1',receipt:pending,fp,id});
 await assert.rejects(compareStockReceipt(db,{expectedRevision:'r1',receipt:{...initial.receipt,stage:'points-pending'},fp,id}),/another tab/);
 const row=await new Promise((y,n)=>{const q=db.transaction('meta').objectStore('meta').get('run');q.onsuccess=()=>y(q.result);q.onerror=n;});
 assert.equal(row.revision,rev);assert.equal(row.receipt.stage,'wallpaper-pending');assert.equal(row.receipt.transferLocksGranted,0);db.close();await deleteStockRun(id,idb);
});

test('fingerprint and import hash independent exact snapshots even if a caller mutates its bytes',async()=>{
 const idb=new IDBFactory(),original=crypto.subtle.digest.bind(crypto.subtle);
 const previous=Object.getOwnPropertyDescriptor(crypto.subtle,'digest');let seen;
 // Observe inputs but never replace cryptographic results or allowlists.
 Object.defineProperty(crypto.subtle,'digest',{configurable:true,value:(algorithm,input)=>{seen=input;return original(algorithm,input);}});
 try{
  for(const run of [b=>fingerprintFirmware(b,'Fairy v057'),b=>createStockRun(b,'Fairy v057',{authorized:true,indexedDBImpl:idb})]){
   const generated=new Uint8Array(8*1024*1024);const pending=run(generated);
   generated[0]=0x77;generated[512]=0x88;
   assert.notEqual(seen,generated);assert.notEqual(seen.buffer,generated.buffer);
   assert.equal(seen[0],0);assert.equal(seen[512],0);
   await assert.rejects(pending,/fingerprint rejected/);
  }
  assert.deepEqual(await idb.databases(),[]);
 }finally{if(previous)Object.defineProperty(crypto.subtle,'digest',previous);else delete crypto.subtle.digest;}
});

test('receipt revision validates and stores the same nested immutable candidate',async()=>{
 const idb=new IDBFactory(),id=crypto.randomUUID(),fp={edition:'Fairy v057',hash:'aa'.repeat(32),headerSha256:'bb'.repeat(32)};
 const initial={id:'run',revision:'r1',receipt:newStockReceipt(id,fp)};
 const db=await new Promise((y,n)=>{const q=idb.open(harnessDbName(id),1);q.onupgradeneeded=()=>q.result.createObjectStore('meta',{keyPath:'id'});q.onsuccess=()=>y(q.result);q.onerror=n;});
 try{
  await new Promise((y,n)=>{const t=db.transaction('meta','readwrite');t.objectStore('meta').put(initial);t.oncomplete=y;t.onabort=n;});
  const candidate={...initial.receipt,stage:'wallpaper-pending',checklist:{...initial.receipt.checklist}};
  const pending=compareStockReceipt(db,{expectedRevision:'r1',receipt:candidate,fp,id});
  candidate.verifiedInGame=true;candidate.transferLocksGranted=22;candidate.checklist.boot='forged';candidate.stage='rollback-observed';
  const revision=await pending;
  const row=await new Promise((y,n)=>{const q=db.transaction('meta').objectStore('meta').get('run');q.onsuccess=()=>y(q.result);q.onerror=n;});
  assert.equal(row.revision,revision);assert.equal(row.receipt.verifiedInGame,false);assert.equal(row.receipt.transferLocksGranted,0);assert.equal(row.receipt.stage,'wallpaper-pending');assert.equal(row.receipt.checklist.boot,'PENDING');
 }finally{db.close();await deleteStockRun(id,idb);}
});
