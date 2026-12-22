import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openGeneratedParadisePacketGuest,proveGeneratedParadisePacketPair} from './paradise-full-generated-packet.mjs';
const dir=process.env.PARADISE_FULL_CANDIDATE;
const files=async()=>({js:await readFile(dir+'/pocketpet_wasm.js'),wasm:await readFile(dir+'/normalized.wasm')});
test('full native packet SRAM exchange exceeds FIFO via bounded paced barriers',{skip:!dir},async()=>{
 const r=await proveGeneratedParadisePacketPair(await files());
 A.equal(r.packetBytes,36);A(r.quiet.queuesEmpty&&r.quiet.trackedDiscardsUnchanged&&r.quiet.sessionEpochUnchanged);
 A(r.chunkSizes.every(l=>l.length>3&&l.reduce((a,b)=>a+b,0)===36&&l.every(n=>n<=12)));
 A(r.lanes.every(l=>l.consumed===36&&l.received.length===36&&l.cycles==="91213"));
 A.equal(r.steps,19);A.deepEqual(r.lanes[0].received,Array.from({length:36},(_,i)=>(0xa6-i*29)&255));A.deepEqual(r.lanes[1].received,Array.from({length:36},(_,i)=>(0x31+i*37)&255));A(!r.stockVerified&&!r.unlocks);
});
test('full generated packet rejects reorder, bounded truncated stream, cancel, oversized native input',{skip:!dir},async()=>{
 const input=await files();
 for(const fault of ['reorder','truncate','cancel']){const r=await proveGeneratedParadisePacketPair({...input,fault});A(r.refused&&r.detached&&r.queuesEmpty&&r.noFurtherCpuTick&&!r.stockVerified&&!r.unlocks);}
 await A.rejects(openGeneratedParadisePacketGuest({...input,lane:0,save:Uint8Array.of(1)}),/Only generated/);
 await A.rejects(proveGeneratedParadisePacketPair({...input,firmware:Uint8Array.of(1)}),/Only generated/);
 const g=await openGeneratedParadisePacketGuest({...input,lane:0});
 try{A.throws(()=>g.tick(1000),/50 microsecond/);A.throws(()=>g.wire_rx(new Uint8Array(17)),/bound/);A.deepEqual([...g.wire_pending()],[0,0,0,0]);}finally{g.free();}
});
test('native packet checkpoint exact terminal reconstruction and rollback; canceled partial transfer cannot checkpoint',{skip:!dir},async()=>{
 const input=await files(),a=await openGeneratedParadisePacketGuest({...input,lane:0}),b=await openGeneratedParadisePacketGuest({...input,lane:1});
 let restoredA,restoredB,rolledA,rolledB,canceledA,canceledB,afterA,afterB;
 const baselineA=a.checkpoint(),baselineB=b.checkpoint(),oldLCD=[a.lcd(),b.lcd()];
 try{
  A.throws(()=>a.rebuild(baselineB),/different generated packet/);A(oldLCD.every(x=>x.length>0));
  const pulse=(l,r)=>{l.tick();r.tick();const x=l.wire_take(),y=r.wire_take();if(x.length)A(r.wire_rx(x));if(y.length)A(l.wire_rx(y));};
  pulse(a,b);
  A.throws(()=>a.checkpoint(),/empty native wire queues/);
  A.throws(()=>b.rebuild(baselineB),/empty native wire queues/);
  for(let step=1;step<19;step++)pulse(a,b);
  afterA=a.checkpoint();afterB=b.checkpoint();
  const stateA=a.inspect(),stateB=b.inspect(),lcdA=a.lcd(),lcdB=b.lcd();
  A.equal(stateA.cycles,'91213');A.equal(stateB.cycles,'91213');A.equal(stateA.consumed,36);A.equal(stateB.consumed,36);
  A(!a.matchesCheckpoint(baselineA));A(!b.matchesCheckpoint(baselineB));
  a.free();b.free();restoredA=a.rebuild(afterA);restoredB=b.rebuild(afterB);
  A(restoredA.matchesCheckpoint(afterA));A(restoredB.matchesCheckpoint(afterB));
  A.deepEqual(restoredA.inspect(),{...stateA,consumed:0});A.deepEqual(restoredB.inspect(),{...stateB,consumed:0});
  A.deepEqual(restoredA.lcd(),lcdA);A.deepEqual(restoredB.lcd(),lcdB);
  rolledA=restoredA.rebuild(baselineA);rolledB=restoredB.rebuild(baselineB);
  A(rolledA.matchesCheckpoint(baselineA));A(rolledB.matchesCheckpoint(baselineB));
  A(restoredA.matchesCheckpoint(afterA));A(restoredB.matchesCheckpoint(afterB));
  A.deepEqual(rolledA.lcd(),oldLCD[0]);A.deepEqual(rolledB.lcd(),oldLCD[1]);
  pulse(rolledA,rolledB);pulse(rolledA,rolledB);
  const cycleA=rolledA.cpu().cycles,cycleB=rolledB.cpu().cycles;
  A(rolledA.wire_clear());A(rolledB.wire_clear());A.equal(rolledA.cpu().cycles,cycleA);A.equal(rolledB.cpu().cycles,cycleB);
  A.deepEqual([...rolledA.wire_pending()],[0,0,0,0]);A.deepEqual([...rolledB.wire_pending()],[0,0,0,0]);
  A.throws(()=>rolledA.checkpoint(),/complete ordered native exchange/);
  A.throws(()=>rolledB.checkpoint(),/complete ordered native exchange/);
  rolledA.free();rolledB.free();canceledA=rolledA.rebuild(baselineA);canceledB=rolledB.rebuild(baselineB);
  A(canceledA.matchesCheckpoint(baselineA));A(canceledB.matchesCheckpoint(baselineB));
  A.equal(canceledA.inspect().cycles,'0');A.equal(canceledB.inspect().cycles,'0');
  A(restoredA.matchesCheckpoint(afterA));A(restoredB.matchesCheckpoint(afterB));
  a.releaseCheckpoint(afterA);b.releaseCheckpoint(afterB);
  A.throws(()=>restoredA.rebuild(afterA),/released/);
 }finally{if(afterA)a.releaseCheckpoint(afterA);if(afterB)b.releaseCheckpoint(afterB);a.releaseCheckpoint(baselineA);b.releaseCheckpoint(baselineB);[a,b,restoredA,restoredB,rolledA,rolledB,canceledA,canceledB].forEach(g=>g?.free());}
});
