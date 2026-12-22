import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createCompanionStore} from './local-store.mjs';
import {createAdapter,draftPayload} from './transfer.mjs';
import {registry} from './registry.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
const store=()=>createCompanionStore({idb:new IDBFactory(),deviceId:'ps',scope:'slot:race'});
const receipt={deviceId:'ps',mode:'simulated',acceptedByGuest:false,persistedAfterReload:false,
 recordKind:'item',payloadHash:'0'.repeat(64),timestamp:'2026-12-20T01:00:00.000Z',warnings:['reviewed']};

test('restore owns reviewed nested backup before opening storage',async()=>{
 const a=store(),expected=await a.readView(),backup=await a.snapshot();
 backup.data.designs=[{nested:['reviewed']}];backup.data.log=[structuredClone(receipt)];
 const task=a.restoreWithUndo(backup,expected);
 backup.data.designs[0].nested[0]='unreviewed';backup.data.log[0].warnings[0]='unreviewed';
 const result=await task;
 assert.equal(result.state.designs[0].nested[0],'reviewed');
 assert.equal(result.state.log[0].warnings[0],'reviewed');
 assert.deepEqual(await a.readView(),result);
});
test('mutating stale expected revision and nested state cannot retarget restore or undo',async()=>{
 const a=store(), stale=await a.readView(), backup=await a.snapshot();
 backup.data.coins=8;
 const latest=await a.updateWithUndo(s=>({...s,notes:'new',designs:[{nested:['new']}]}),stale);
 const oldToken=structuredClone(stale);
 const pending=a.restoreWithUndo(backup,oldToken);
 Object.assign(oldToken,structuredClone(latest));
 await assert.rejects(pending,/changed/);
 assert.deepEqual(await a.readView(),latest);
 const start=structuredClone(stale),task=a.undo(start);
 Object.assign(start,structuredClone(latest));
 await assert.rejects(task,/changed/);
 assert.deepEqual(await a.readView(),latest);
});
test('revision-empty ABA cannot target legacy restore and action input is owned',async()=>{
 const a=store(),before=await a.readView(),backup=await a.snapshot();backup.data.notes='incoming';
 const next=await a.updateWithUndo(s=>({...s,coins:9}),before);
 const again=await a.undo(next);
 await assert.rejects(a.restore(backup,before),/changed/);
 const payload={nested:[1]},action=a.updateWithUndo(s=>({...s,designs:[payload]}),again);
 payload.nested[0]=2;
 assert.equal((await action).state.designs[0].nested[0],1);
});
test('digest delay cannot overwrite a competing revision or write after a slot closes',async()=>{
 for(const stale of [false,true]){
  const a=store(),start=await a.readView();let release,live=true;
  const crypto={subtle:{digest:(...args)=>new Promise(resolve=>{release=()=>resolve(globalThis.crypto.subtle.digest(...args));})}};
  const adapter=createAdapter('ps',a,{crypto}),p=draftPayload(registry.ps,'item',{original:true});
  const action=adapter.simulateLocal(p,{expected:start,isCurrent:()=>live});
  p.bytes[0]=0;
  if(stale)await a.updateWithUndo(s=>({...s,coins:3}),await a.readView());else live=false;
  const before=await a.readView();release();
  await assert.rejects(action,/changed|closed/);
  assert.deepEqual(await a.readView(),before);
 }
});
test('receipt owns bytes before async hashing, creates undo, and rejects a foreign scope',async()=>{
 const a=store(),initial=await a.readView(),p=draftPayload(registry.ps,'item',{label:'unchanged'});
 let release;
 const adapter=createAdapter('ps',a,{crypto:{subtle:{digest:(...args)=>new Promise(resolve=>{
  release=()=>resolve(crypto.subtle.digest(...args));
 })}}});
 const expectedHash=Buffer.from(await crypto.subtle.digest('SHA-256',p.bytes)).toString('hex');
 const pending=adapter.simulateLocal(p,{expected:initial});
 p.bytes.fill(0);p.kind='cartridge';
 release();
 const r=await pending;
 assert.equal(r.recordKind,'item');assert.equal(r.payloadHash,expectedHash);
 const view=await a.readView();
 assert.equal(view.undoKind,'action');assert.deepEqual(view.state.log,[r]);
 const wrong={...view,scope:'slot:other'};
 await assert.rejects(a.updateWithUndo(s=>({...s,notes:'wrong'}),wrong),/changed/);
 assert.deepEqual(await a.readView(),view);
});
test('close after the first IndexedDB put rolls back state and journal together',async()=>{
 const a=store(),view=await a.readView();let checks=0;
 await assert.rejects(a.updateWithUndo(s=>({...s,coins:17}),view,{isCurrent:()=>++checks<6}),/closed|changed/);
 assert.ok(checks>=6);
 assert.deepEqual(await a.readView(),view);
});
