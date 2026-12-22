import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedColorIrPacket as prove} from './color-ir-generated-packet.mjs';
const binary=await readFile(new URL('./color-ir-native-disposable.wasm',import.meta.url));
for(const model of ['idl','ps']){
 test(model+' original compiled S1C33 CPU packets and exact fresh native restore',async()=>{
  const r=await prove({binary,model});
  A.equal(r.model,model);A.equal(r.bytesPerLane,24);A.equal(r.barriers,54);
  A(r.chunks.every(c=>c.length===24&&c.every(n=>n===1)));
  A(r.evidence.every(e=>e.nativeCcp1&&e.cycles==='19906'&&e.ramWitnessOffset===8648));
  A.deepEqual(r.evidence[0].received,Array.from({length:24},(_,i)=>(0xa6-i*29)&255));
  A.deepEqual(r.evidence[1].received,Array.from({length:24},(_,i)=>(0x31+i*37)&255));
  A(r.freshExactNativeRestore&&r.distinctProgramHashes&&!r.stockVerified&&!r.unlocks);
 });
 test(model+' canceled native transport quarantines save, corruption witnesses actual native RAM mismatch',async()=>{
  const canceled=await prove({binary,model,fault:'cancel'});A(canceled.refused&&canceled.quarantined&&!canceled.unlocks);A.deepEqual(canceled.cycles,['737','737']);
  const corrupted=await prove({binary,model,fault:'corrupt'});A(corrupted.refused&&corrupted.nativeRamMismatch&&!corrupted.unlocks);
 });
}
test('generated-only Color packets refuse unsupported model, extra firmware or accessor fields',async()=>{
 await A.rejects(prove({binary,model:'id'}),/Separate/);await A.rejects(prove({binary,model:'ps',firmware:Uint8Array.of(1)}),/Only fixed/);
 let called=0;await A.rejects(prove({binary,get model(){called++;return 'ps'}}),/accessors/);A.equal(called,0);
});
test('strict fixed native per-lane Color peers, owned checkpoint restore and initial guest restart',async()=>{
 const {openGeneratedColorIrPeer:open}=await import('./color-ir-generated-packet.mjs');
 for(const model of ['idl','ps']){
  const peers=await Promise.all([0,1].map(lane=>open({binary,model,lane}))),baseline=peers.map(g=>({pc:g.pc(),cycles:g.cycles(),frame:g.frame()}));const fresh=[],tokens=[];
  try{
   A(peers.every(g=>g.attach()));A(peers.every(g=>!g.attach()));A.throws(()=>peers[0].tick(1000),/exact 20/);
   for(let step=0;step<54;step++){peers.forEach(g=>g.tick(20));const f=peers.map(g=>g.take());for(let i=0;i<2;i++)if(f[i].length)A(peers[1-i].offer(f[i]));}
   A(peers.every(g=>g.pc()===g.terminal&&g.cycles()===19906n));A.throws(()=>peers[0].checkpoint(),/clean detach/);
   A(peers.every(g=>g.detach()));A(peers.every(g=>!g.attach()));tokens.push(...peers.map(g=>g.checkpoint()));
   const end=peers.map(g=>({native:g.inspect(),frame:g.frame()}));
   await A.rejects(peers[0].rebuild(tokens[1]),/different generated Color/);
   peers.forEach(g=>g.free());
   for(let i=0;i<2;i++){
    const g=await peers[i].rebuild(tokens[i]);fresh.push(g);A(g.matchesCheckpoint(tokens[i]));A.deepEqual(g.inspect(),end[i].native);A.deepEqual(g.frame(),end[i].frame);A(!g.attach());
    const restart=await g.rebuildBaseline();fresh.push(restart);A.equal(restart.pc(),baseline[i].pc);A.equal(restart.cycles(),0n);A.deepEqual(restart.frame(),baseline[i].frame);
    A.throws(()=>restart.checkpoint(),/terminal native CPU/);A(g.matchesCheckpoint(tokens[i]));
   }
  }finally{tokens.forEach((t,i)=>peers[i].releaseCheckpoint(t));[...peers,...fresh].forEach(g=>g.free());}
 }
 await A.rejects(open({binary,model:'ps',lane:0,save:Uint8Array.of(1)}),/Only fixed/);
});
test('initialized native Color baseline checkpoint before button-gated IR; exact fresh rollback and canceled partial quarantine',async()=>{
 const {openGeneratedColorIrInitializedPeer:open}=await import('./color-ir-generated-packet.mjs');
 for(const model of ['idl','ps']){
  const guests=await Promise.all([0,1].map(lane=>open({binary,model,lane}))),all=[...guests];
  const base=guests.map(g=>g.checkpoint()),initial=guests.map(g=>({state:g.inspect(),frame:g.frame()})),after=[];
  const pulse=peers=>{peers.forEach(g=>g.tick(20));const f=peers.map(g=>g.take());f.forEach((bytes,i)=>{if(bytes.length)A(peers[1-i].offer(bytes));});return f;};
  try{
   A(initial.every(x=>x.state.kind==='baseline'&&x.state.cycles==='368'));
   A(guests.every(g=>g.attach()));A.throws(()=>guests[0].tick(),/started/);A.throws(()=>guests[0].checkpoint(),/clean native detach/);
   guests.forEach(g=>g.start());A.throws(()=>guests[0].start(),/first attach/);
   for(let i=0;i<55;i++)pulse(guests);
   A(guests.every(g=>g.pc()===g.terminal&&g.cycles()===20643n&&g.detach()));
   after.push(...guests.map(g=>g.checkpoint()));const terminal=guests.map(g=>({state:g.inspect(),frame:g.frame()}));
   A(terminal.every(x=>x.state.kind==='terminal'&&x.state.received.length===24));A(guests.every((g,i)=>!g.matchesCheckpoint(base[i])));
   await A.rejects(guests[0].rebuild(after[1]),/different initialized Color/);
   guests.forEach(g=>g.free());
   const recovered=await Promise.all(guests.map((g,i)=>g.rebuild(after[i])));all.push(...recovered);
   const rolled=await Promise.all(guests.map((g,i)=>g.rebuild(base[i])));all.push(...rolled);
   for(let i=0;i<2;i++){
    A(recovered[i].matchesCheckpoint(after[i]));A.deepEqual(recovered[i].inspect(),terminal[i].state);A.deepEqual(recovered[i].frame(),terminal[i].frame);
    A(rolled[i].matchesCheckpoint(base[i]));A.deepEqual(rolled[i].inspect(),initial[i].state);A.deepEqual(rolled[i].frame(),initial[i].frame);
    A(rolled[i].attach());rolled[i].start();
   }
   // Interrupt while the original native host has delivered a byte but
   // guest has not consumed it; neither side may produce a checkpoint.
   let pending=false;for(let i=0;i<5&&!pending;i++){const f=pulse(rolled);pending=f.every(x=>x.length>0);}
   A(pending);for(const g of rolled){const c=g.cycles();A(g.detach());A.equal(g.cycles(),c);A.equal(g.state(),'discard-required');A.throws(()=>g.checkpoint(),/clean native detach/);g.free();}
   for(let i=0;i<2;i++){const r=await rolled[i].rebuild(base[i]);all.push(r);A(r.matchesCheckpoint(base[i]));A.deepEqual(r.inspect(),initial[i].state);A(recovered[i].matchesCheckpoint(after[i]));}
  }finally{base.forEach((t,i)=>guests[i].releaseCheckpoint(t));after.forEach((t,i)=>guests[i].releaseCheckpoint(t));all.forEach(g=>g.free());}
 }
});
