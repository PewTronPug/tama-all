import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedNfcCpuPacket as prove} from './nfc-generated-cpu-packet.mjs';
const bins={};for(const model of ['fouru','fouruplus'])bins[model]=await readFile(new URL('./'+model+'-pn512-paced-disposable.wasm',import.meta.url));
const received=[22,53,152,34,1,97,144,253,69,195,115,132,225,100,209,140,242,14,87,154,104,123,192,23,105,47,59,194];
for(const model of ['fouru','fouruplus']){
 test(model+' actual native S1C33 PN512 FIFO/CRC/IRQ two-turn generated receive and exact own-family checkpoint',async()=>{
  const r=await prove({binary:bins[model],model});
  A.equal(r.format,model==='fouru'?'4UQ1':'CCP1');A.deepEqual(r.requests,[[49,82,167,0],[130,68,254,101]]);A.deepEqual(r.received,received);A.deepEqual(r.rxIrqWitness,[96,96]);
  A.equal(r.ramWitnessOffset,model==='fouru'?8620:8648);A.equal(r.baselineCycles,'600');A.equal(r.terminalCycles,'44401');A.equal(r.nativePc,33556602);A.equal(r.steps,73);
  A.deepEqual(r.consumption,{completedTurns:2,receiveBytes:28});A(r.freshNativeExact&&r.rollbackExact&&r.displacedRetained&&!r.stockVerified&&!r.unlocks);
 });
 test(model+' native partial cancel and corrupted response reject, actual baseline exact',async()=>{
  const cancel=await prove({binary:bins[model],model,fault:'cancel'});A(cancel.refused&&cancel.quarantined&&cancel.rollbackExact&&cancel.partialConsumed===1);
  const corrupt=await prove({binary:bins[model],model,fault:'corrupt'});A(corrupt.refused&&corrupt.nativeRamMismatch&&corrupt.rollbackExact);
 });
}
test('fixed generated PN512 CPU refuses cross-family software, arbitrary firmware or accessor input',async()=>{
 await A.rejects(prove({binary:bins.fouru,model:'fouruplus'}),/identity/);
 await A.rejects(prove({binary:bins.fouruplus,model:'fouru'}),/identity/);
 await A.rejects(prove({binary:bins.fouru,model:'fouru',firmware:new Uint8Array(1)}),/Fixed generated/);
 let reads=0;await A.rejects(prove({binary:bins.fouru,get model(){reads++;return 'fouru'}}),/plain values/);A.equal(reads,0);
});
test('fixed generated PN512 signed-response receiver freezes unresolved native request and owns exact baseline/terminal same-family tokens',async()=>{
 const {openGeneratedNfcCpuReceiver:open}=await import('./nfc-generated-cpu-packet.mjs');
 const expectedResponses=[Uint8Array.from(received.slice(0,12)),Uint8Array.from(received.slice(14,26))];
 for(const model of ['fouru','fouruplus']){
  const g=await open({binary:bins[model],model}),all=[g],base=g.checkpoint(),initial=g.inspect(),lcd=g.frame();let terminal;
  const pump=(r,corrupt=false)=>{r.start();for(let n=0;n<73;n++){r.tick(20);const tx=r.take();if(tx){const cycles=r.cycles();A.throws(()=>r.tick(20),/unresolved host response/);A.equal(r.cycles(),cycles);A.equal(r.take(),null);const response=expectedResponses[tx.turn-1].slice();if(corrupt&&tx.turn===1)response[0]^=1;A.throws(()=>r.offer(tx.turn,Uint8Array.of(...new Uint8Array(12))),/exact generated/);A(r.offer(tx.turn,response));}}A(r.finish());};
  try{
   A.equal(g.model,model);A.equal(g.profile,'generated-pn512-cpu-two-turn-v1');A.equal(initial.cycles,'600');
   pump(g);terminal=g.checkpoint();const end=g.inspect(),endLCD=g.frame();A.deepEqual(end.received,received);A.deepEqual(end.rxIrqWitness,[96,96]);A.equal(end.cycles,'44401');g.free();
   const displaced=await g.rebuild(terminal),rolled=await g.rebuild(base);all.push(displaced,rolled);A(displaced.matchesCheckpoint(terminal));A.deepEqual(displaced.inspect(),end);A.deepEqual(displaced.frame(),endLCD);A(rolled.matchesCheckpoint(base));A.deepEqual(rolled.frame(),lcd);
   pump(rolled,true);const corrupt=rolled.inspectDiagnostic();A(!corrupt.exact);A.equal(corrupt.received[0],received[0]^1);A.throws(()=>rolled.checkpoint(),/mismatch/);rolled.free();
   const canceled=await rolled.rebuild(base);all.push(canceled);canceled.start();for(let n=0;n<10;n++){canceled.tick(20);const tx=canceled.take();if(tx){const before=canceled.cycles();A(canceled.abort());A.equal(canceled.cycles(),before);break;}}A.equal(canceled.state(),'discard-required');A.throws(()=>canceled.checkpoint(),/quiet/);canceled.free();
   const again=await canceled.rebuild(base);all.push(again);A(again.matchesCheckpoint(base));A(displaced.matchesCheckpoint(terminal));
  }finally{g.releaseCheckpoint(base);if(terminal)g.releaseCheckpoint(terminal);all.forEach(x=>x.free());}
 }
});
