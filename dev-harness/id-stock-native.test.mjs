import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {openIdStockNative,instantiateIdStockSoftware,replayIdStockNative,parseIdStockTrace} from './id-stock-native.mjs';
const binary=await readFile(new URL('./id-stock-native.wasm',import.meta.url)),probe=await readFile(new URL('./id-stock-native-probe.wasm',import.meta.url));
const firmware=new Uint8Array(0x400000);new DataView(firmware.buffer).setUint32(0,0x00c907fa,true);
const hash=b=>createHash('sha256').update(b).digest('hex'),firmwareSha256=hash(firmware);
const args={binary,firmware,firmwareSha256,authorized:true};
const json=t=>new TextEncoder().encode(JSON.stringify(t));
test('real original native guest-shaped checkpoint exact fresh restore; unread cannot be captured',async()=>{
 const a=await openIdStockNative(args);
 try{const cp=await a.capture(),b=await openIdStockNative({...args,checkpoint:cp});
  try{assert.deepEqual(await b.capture(),cp);assert.deepEqual(a.frame(),b.frame());}finally{b.free();}
  assert(a.attach());assert(a.offer(19));assert.deepEqual(a.stats(),{offered:1,consumed:0,drained:0,waiting:1});assert(!a.finish());assert.equal(a.state(),'discard-required');await assert.rejects(a.capture(),/quiet/);
 }finally{a.free();}
});
test('actual original native C register read counts consumption; unread detach faults',async()=>{
 const e=await instantiateIdStockSoftware(new Uint8Array(probe),'a328e69b8fcdcd51eec875aa5a82528ad440387396ea9c7371a73db70dbc7a67');
 new Uint8Array(e.memory.buffer,e.id_stock_rom(),firmware.length).set(firmware);assert.equal(e.id_stock_open(),1);assert.equal(e.id_stock_probe(),1);
});
test('reject wrong model raw checkpoint, corrupt software and generated unmatched TX',async()=>{
 const a=await openIdStockNative(args);try{const cp=await a.capture();
  await assert.rejects(openIdStockNative({...args,checkpoint:new Uint8Array([67,67,80,49])}),/matching private/);
  await assert.rejects(openIdStockNative({...args,binary:probe}),/Unknown original/);
  const t={schema:'original-id-native-uart-receive-v1',model:'id',profile:'original-id-4MiB',firmwareSha256,baselineStateSha256:cp.stateSha256,baselineFlashSha256:cp.flashSha256,steps:[{op:'rx',at:0,byte:19},{op:'tx',at:0,byte:21},{op:'tick',at:0,cycles:1,after:1}]},capture=json(t);
  assert.equal(parseIdStockTrace(capture).rx,1);
  await assert.rejects(replayIdStockNative({...args,baseline:cp,capture,captureSha256:hash(capture),revision:'GENERATED ONLY'}),/TX mismatch/);
  const wrong={...t,model:'idl'};assert.throws(()=>parseIdStockTrace(json(wrong)),/Exact original/);
 }finally{a.free();}
});
test('SYNTHETIC TEST ONLY: actual original CPU echoes opaque byte through native UART; exact fresh and rollback',async()=>{
 const {generatedOriginalIdEchoFirmware}=await import('./s1c33-generated-ir-fixtures.mjs');
 const fw=generatedOriginalIdEchoFirmware(),sha=hash(fw),opts={binary,firmware:fw,firmwareSha256:sha,authorized:true};
 const a=await openIdStockNative(opts);
 try{a.tick(1000);const cp=await a.capture();assert(a.attach());assert(a.offer(41));const start=a.cycles();a.tick(5000);const after=Number(a.cycles()-start);assert.equal(a.take(),41);assert(a.finish());
  const t={schema:'original-id-native-uart-receive-v1',model:'id',profile:'original-id-4MiB',firmwareSha256:sha,baselineStateSha256:cp.stateSha256,baselineFlashSha256:cp.flashSha256,steps:[{op:'rx',at:0,byte:41},{op:'tick',at:0,cycles:5000,after},{op:'tx',at:after,byte:41}]},capture=json(t);
  const result=await replayIdStockNative({...opts,baseline:cp,capture,captureSha256:hash(capture),revision:'GENERATED ONLY',fixtureMode:'synthetic'});
  assert.equal(result.receipt.stamp,'SYNTHETIC TEST ONLY');assert(result.receipt.freshNativeCheckpointExact&&result.receipt.rollbackNativeCheckpointExact);assert.equal(result.receipt.rx,1);assert.equal(result.receipt.tx,1);assert(!result.receipt.guestVerified&&!result.receipt.unlocks);assert.deepEqual(result.beforeFrame,result.rollbackFrame);
 }finally{a.free();}
});
test('original iD 4MiB actual native paced 24-byte packet per lane, exact checkpoints and negative receiver faults',async()=>{
 const {proveGeneratedOriginalIdPacket:prove}=await import('./id-stock-native.mjs');
 const r=await prove({binary});assert.equal(r.profile,'original-id-4MiB');assert.equal(r.packetBytes,24);assert.equal(r.barriers,98);
 assert(r.chunks.every(c=>c.length===24&&c.every(n=>n===1)));assert.deepEqual(r.nativeBaselineCycles,['1024','1024']);
 assert(r.stats.every(s=>s.offered===24&&s.consumed===24&&s.drained===24&&s.waiting===0));
 assert(r.witnesses.every(w=>w.cycles==='51200'&&w.ramWitnessOffset===2452&&w.nativePc===12584590));
 assert.deepEqual(r.witnesses[0].received,Array.from({length:24},(_,i)=>(0xd2-i*31)&255));
 assert.deepEqual(r.witnesses[1].received,Array.from({length:24},(_,i)=>(0x19+i*53)&255));
 assert(r.freshExactNativeRestore&&r.rollbackExact&&r.displacedRetained&&r.flashUnchanged&&!r.stockVerified&&!r.unlocks);
 const cancel=await prove({binary,fault:'cancel'});assert(cancel.refused&&cancel.quarantined&&cancel.freshBaselineExact);assert.deepEqual(cancel.cycles,['3072','3072']);
 const corrupt=await prove({binary,fault:'corrupt'});assert(corrupt.refused&&corrupt.nativeRamMismatch);
 await assert.rejects(prove({binary,model:'idl'}),/Only fixed/);await assert.rejects(prove({binary,firmware:Uint8Array.of(1)}),/Only fixed/);
 await assert.rejects(prove({binary:probe}),/Unknown original/);
});
test('fixed generated original iD individual peers: actual native baseline/terminal owned checkpoint and canceled rollback',async()=>{
 const {openGeneratedOriginalIdPeer:open}=await import('./id-stock-native.mjs');
 const peers=await Promise.all([0,1].map(lane=>open({binary,lane}))),all=[...peers],base=await Promise.all(peers.map(g=>g.checkpoint())),after=[];
 const baseline=await Promise.all(peers.map(async g=>({state:await g.inspect(),frame:g.frame()})));
 const pulse=gs=>{gs.forEach(g=>g.tick(512));const f=gs.map(g=>g.take());f.forEach((v,i)=>{if(v.length)assert(gs[1-i].offer(v));});return f;};
 try{
  assert(baseline.every(x=>x.state.kind==='baseline'&&x.state.cycles==='1024'));
  peers.forEach(g=>{assert(g.attach());assert.throws(()=>g.tick(512),/active bounded/);g.start();});
  for(let n=0;n<98;n++)pulse(peers);
  assert(peers.every(g=>g.cycles()===51200n&&g.finish()));after.push(...await Promise.all(peers.map(g=>g.checkpoint())));
  const end=await Promise.all(peers.map(async g=>({state:await g.inspect(),frame:g.frame()})));
  assert(end.every(x=>x.state.kind==='terminal'&&x.state.received.length===24));
  await assert.rejects(peers[0].rebuild(after[1]),/different generated original/);
  peers.forEach(g=>g.free());
  const displaced=await Promise.all(peers.map((g,i)=>g.rebuild(after[i]))),rolled=await Promise.all(peers.map((g,i)=>g.rebuild(base[i])));all.push(...displaced,...rolled);
  for(let i=0;i<2;i++){
   assert(await displaced[i].matchesCheckpoint(after[i]));assert.deepEqual(await displaced[i].inspect(),end[i].state);assert.deepEqual(displaced[i].frame(),end[i].frame);
   assert(await rolled[i].matchesCheckpoint(base[i]));assert.deepEqual(await rolled[i].inspect(),baseline[i].state);assert.deepEqual(rolled[i].frame(),baseline[i].frame);
   assert(rolled[i].attach());rolled[i].start();
  }
  let received=false;for(let i=0;i<6&&!received;i++)received=pulse(rolled).every(x=>x.length===1);
  assert(received);
  for(const g of rolled){assert(!g.finish());assert.equal(g.state(),'discard-required');await assert.rejects(g.checkpoint(),/clean detached/);g.free();}
  for(let i=0;i<2;i++){const b=await rolled[i].rebuild(base[i]);all.push(b);assert(await b.matchesCheckpoint(base[i]));assert(await displaced[i].matchesCheckpoint(after[i]));}
 }finally{base.forEach((t,i)=>peers[i].releaseCheckpoint(t));after.forEach((t,i)=>peers[i].releaseCheckpoint(t));all.forEach(g=>g.free());}
 await assert.rejects(open({binary,lane:0,model:'idl'}),/Only fixed/);
 const canceled=await open({binary,lane:0});const pending=canceled.checkpoint();canceled.free();await assert.rejects(pending,/canceled|closed/i);
 const release=await open({binary,lane:0}),t=await release.checkpoint();const rebuild=release.rebuild(t);release.releaseCheckpoint(t);await assert.rejects(rebuild,/released during rebuild/);
 const t2=await release.checkpoint(),compare=release.matchesCheckpoint(t2);release.releaseCheckpoint(t2);await assert.rejects(compare,/released during comparison/);release.free();
});
