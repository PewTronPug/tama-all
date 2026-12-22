import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commitMeetsPoints,getMeetsAccount} from '../meets-points.mjs';
function fixture(){
 const live=0xc100,flash=0x800000;
 const memory=new WebAssembly.Memory({initial:130}),bytes=new Uint8Array(memory.buffer);
 bytes[live]=3;bytes[flash]=7;
 const account=()=>getMeetsAccount({care_profile:()=>0xf800c000},{memory,meets_sram_base:()=>0x100,meets_flash_base:()=>0x2000});
 account().set(100,99);
 const flow=[],opts={account,current:()=>true,backup:async()=>{flow.push(['backup',account().read(),account().flashPoints()]);},
  save:async()=>{flow.push(['save',account().read(),account().flashPoints()]);return true;}};
 return {account,flow,opts,bytes,live,flash};
}
test('Companion points use the existing live and flash fields, with backup before write and exact undo',async()=>{
 const {account,flow,opts,bytes,live,flash}=fixture();
 const before=bytes.slice();
 const added=await commitMeetsPoints({...opts,amount:50});
 assert.deepEqual(added,{before:{live:100,flash:99},after:150,added:50});
 assert.deepEqual(flow,[['backup',100,99],['save',150,150]]);
 for(let i=0;i<bytes.length;i++)if(bytes[i]!==before[i])assert([live+0x20,flash+0x20].includes(i));
 await commitMeetsPoints({...opts,undo:added});
 assert.equal(account().read(),100);assert.equal(account().flashPoints(),99);
 assert.deepEqual(bytes,before);
});
test('failed save or backup and stale balance leave existing points in place',async()=>{
 const {account,opts}=fixture();
 await assert.rejects(()=>commitMeetsPoints({...opts,amount:10,backup:async()=>{throw Error('backup disk full');}}),/backup disk full/);
 assert.equal(account().read(),100);
 await assert.rejects(()=>commitMeetsPoints({...opts,amount:10,save:async()=>false}),/did not finish/);
 assert.equal(account().read(),100);assert.equal(account().flashPoints(),99);
 const added=await commitMeetsPoints({...opts,amount:10});
 account().set(120);
 await assert.rejects(()=>commitMeetsPoints({...opts,undo:added}),/changed/);
 assert.equal(account().read(),120);
});
test('points cannot write after a session switch during backup',async()=>{
 const {account,opts}=fixture();
 let current=true;
 await assert.rejects(()=>commitMeetsPoints({...opts,current:()=>current,amount:10,backup:async()=>{current=false;}}),/changed/);
 assert.equal(account().read(),100);assert.equal(account().flashPoints(),99);
});

test('durable checkpoint rejects a competing game save without losing it or the pre-change backup',async()=>{
 const {createRequire}=await import('node:module');
 const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
 const {writeCheckpoint}=await import('../shared-checkpoint.mjs');
 const idb=new IDBFactory();
 const db=await new Promise((ok,fail)=>{
  const o=idb.open('generated-points-db',1);
  o.onupgradeneeded=()=>['roms','saves','meta'].forEach(n=>o.result.createObjectStore(n,{keyPath:'id'}));
  o.onsuccess=()=>ok(o.result);o.onerror=()=>fail(o.error);
 });
 const row=(table,key)=>new Promise((ok,fail)=>{
  const op=db.transaction(table).objectStore(table).get(key);
  op.onsuccess=()=>ok(op.result);op.onerror=()=>fail(op.error);
 });
 const put=(table,data)=>new Promise((ok,fail)=>{
  const tx=db.transaction(table,'readwrite');tx.objectStore(table).put(data);
  tx.oncomplete=ok;tx.onerror=()=>fail(tx.error);
 });
 try{
  const rom={id:'on:generated',hash:'generated',model:'on',name:'Generated fixture'};
  await put('roms',rom);
  const {account,opts}=fixture();
  const state=()=>Uint8Array.of(account().read(),account().flashPoints(),9);
  let seen=await writeCheckpoint(db,{rom,seen:null,state:state(),capturedAt:1});
  const earlier=seen;
  let competing;
  await assert.rejects(()=>commitMeetsPoints({...opts,amount:50,
    backup:async()=>{
     seen=await writeCheckpoint(db,{rom,seen,state:state(),capturedAt:2});
     await put('meta',{id:'points-backup',checkpoint:seen});
    },
    save:async()=>{
     competing=await writeCheckpoint(db,{rom,seen,state:Uint8Array.of(73,72,9),capturedAt:3});
     return Boolean(await writeCheckpoint(db,{rom,seen,state:state(),capturedAt:4}));
    }
  }),/checkpoint did not finish/);
  assert.equal(account().read(),100);assert.equal(account().flashPoints(),99);
  assert.deepEqual(await row('saves',rom.id),competing);
  assert.deepEqual(new Uint8Array((await row('meta','points-backup')).checkpoint.state),new Uint8Array(earlier.state));
 }finally{db.close();}
});

test('reload reads the committed balance and the independent pre-change backup in the correct slot',async()=>{
 const {createRequire}=await import('node:module');
 const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
 const {writeCheckpoint}=await import('../shared-checkpoint.mjs');
 const idb=new IDBFactory(),dbName='generated-points-success-reload';
 const open=()=>new Promise((ok,fail)=>{
  const op=idb.open(dbName,1);
  op.onupgradeneeded=()=>['roms','saves','meta'].forEach(k=>op.result.createObjectStore(k,{keyPath:'id'}));
  op.onsuccess=()=>ok(op.result);op.onerror=()=>fail(op.error);
 });
 const put=(db,table,value)=>new Promise((ok,fail)=>{
  const tx=db.transaction(table,'readwrite');tx.objectStore(table).put(value);
  tx.oncomplete=ok;tx.onerror=()=>fail(tx.error);
 });
 const get=(db,table,key)=>new Promise((ok,fail)=>{
  const op=db.transaction(table).objectStore(table).get(key);
  op.onsuccess=()=>ok(op.result);op.onerror=()=>fail(op.error);
 });
 const a={id:'on:reload-1',hash:'generated',model:'on',name:'First generated slot'};
 const b={...a,id:'on:reload-2',name:'Second generated slot'};
 const disk=state=>[...new Uint8Array(state)];
 let db=await open();
 try{
  await put(db,'roms',a);await put(db,'roms',b);
  await writeCheckpoint(db,{rom:b,state:Uint8Array.of(18,12,9),capturedAt:1});
  const {account,opts}=fixture();let seen=null;
  const capture=()=>Uint8Array.of(account().read(),account().flashPoints(),9);
  const save=async n=>Boolean(seen=await writeCheckpoint(db,{rom:a,seen,state:capture(),capturedAt:n}));
  const result=await commitMeetsPoints({...opts,amount:50,backup:async()=>{
   assert.equal(await save(2),true);
   await put(db,'meta',{id:'backup:'+a.id,checkpoint:seen});
  },save:()=>save(3)});
  assert.equal(result.after,150);
  db.close();db=await open();
  const restored=disk((await get(db,'saves',a.id)).state);
  assert.deepEqual(restored,[150,150,9]);
  const restarted=fixture();restarted.account().set(restored[0],restored[1]);
  assert.equal(restarted.account().read(),150);
  assert.deepEqual(disk((await get(db,'meta','backup:'+a.id)).checkpoint.state),[100,99,9]);
  assert.deepEqual(disk((await get(db,'saves',b.id)).state),[18,12,9]);
 }finally{db.close();}
});

test('nested undo input is captured before asynchronous backup and returned receipt is immutable',async()=>{
 const {account,opts}=fixture();account().set(150);
 const undo={before:{live:100,flash:99},after:150};
 const p=commitMeetsPoints({...opts,undo,backup:async()=>{undo.before.live=321;undo.before.flash=322;}});
 const result=await p;
 assert.equal(account().read(),100);assert.equal(account().flashPoints(),99);
 assert.equal(result.after,100);assert(Object.isFrozen(result)&&Object.isFrozen(result.before));
});
