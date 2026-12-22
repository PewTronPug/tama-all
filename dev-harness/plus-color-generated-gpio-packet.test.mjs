import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedPlusColorGpioPacket as prove} from './plus-color-generated-gpio-packet.mjs';
const binary=await readFile(new URL('./plus-color-gpio-native-disposable.wasm',import.meta.url));
test('actual Plus Color native GPIO CPU reconstructs fixed synthetic waveform bytes and restores exactly',async()=>{
 const r=await prove({binary});A.equal(r.model,'pluscolor');A.equal(r.waveform,'synthetic-width-not-retail-IR');A.deepEqual(r.decoded,[0xa5,0x3c,0x81,0x6e]);
 A.equal(r.baselinePc,12583992);A.equal(r.nativePc,12585102);A.equal(r.baselineCycles,'400');A.equal(r.terminalCycles,'99200');
 A.deepEqual(r.stats,[{edges:32,slices:126,cycles:'50800'},{edges:32,slices:121,cycles:'99200'}]);A(r.freshExactNativeRestore&&r.rollbackExact&&r.displacedRetained&&!r.stockVerified&&!r.unlocks);
});
test('Plus Color actual partial cancel, corruption and missed sample fail and restore baseline',async()=>{
 const cancel=await prove({binary,fault:'cancel'});A(cancel.refused&&cancel.quarantined&&cancel.rollbackExact&&cancel.partialObserved===1);
 const bad=await prove({binary,fault:'corrupt'});A(bad.refused&&bad.nativeRamMismatch&&bad.rollbackExact);
 const missed=await prove({binary,fault:'unsampled'});A(missed.refused&&missed.quarantined&&missed.rollbackExact);
});
test('only fixed generated Plus Color software and diagnostic fault accepted',async()=>{
 await A.rejects(prove({binary,model:'idl'}),/Only fixed/);await A.rejects(prove({binary,firmware:new Uint8Array(1)}),/Only fixed/);
 let reads=0;await A.rejects(prove({binary,get fault(){reads++;return 'none'}}),/plain values/);A.equal(reads,0);
 const bad=new Uint8Array(binary);bad[bad.length-1]^=1;await A.rejects(prove({binary:bad}),/fingerprint/);
});
test('fixed Plus Color receiver API owns two ordered host waveform groups and exact native baseline/terminal tokens',async()=>{
 const {openGeneratedPlusColorGpioReceiver:open}=await import('./plus-color-generated-gpio-packet.mjs');
 const g=await open({binary}),all=[g],base=g.checkpoint(),initial=g.inspect(),lcd=g.frame();let terminal;
 const group=(r,i,bytes)=>{A(r.scheduleGroup(i,Uint8Array.from(bytes)));while(r.state()==='pending')r.tick(20);A.equal(r.completedGroups(),i+1);};
 try{
  A.equal(g.model,'pluscolor');A.equal(g.stamp,'SYNTHETIC TEST ONLY');A(g.profile.includes('synthetic'));A.equal(initial.kind,'baseline');A.equal(initial.cycles,'400');
  A.throws(()=>g.scheduleGroup(0,Uint8Array.of(0xa5,0x3c)),/ordered/);g.start();A.throws(()=>g.checkpoint(),/mismatch/);A.throws(()=>g.scheduleGroup(0,Uint8Array.of(1,2)),/fixed generated/);A.throws(()=>g.scheduleGroup(1,Uint8Array.of(0x81,0x6e)),/ordered/);
  group(g,0,[0xa5,0x3c]);A.throws(()=>g.checkpoint(),/mismatch/);group(g,1,[0x81,0x6e]);
  terminal=g.checkpoint();const end=g.inspect(),endLCD=g.frame();A.deepEqual(end.received,[0xa5,0x3c,0x81,0x6e]);A.equal(end.cycles,'99200');g.free();
  const displaced=await g.rebuild(terminal),rolled=await g.rebuild(base);all.push(displaced,rolled);A(displaced.matchesCheckpoint(terminal));A.deepEqual(displaced.inspect(),end);A.deepEqual(displaced.frame(),endLCD);A(rolled.matchesCheckpoint(base));A.deepEqual(rolled.frame(),lcd);
  rolled.start();group(rolled,0,[0x25,0x3c]);group(rolled,1,[0x81,0x6e]);const corrupt=rolled.inspectDiagnostic();A(!corrupt.exact);A.deepEqual(corrupt.received,[0x25,0x3c,0x81,0x6e]);A.throws(()=>rolled.checkpoint(),/mismatch/);rolled.free();
  const canceled=await rolled.rebuild(base);all.push(canceled);canceled.start();A(canceled.scheduleGroup(0,Uint8Array.of(0xa5,0x3c)));canceled.tick();A(canceled.abort());A.equal(canceled.state(),'discard-required');A.throws(()=>canceled.checkpoint(),/quiet/);canceled.free();
  const again=await canceled.rebuild(base);all.push(again);A(again.matchesCheckpoint(base));A(displaced.matchesCheckpoint(terminal));
 }finally{g.releaseCheckpoint(base);if(terminal)g.releaseCheckpoint(terminal);all.forEach(x=>x.free());}
});
