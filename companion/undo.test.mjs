import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createCompanionStore} from './local-store.mjs';
import {createAdapter} from './transfer.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
const plus=(n)=>s=>({...s,coins:s.coins+n});
function stores(){
 const idb=new IDBFactory();
 return (deviceId='paradise',scope='slot:fixture')=>createCompanionStore({idb,deviceId,scope});
}
test('local update and pre-action state are committed together and undo survives reopen',async()=>{
 const open=stores(), a=open(), old=await a.readView();
 const after=await a.updateWithUndo(plus(6),old);
 assert.equal(after.undoKind,'action');
 assert.deepEqual(after.changes,{designs:false,log:false,points:6,slot:false,notes:false});
 assert.equal(after.state.coins,6);
 assert.deepEqual(await open().readView(),after);
 const same=await a.updateWithUndo(x=>x,after);
 assert.deepEqual(same,after);
 const undo=await open().undo(after);
 assert.deepEqual(undo.state,old.state);
 assert.equal(undo.revision,after.revision+1);
 assert.equal(undo.undoKind,null);
 assert.equal(undo.changes,null);
 await assert.rejects(()=>open().undo(after),/another tab/);
});
test('stale tabs, including a change-and-undo cycle, cannot overwrite newer state',async()=>{
 const open=stores(), a=open(), b=open(), older=await a.readView();
 const after=await b.updateWithUndo(plus(3),older);
 await assert.rejects(()=>a.updateWithUndo(plus(7),older),/another tab/);
 await b.undo(after);
 await assert.rejects(()=>a.updateWithUndo(plus(7),older),/another tab/);
 assert.equal((await a.read()).coins,0);
});
test('validation failure and legacy writes leave one clear rollback decision',async()=>{
 const a=stores()(), v=await a.readView(), after=await a.updateWithUndo(plus(2),v);
 await assert.rejects(()=>a.updateWithUndo(plus(-3),after),/Invalid Companion data/);
 assert.deepEqual(await a.readView(),after);
 await a.update(plus(4),after);
 assert.equal((await a.readView()).undoKind,null);
 assert.equal((await a.read()).coins,6);
 await assert.rejects(()=>a.undo(after),/another tab/);
});
test('restore validates scope before write and persists undo without changing export format',async()=>{
 const open=stores(), a=open('fouruplus'), b=open('fouru'), other=open('fouruplus','slot:other');
 const empty=await a.snapshot(), format=['data','deviceId','scope','version'];
 assert.deepEqual(Object.keys(empty).sort(),format);
 const active=await a.updateWithUndo(plus(8),await a.readView());
 for(const backup of [await b.snapshot(),await other.snapshot()]){
  await assert.rejects(()=>a.restoreWithUndo(backup,active),/does not match/);
  assert.deepEqual(await a.readView(),active);
 }
 const restored=await a.restoreWithUndo(empty,active);
 assert.equal(restored.undoKind,'restore');
 assert.deepEqual(await a.snapshot(),empty);
 assert.equal((await open('fouruplus').undo(restored)).state.coins,8);
 assert.equal((await b.read()).coins,0);
 assert.equal((await other.read()).coins,0);
});
test('locked game transfers leave stored local undo untouched',async()=>{
 const a=stores()(), after=await a.updateWithUndo(plus(2),await a.readView());
 const adapter=createAdapter('paradise',a);
 await assert.rejects(()=>adapter.attemptWireTransfer({verified:true}),/Locked/);
 assert.deepEqual(await a.readView(),after);
});
test('simultaneous backup import and action cannot both commit from the same revision',async()=>{
 const open=stores(), first=open('pixparty'), second=open('pixparty');
 const empty=await first.snapshot();
 const baseline=await first.updateWithUndo(plus(6),await first.readView());
 const results=await Promise.allSettled([
  first.restoreWithUndo(empty,baseline),
  second.updateWithUndo(plus(3),baseline)
 ]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.match(results.find(r=>r.status==='rejected').reason.message,/another tab/);
 const winner=results.find(r=>r.status==='fulfilled').value;
 assert.deepEqual(await open('pixparty').readView(),winner);
 assert.equal(winner.revision,baseline.revision+1);
 assert.equal(winner.state.coins,winner.undoKind==='restore'?0:9);
 assert.deepEqual((await second.undo(winner)).state,baseline.state);
});
test('wrong revision, malformed data and forged receipts leave the last rollback intact',async()=>{
 const open=stores(), a=open('fouruplus'), after=await a.updateWithUndo(plus(6),await a.readView());
 const envelope=await a.snapshot();
 const validLocalReceipt={deviceId:'fouruplus',mode:'simulated',acceptedByGuest:false,persistedAfterReload:false,
  recordKind:'item',payloadHash:'0'.repeat(64),timestamp:'2026-12-20T01:00:00.000Z'};
 const malformed=[
  {...envelope,version:2},
  {...envelope,data:{...envelope.data,coins:-1}},
  ...[
   {acceptedByGuest:true},{persistedAfterReload:true},{mode:'verified'},{deviceId:'fouru'}
  ].map(change=>({...envelope,data:{...envelope.data,log:[{...validLocalReceipt,...change}]}}))
 ];
 for(const bad of malformed){
  await assert.rejects(()=>a.restoreWithUndo(bad,after),/not match|Invalid Companion/);
  assert.deepEqual(await open('fouruplus').readView(),after);
 }
 assert.equal((await a.undo(after)).state.coins,0);
});
