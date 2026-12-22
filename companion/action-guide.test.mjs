import {test} from 'node:test';
import assert from 'node:assert/strict';
import {actionGuide,companionMode} from './action-guide.mjs';
import {registry} from './registry.mjs';
import {createAdapter} from './transfer.mjs';
test('22 documented real-game actions across 13 models never accept a UI label as a fixture',async()=>{
 assert.deepEqual(Object.keys(actionGuide).sort(),Object.values(registry).filter(d=>d.wire).map(d=>d.id).sort());
 assert.equal(Object.values(actionGuide).flat().length,22);
 const fail=new Proxy({}, {get(){assert.fail('locked action touched storage');}});
 for(const [id,actions] of Object.entries(actionGuide)){
  const adapter=createAdapter(id,fail);
  assert.equal(new Set(actions.map(x=>x.key)).size,actions.length);
  for(const a of actions){
   assert(a.fixture.length>42);
   await assert.rejects(()=>adapter.attemptWireTransfer({device:id,action:a.key,verified:true}),/Locked/);
  }
 }
});
test('edition and model boundaries remain visible with no transfer port on Classics',()=>{
 assert.deepEqual(actionGuide.paradise.map(x=>x.key),['gift','playdate','food','invite']);
 for(const a of actionGuide.paradise.slice(2))assert.match(a.title,/Neon only/);
 assert(!actionGuide.idl.some(x=>x.key==='photo-dress'));
 assert.match(actionGuide.fouruplus[0].fixture,/Neither a 4U pack nor its checkpoint/);
 assert.notEqual(actionGuide.pix[0].fixture,actionGuide.pixparty[0].fixture);
 for(const id of ['p1','p2']){
  assert(!actionGuide[id]);
  assert.equal(companionMode(id,'Catalog / Creator')[0],'Read-Only Archive');
 }
 assert.equal(companionMode('smart','Catalog / Creator')[0],'Virtual Scan / Slot');
 assert.equal(companionMode('smart','Backup')[0],'Local Studio / Save');
});
