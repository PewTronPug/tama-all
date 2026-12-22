import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {registry} from './registry.mjs';
import {actionGuide} from './action-guide.mjs';
import {createAdapter} from './transfer.mjs';
import {createCompanionStore} from './local-store.mjs';

const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');

test('all 15 Companion backups round trip; all 22 transfer locks preserve staged undo', async()=>{
 const idb=new IDBFactory(),scope='same-generated-slot';
 const mk=deviceId=>createCompanionStore({idb,scope,deviceId});
 let prior,n=0;
 for(const id of Object.keys(registry)){
  const s=mk(id);
  const staged=await s.updateWithUndo(x=>({...x,notes:'fixture-'+id,coins:31,slot:'virtual-only'}),await s.readView());
  for(const a of actionGuide[id]??[]){
   await assert.rejects(()=>createAdapter(id,s).attemptWireTransfer({device:id,action:a.key,verified:true}),/Locked/);
   assert.deepEqual(await s.readView(),staged,id+'/'+a.key);
   n++;
  }
  const envelope=JSON.parse(JSON.stringify(await s.snapshot()));
  await s.update(x=>({...x,notes:'',coins:0,slot:null}),staged);
  const reopened=mk(id),empty=await reopened.readView();
  if(prior)await assert.rejects(()=>reopened.restoreWithUndo(prior,empty),/match/);
  assert.deepEqual(await reopened.readView(),empty);
  const restored=await reopened.restoreWithUndo(envelope,empty);
  assert.deepEqual(await reopened.snapshot(),envelope);
  assert.deepEqual((await reopened.undo(restored)).state,empty.state);
  prior=envelope;
 }
 assert.equal(n,22);
 assert.deepEqual((await idb.databases()).map(d=>d.name),['tama-all-companion-v1']);
});

test('real RTC policy and Paradise journal remain intact across Companion work', async t=>{
 const {isOfflineRtcPaused,setOfflineRtcPaused}=await import('../rtc-offline-settings.mjs');
 const {openParadiseJournal}=await import('../paradise-resume-storage.mjs');
 const idb=new IDBFactory(),settings=new Map(),scope='fixture-slot';
 const globals={indexedDB:idb,localStorage:{
  getItem:key=>settings.get(key)??null,
  setItem:(key,val)=>settings.set(String(key),String(val))
 }};
 for(const [key,value] of Object.entries(globals)){
  const prior=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key]);
 }
 const paradiseSlot='paradise:'+'0'.repeat(64);
 const journal=await openParadiseJournal(paradiseSlot);
 const state=new Uint8Array([7,9,31,0,255]);
 const anchor='generated-anchor';
 await journal.stage(anchor,1700,state);
 journal.close();
 for(const [n,id] of Object.keys(registry).entries())assert(setOfflineRtcPaused(id,scope,n%2===0));
 const expected=new Map(settings);
 for(const [n,id] of Object.keys(registry).entries()){
  const store=createCompanionStore({idb,deviceId:id,scope});
  assert.equal(isOfflineRtcPaused(id,scope),n%2===0);
  const started=await store.updateWithUndo(s=>({...s,notes:'kept locally'}),await store.readView());
  await store.undo(started);
  assert.equal(isOfflineRtcPaused(id,scope),n%2===0);
  assert.equal(isOfflineRtcPaused(id,scope+'-other'),false);
 }
 assert.deepEqual(settings,expected);
 const reopened=await openParadiseJournal(paradiseSlot);
 assert.deepEqual(await reopened.read(anchor),{base:anchor,at:1700,state});
 reopened.close();
 assert(setOfflineRtcPaused('paradise',scope,false));
 assert.equal(isOfflineRtcPaused('paradise',scope),false);
});

test('Paradise shadow replay yields identical clock promotion after Companion activity', async t=>{
 const {replayParadiseShadow}=await import('../paradise-offline-replay.mjs');
 const {openParadiseJournal}=await import('../paradise-resume-storage.mjs');
 const idb=new IDBFactory(),prior=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:idb});
 t.after(()=>prior?Object.defineProperty(globalThis,'indexedDB',prior):delete globalThis.indexedDB);
 const stamp=n=>Uint8Array.from([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]);
 const base={capturedAt:1000,storageRevision:'generated-r1',state:stamp(3)};
 const read=b=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(0,true);
 const outcomes=[];
 for(const companion of [false,true]){
  const slot='paradise:'+String(Number(companion)).repeat(64);
  const journal=await openParadiseJournal(slot);
  await journal.stage(base.storageRevision,16000,stamp(15003));
  if(companion){
   const store=createCompanionStore({idb,deviceId:'paradise',scope:slot});
   const view=await store.updateWithUndo(s=>({...s,notes:'companion only'}),await store.readView());
   await store.undo(view);
  }
  const ticks=[];
  const output=await replayParadiseShadow({
   base,journal,target:21007,clock:()=>0,
   open:async()=>{
    let time=0;
    return {restore:b=>{time=read(b);},tick:u=>{assert.equal(u%1000,0);time+=u/1000;ticks.push(u);},save:()=>stamp(time),free(){}};
   },
   commit:async(bytes,at,source)=>{
    assert.equal(source,base);
    return {clockValue:read(bytes),at};
   }
  });
  assert.equal(await journal.read(base.storageRevision),undefined);
  journal.close();
  outcomes.push({elapsedMs:output.elapsedMs,row:output.row,ticks});
 }
 assert.deepEqual(outcomes[1],outcomes[0]);
 assert.equal(outcomes[0].elapsedMs,20007);
 assert.deepEqual(outcomes[0].row,{clockValue:20010,at:21007});
 assert.equal(outcomes[0].ticks.reduce((a,b)=>a+b),5007000);
});
