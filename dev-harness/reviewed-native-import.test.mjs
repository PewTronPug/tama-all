import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {reviewNativeCheckpointImport,supportsNativeCheckpointImport,
 nativeImportBackupPointer,writeCheckpoint} from '../shared-checkpoint.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
const app=readFileSync(process.env.UNSAFE_IMPORT_BASELINE??new URL('../app.js',import.meta.url),'utf8');
const guardAt=app.indexOf('const saveImportLocked=');
const handler=app.slice(guardAt<0?app.indexOf("$('#saveFile').onchange"):guardAt,app.indexOf('function download('));
const b=(...values)=>Uint8Array.of(...values);
async function fixture(which){
 const idb=new IDBFactory();
 const open=()=>new Promise((resolve,reject)=>{
  const r=idb.open('disposable-native-import',1);
  r.onupgradeneeded=()=>{for(const k of ['roms','saves','meta'])r.result.createObjectStore(k,{keyPath:'id'});};
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 const db=await open(),peer=await open();
 const rom={id:which+':generated',model:which,name:'Generated',hash:'a'.repeat(64),rom:b(11).buffer};
 const old={id:rom.id,model:which,romHash:rom.hash,state:b(1).buffer,updated:1,storageRevision:'old',capturedAt:3,meta:{points:8}};
 const put=(conn,name,val)=>new Promise((resolve,reject)=>{
  const tx=conn.transaction(name,'readwrite');tx.objectStore(name).put(val);
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
 });
 const read=(name,id)=>new Promise((resolve,reject)=>{
  const store=db.transaction(name).objectStore(name),r=id===undefined?store.getAll():store.get(id);
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 await put(db,'roms',rom);await put(db,'saves',old);
 return {db,peer,rom,old,put,read,close:()=>{peer.close();db.close();}};
}
const until=async predicate=>{
 for(let i=0;i<80&&!predicate();i++)await new Promise(resolve=>setTimeout(resolve,1));
 assert(predicate(),'expected progress');
};
function mount(f,variant={}){
 const message=[],nodes={},counts={lookup:0,validate:0,free:0,stop:0};
 const make=()=>({restore(){counts.validate++;},save(){return b(44);},free(){counts.free++;}});
 class BrowserCore{load(){}restore(){counts.validate++;}save(){return b(44);}free(){counts.free++;}}
 const env={ArrayBuffer,Uint8Array,Object,Date,Error,Promise,window:{TamaKidsRoute:{}},KIDS_PLAY:null,MODELS:{on:{id:3},p1:{id:9},p2:{id:10},ps:{},fouru:{}},
  $:x=>nodes[x]??=({hidden:false}),model:f.rom.model,activeRom:f.rom,core:null,db:Promise.resolve(f.db),
  companionPointsOwner:null,companionPointsBusy:false,meetsEditPending:false,launchPending:false,rootDeparturePending:false,
  rtcChangePending:false,labNavigationPending:false,protectCheckpoint:false,recoveryPreview:false,
  t7NormalModel:m=>['tamago','friends'].includes(m),normalColorModel:m=>['id','idl','ps','fouruplus','pluscolor'].includes(m),
  classicClockModel:m=>['p1','p2'].includes(m),createNormalColorCore:async()=>make(),createFouruClockCore:async()=>make(),
  createNormalT7Core:async()=>{counts.validate++;return make();},loadWasm:async()=>{},wasm:{BrowserCore},
  meetsSessions:new WeakMap(),classicSessions:new WeakMap(),normalColorSessions:new WeakMap(),t7NormalSessions:new WeakMap(),fouruSessions:new WeakMap(),
  getSave:async selected=>{counts.lookup++;return f.read('saves',selected.id);},writeCheckpoint,
  reviewNativeCheckpointImport,supportsNativeCheckpointImport,toast:x=>message.push(x),stop:()=>{counts.stop++;},...variant};
 runInNewContext(handler,env);
 let release;
 const launch=()=>nodes['#saveFile'].onchange({target:{files:[{arrayBuffer:()=>new Promise(resolve=>{release=()=>resolve(b(9).buffer);})}],value:'file'}});
 return {env,message,counts,launch,canRelease:()=>typeof release==='function',release:()=>release()};
}
test('actual root import captures baseline before file read; a competing tab cannot be overwritten',async()=>{
 const f=await fixture('ps');
 try{
  const shell=mount(f),work=shell.launch();
  await until(shell.canRelease);
  const newer={...f.old,state:b(13).buffer,storageRevision:'newer'};
  await f.put(f.peer,'saves',newer);
  shell.release();await work;
  assert.equal(shell.counts.lookup,1);assert.equal(shell.counts.validate,1);assert.equal(shell.counts.free,1);
  assert.deepEqual(await f.read('saves',f.rom.id),newer);
  assert.equal(await f.read('saves',nativeImportBackupPointer(f.rom.id)),undefined);
  assert.match(shell.message.at(-1),/checkpoint changed/i);
 }finally{f.close();}
});
test('actual root import must leave live shared native Meets/Classic core untouched',async()=>{
 for(const which of ['on','p1','p2']){
  const f=await fixture(which);try{
   const shell=mount(f,{core:{}});await shell.launch();
   assert.equal(shell.canRelease(),false);assert.equal(shell.counts.lookup,0);assert.equal(shell.counts.validate,0);
   assert.match(shell.message.at(-1),/save and leave/i);assert.deepEqual(await f.read('saves',f.rom.id),f.old);
  }finally{f.close();}
 }
});
test('actual root import drops file result after switch without opening guest or touching new slot',async()=>{
 const f=await fixture('fouru');try{
  const shell=mount(f),work=shell.launch();await until(shell.canRelease);
  shell.env.activeRom={...f.rom,id:'different',hash:'f'.repeat(64)};shell.release();await work;
  assert.equal(shell.counts.validate,0);assert.equal(shell.counts.stop,0);
  assert.deepEqual(await f.read('saves',f.rom.id),f.old);
 }finally{f.close();}
});
test('atomic import backups retain prior bytes, revision, notes and anchor for all scoped models',async()=>{
 for(const model of ['ps','id','idl','pluscolor','fouruplus','fouru','tamago','friends','p1','p2','on']){
  const f=await fixture(model);try{
   const baseline=structuredClone(f.old);
   const proposed=await reviewNativeCheckpointImport({rom:f.rom,load:async()=>baseline,isCurrent:()=>true});
   baseline.storageRevision='changed externally';
   const payload=['tamago','friends'].includes(model)?new Uint8Array(6532):b(9);
   if(payload.length>1)payload.set([84,55,80,49]); // generated storage-boundary envelope only
   const next=await proposed.commit(f.db,payload,{capturedAt:model==='fouru'?10:null});
   assert(next);assert.equal(next.capturedAt,model==='fouru'?10:undefined);
   assert.equal(next.romHash,f.rom.hash);assert.equal(next.meta.points,8);
   const pointer=await f.read('saves',nativeImportBackupPointer(f.rom.id));
   const old=await f.read('saves',pointer.backupId);
   assert.equal(old.originalId,f.rom.id);assert.equal(old.storageRevision,'old');assert.equal(old.capturedAt,3);
   assert.deepEqual(new Uint8Array(old.state),b(1));
   assert.deepEqual(new Uint8Array((await f.read('saves',f.rom.id)).state),payload);
  }finally{f.close();}
 }
});
test('late selection invalidation aborts complete native backup/promotion transaction',async()=>{
 const f=await fixture('ps');let checks=0;
 try{
  const reviewed=await reviewNativeCheckpointImport({rom:f.rom,load:async()=>f.old,isCurrent:()=>++checks<4});
  await assert.rejects(reviewed.commit(f.db,b(9)),/aborted/i);
  assert.deepEqual(await f.read('saves'),[f.old]);
 }finally{f.close();}
});

test('untouched shipped Color validates generated Plus Color legacy import and CAS preserves its format',async()=>{
 const {createHash}=await import('node:crypto');
 const {createNormalColorCore}=await import('../color-normal-runtime.mjs');
 const f=await fixture('pluscolor');
 try{
  const original=new Uint8Array(0x400000);new DataView(original.buffer).setUint32(0,0x00c00400,true);
  const hash=hex=>createHash('sha256').update(hex).digest();
  const identity=hash(original);
  const rom={...f.rom,rom:original.buffer,hash:identity.toString('hex')};
  await f.put(f.db,'roms',rom);await f.put(f.db,'saves',{...f.old,romHash:rom.hash});
  const head=await reviewNativeCheckpointImport({rom,load:()=>f.read('saves',rom.id),isCurrent:()=>true});
  const shipped=readFileSync(new URL('../normal-color/color-core.wasm',import.meta.url));
  assert.equal(hash(shipped).toString('hex'),'bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8');
  const module=await WebAssembly.compile(shipped);
  const legacy=hex=>{
   const top=JSON.stringify({version:1,core:'Tama',rom:Array.from(hex)}).slice(0,-1);
   const payload=Array.from(original.subarray(0,4)).join(',')+','+'0,'.repeat(original.length)+'0,0,0,0';
   return new TextEncoder().encode(top+',"payload":['+payload+']}');
  };
  const rejected=await createNormalColorCore('pluscolor',original,{module});
  assert.throws(()=>rejected.restore(legacy(Buffer.alloc(32,99))),/does not match/);rejected.free();
  const candidate=await createNormalColorCore('pluscolor',original,{module}),state=legacy(identity);
  candidate.restore(state);
  assert.equal(candidate.restoredLegacy(),true);
  assert.equal(candidate.execution_cycles(),0);
  const row=await head.commit(f.db,state);candidate.free();
  assert.deepEqual(new Uint8Array(row.state),state);assert.equal(row.capturedAt,undefined);
  assert.equal((await f.read('saves',nativeImportBackupPointer(rom.id))).model,'pluscolor');
 }finally{f.close();}
});

test('actual root importer also refuses reselecting the same model, exact hash and slot while file is pending',async()=>{
 const f=await fixture('ps');try{
  const shell=mount(f),work=shell.launch();await until(shell.canRelease);
  shell.env.activeRom={...f.rom}; // same persisted selection, distinct user selection event
  shell.release();await work;
  assert.equal(shell.counts.validate,0);assert.deepEqual(await f.read('saves',f.rom.id),f.old);
 }finally{f.close();}
});
test('classic P1/P2 durable row scope refuses mislabeled same-hash imports',async()=>{
 const f=await fixture('p1');try{
   const p2={...f.rom,id:'p2:generated',model:'p2'};
   const p2old={...f.old,id:p2.id,model:'p2',storageRevision:'other',state:b(42).buffer};
   await f.put(f.db,'roms',p2);await f.put(f.db,'saves',p2old);
   await assert.rejects(reviewNativeCheckpointImport({rom:f.rom,load:async()=>p2old,isCurrent:()=>true}),/does not match/);
   const wrong={...f.rom,model:'p2'};
   const result=await writeCheckpoint(f.db,{rom:wrong,seen:f.old,state:b(77),isCurrent:()=>true});assert.equal(result,null);
   assert.deepEqual(await f.read('saves',f.rom.id),f.old);assert.deepEqual(await f.read('saves',p2.id),p2old);
 }finally{f.close();}
});
