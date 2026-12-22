import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry,deviceFor} from './registry.mjs';
import {createAdapter,draftPayload} from './transfer.mjs';
import {createDesign,PS_CATALOG,requirePierce,createGame} from './devices/ps.mjs';
test('all 15 use separate scopes and every guest operation is locked',async()=>{
 assert.equal(Object.keys(registry).length,15);
 assert.equal(new Set(Object.values(registry).map(x=>x.profile)).size,15);
 assert.notEqual(registry.friends.adapterId,registry.fouru.adapterId);
 assert.notEqual(registry.fouru.profile,registry.fouruplus.profile);
 for(const id of Object.keys(registry)){
  const store=new Proxy({}, {get(){assert.fail('locked transfer touched storage');}});
  const a=createAdapter(id,store);
  assert.equal(a.probeCapabilities().liveEnabled,false);
  assert.equal(a.probeCapabilities().wire,id==='p1'||id==='p2'?null:'gated-wire');
  await assert.rejects(a.attemptWireTransfer({verified:true}));
 }
 assert.throws(()=>deviceFor('__proto__'));
});
test('stage/simulation cannot claim guest acceptance or reload and reject wrong profiles',async()=>{
 const store={updateWithUndo:fn=>fn({log:[]})};
 const expected={deviceId:'fouruplus',scope:'test',revision:0,state:{designs:[],log:[],coins:0,slot:null,notes:''}};
 const a=createAdapter('fouruplus',store);
 await assert.rejects(a.stagePayload(draftPayload(registry.fouru,'item',{id:'food'})),/match/);
 const packet=draftPayload(registry.fouruplus,'item',{id:'food'});
 const first=await a.stagePayload(packet),second=await a.simulateLocal(packet,{expected});
 assert.equal(first.payloadHash,second.payloadHash);
 assert.match(first.payloadHash,/^[a-f0-9]{64}$/);
 assert.equal(second.acceptedByGuest,false);
 assert.equal(second.persistedAfterReload,false);
 assert.equal(second.mode,'simulated');
 assert.throws(()=>{second.acceptedByGuest=true;},TypeError);
 await assert.rejects(createAdapter('p1',store).simulateLocal(draftPayload(registry.p1,'item',{})),/Read-only/);
});
test('P’s pixel previews and toppings are valid, immutable and classified',()=>{
 assert.equal(PS_CATALOG.length,7);
 for(const c of PS_CATALOG){const d=createDesign({id:c.id});assert.equal(d.pixels.length,8);assert(d.pixels.every(line=>line.length===8&&line.every(v=>v===null||/^#[0-9A-F]{6}$/.test(v))));assert(Object.isFrozen(d.pixels[0]));}
 const d=createDesign({id:'rice-bowl',name:' Bento ',baseColor:'#abcdef',toppings:['berry','herbs']});
 assert.equal(d.name,'Bento');assert.equal(d.baseColor,'#ABCDEF');assert.equal(d.pixels[3][3],'#BD3964');
 assert.throws(()=>createDesign({id:'rice-bowl',toppings:['berry','berry']}));
 assert.throws(()=>createDesign({id:'heart-note',toppings:['herbs']}));
 assert.throws(()=>createDesign({id:'rice-bowl',name:'<b>'}));
 assert.throws(()=>requirePierce('arbitrary'));assert.equal(requirePierce('melody-land'),'melody-land');
});
test('local games issue exactly one reward and none on miss',()=>{
 for(const kind of ['rhythm','memory']){
  const g=createGame(kind,()=>0.4);let r;
  for(const x of g.sequence)r=g.tap(x);assert.equal(r.status,'win');assert(r.reward>0);
  assert.equal(g.tap(1).reward,0);
 }
 const g=createGame('memory',()=>0.7);assert.equal(g.tap(0).status,'miss');assert.equal(g.tap(2).reward,0);
});

test('Pocket Designer memory ladder hides patterns, advances three rounds and refuses additional taps',async()=>{
 const {createMemoryLadder}=await import('./devices/ps.mjs');
 const ladder=createMemoryLadder(()=>0.3);
 assert.equal(ladder.tap(1).status,'study');
 for(const n of [3,4,5]){
  assert.deepEqual(ladder.view().sequence,Array(n).fill(1));
  assert.equal(ladder.ready().sequence,null);
  assert.equal(ladder.tap(7).index,0);
  for(let i=0;i<n;i++)ladder.tap(1);
 }
 assert.equal(ladder.view().status,'won');
 assert.equal(ladder.tap(1).reward,16);
 const miss=createMemoryLadder(()=>0);
 miss.ready();assert.equal(miss.tap(1).status,'lost');assert.equal(miss.ready().reward,0);
});
