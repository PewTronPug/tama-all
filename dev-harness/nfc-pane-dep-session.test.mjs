import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {openGeneratedDepSessionEndpoint as hostOpen,runGeneratedDepSession as run} from './nfc-pane-dep-session.mjs';
import {openGeneratedDepPhone as phoneOpen} from './nfc-dep-phone.mjs';
const fouru=await readFile(new URL('./fouru-dep-session-generated.wasm',import.meta.url)),plus=await readFile(new URL('./fouruplus-dep-session-generated.wasm',import.meta.url)),phone=await readFile(new URL('./nfc-dep-phone-generated.wasm',import.meta.url));
for(const [model,hostBinary,family] of [['fouru',fouru,'4UQ1'],['fouruplus',plus,'CCP1']])test(model+' original generated peer and continuous actual archived host UART, nine turns',async()=>{
 const r=await run({model,hostBinary,phoneBinary:phone});
 assert.equal(r.checkpointFamily,family);assert.equal(r.protocolTurns,9);assert.equal(r.actualHostRxFrames,9);assert.equal(r.totalHostRxBytes,445);assert.equal(r.full134ByteFrames,2);assert.equal(r.generatedPayloadBytes,300);assert.equal(r.replyCycles,9000);assert.equal(r.byteCycles,1132);assert.equal(r.finalGuestCycle,574627);
 for(const k of ['actualHostUart','upstreamPhoneStateMachine','oneContinuousHostSession','crcAndIrq'])assert.equal(r[k],true);
 for(const k of ['guestCpuExecuted','rfVerified','guestVerified','unlocks'])assert.equal(r[k],false);
});
test('native phone rejects incorrect stage, duplicate pending turn and non-cycle deadline',async()=>{
 for(const [turn,bytes,cycle] of [[1,[0x52],1],[2,[0x26],1],[1,[0x26],9990001]]){
  const p=await phoneOpen({model:'fouru',binary:phone});try{
   assert.equal(p.request(turn,Uint8Array.from(bytes),cycle),null);assert.equal(p.phase(),'discard-required');assert.equal(p.finish(),false);
  }finally{p.free();}
 }
 const p=await phoneOpen({model:'fouruplus',binary:phone});try{
  assert.equal(p.request(1,Uint8Array.of(0x26),1).delay,9000);assert.equal(p.request(1,Uint8Array.of(0x26),1),null);assert.equal(p.phase(),'discard-required');assert.equal(p.advance(9001),0);
 }finally{p.free();}
 const q=await phoneOpen({model:'fouru',binary:phone});try{
  assert.equal(q.request(1,Uint8Array.of(0x26),100).delay,9000);assert.equal(q.advance(9101),0);assert.equal(q.phase(),'discard-required');assert.equal(q.delivery(),null);
 }finally{q.free();}
});
test('mid-flight host/phone cancellation cannot reconnect or deliver, rearm requires prior consumed IRQ',async()=>{
 const h=await hostOpen({model:'fouruplus',binary:plus}),p=await phoneOpen({model:'fouruplus',binary:phone});try{
  assert(h.connect());assert(h.writeGuest(0x26));assert(h.startGuest());assert(h.advance(1));
  const tx=h.take(),t=Number(h.cycles()),plan=p.request(tx.turn,tx.bytes,t);
  assert(h.offer(tx.turn,plan.bytes,plan.crc));assert.equal(h.nextTurn(),false);assert(h.advance(4096));assert(h.abort());assert.equal(h.advance(1),false);
  assert.equal(h.state(),'discard-required');assert.equal(h.connect(),false);assert.equal(h.readGuest(),null);assert.equal(h.nextTurn(),false);
  p.free();assert.throws(()=>p.advance(t+9000),/closed/);
 }finally{h.free();p.free();}
});
test('model and both binaries owned once before awaits; foreign pin/payload refused',async()=>{
 let models=0,hosts=0,phones=0;
 const opts={get model(){return ++models===1?'fouru':'fouruplus';},get hostBinary(){return ++hosts===1?fouru:plus;},get phoneBinary(){phones++;return phone;}};
 assert.equal((await run(opts)).model,'fouru');assert.deepEqual([models,hosts,phones],[1,1,1]);
 const caller={model:'fouruplus',hostBinary:Uint8Array.from(plus),phoneBinary:Uint8Array.from(phone)},pending=run(caller);caller.model='fouru';caller.hostBinary.fill(0);caller.phoneBinary.fill(0);
 assert.equal((await pending).model,'fouruplus');
 await assert.rejects(run({model:'fouru',hostBinary:plus,phoneBinary:phone}),/Wrong exact model/);
 const bad=Uint8Array.from(phone);bad[bad.length-1]^=1;await assert.rejects(run({model:'fouruplus',hostBinary:plus,phoneBinary:bad}),/Wrong exact NFC peer/);
 await assert.rejects(run({model:'fouruplus',hostBinary:plus,phoneBinary:phone,payload:new Uint8Array(1)}),/fixtures only/);
});
