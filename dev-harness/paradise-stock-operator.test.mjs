import {test} from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {stageParadiseOperatorFixtures as stage,makeParadiseOperator as make} from './paradise-stock-operator.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=new Uint8Array(0x1000000);raw[1]=17;const expected=sha(raw);
const fixture=(over={})=>({model:'paradise',edition:'water',revision:'generated',reviewRef:'generated only',sha256:expected,firmware:raw,...over});
const play=()=>({action:'playdate',sender:fixture(),receiver:fixture(),authorized:true});
test('operator stages independently expected identity, immutable bytes and same exact edition/revision; never guesses stock',async()=>{
 const src=raw.slice();const promise=stage({...play(),sender:fixture({firmware:src})});src.fill(42);const fixtures=await promise;
 assert.equal(fixtures.sender.firmware[1],17);fixtures.sender.firmware.fill(0);fixtures.receiver.firmware.fill(0);
 await assert.rejects(stage({...play(),authorized:false}),/authorize/);
 await assert.rejects(stage({...play(),receiver:fixture({edition:'sky'})}),/same exact/);
 await assert.rejects(stage({...play(),receiver:fixture({revision:'different'})}),/same exact/);
 await assert.rejects(stage({...play(),receiver:fixture({sha256:'1'.repeat(64)})}),/same exact/);
 const other=raw.slice();other[0]=99;await assert.rejects(stage({...play(),receiver:fixture({firmware:other})}),/does not match/);
 const lab=raw.slice(),m=(at,s)=>lab.set(new TextEncoder().encode(s),at);
 m(0,'SONIXDEV');new DataView(lab.buffer).setUint32(0x1f8,0x5a5a0033,true);
 m(0x100000,'SN_FWIN\0v1.0.00');m(0x186a40,'SONIXDEV');m(0x18b7b3,'PSID_YD03_MYLAB_CHARA');
 const labFixture={model:'mylab',edition:'my-lab',revision:'v1.0.00',reviewRef:'generated lab identity',firmware:lab,sha256:sha(lab),key:1};
 await assert.rejects(stage({action:'food',sender:labFixture,receiver:fixture(),authorized:true}),/Neon/);
 await assert.rejects(stage({action:'gift',sender:{...labFixture,key:undefined},receiver:fixture(),authorized:true}),/local boot key/);
 const owned=await stage({action:'gift',sender:labFixture,receiver:fixture(),authorized:true});assert.equal(owned.sender.firmware.length,0x1000000);
 for(const f of Object.values(owned))f.firmware.fill(0);
});
class GeneratedGuest{
 static freed=0;
 constructor(){this.epoch=0n;this.cycles=0;this.counter=0;this.pending=[];this.out=[];this.consumed=0;this.attached=false;}
 load_paradise(){this.epoch++;}
 load_mylab_native(){this.epoch++;}
 set_rom_name(){this.epoch++;}
 width(){return 2;}height(){return 2;}frame(){return new Uint8Array(16).fill(this.counter);}
 execution_cycles(){return BigInt(this.cycles);}rtc_seconds(){return Math.floor(this.cycles/1000000);}
 tick(us){this.cycles+=us;if(this.attached){if(!this.sent){this.out.push(17);this.sent=true;}this.counter+=this.pending.length;this.consumed+=this.pending.length;this.pending=[];}}
 input(){}
 wire_clear(){this.epoch++;this.out=[];this.pending=[];this.consumed=0;this.sent=false;this.attached=true;return true;}
 wire_status(){return Uint32Array.of(461538,0,0,0,this.consumed,0,0);}
 wire_pending(){return Uint32Array.of(0,this.pending.length,0,this.out.length);}
 wire_discard_status(){return new BigUint64Array(2);}
 wire_session_epoch(){return BigUint64Array.of(this.epoch,this.epoch,BigInt(this.cycles));}
 wire_take(){const x=Uint8Array.from(this.out);this.out=[];return x;}
 wire_rx(bytes){this.pending.push(...bytes);return true;}
 save(){return new TextEncoder().encode(JSON.stringify({counter:this.counter,cycles:this.cycles}));}
 restore(bytes){const x=JSON.parse(new TextDecoder().decode(bytes));this.counter=x.counter;this.cycles=x.cycles;this.epoch++;}
 free(){GeneratedGuest.freed++;}
}
test('generated operator goes through real state-machine branches, reload and exact rollback, not stock proof',async()=>{
 const staged=await stage(play()),s=make(GeneratedGuest,staged,'playdate');
 try{
  assert.equal(s.receipt().stamp,'SYNTHETIC TEST ONLY');
  await assert.rejects(s.reload(),/stage/);await assert.rejects(s.baseline(''),/observation/);
  await s.baseline('Generated before state');s.step(2);
  await assert.rejects(s.seal(''),/observation/);assert.equal(s.receipt().phase,'linked');
  const sealed=await s.seal('Generated receiver changed');assert.equal(sealed.wire.labBytes,1);assert.equal(sealed.wire.paradiseBytes,1);
  assert.equal(sealed.quiet.losslessVerified,false);assert.notEqual(sealed.checkpoints.post.receiver.sha256,sealed.checkpoints.baseline.receiver.sha256);
  const reloaded=await s.reload();assert.equal(reloaded.checkpoints.post.receiver.freshDigest,reloaded.checkpoints.post.receiver.sha256);
  await assert.rejects(s.rollback(),/observation/);await s.recordReload('Generated changed after fresh restore');
  const rolled=await s.rollback();assert.equal(rolled.checkpoints.rollback.receiver.baselineMatch,true);assert(s.displaced('receiver').length>0);
  const final=await s.recordRollback('Generated baseline restored');assert.equal(final.guestVerified,false);assert.equal(final.unlocks,false);
  assert.equal(final.observations.baseline.lanes.receiver.frameSha256,final.observations['rolled-back'].lanes.receiver.frameSha256);
  assert(!JSON.stringify(final).includes('firmware'));
 }finally{s.dispose();}
 assert.equal(staged.sender.firmware[1],0);assert.equal(raw[1],17);
});
test('operator abort frees both disposable guests and erases owned local firmware',async()=>{
 const c=new AbortController(),staged=await stage(play()),s=make(GeneratedGuest,staged,'playdate',c.signal);const before=GeneratedGuest.freed;
 c.abort();assert.equal(GeneratedGuest.freed,before+2);assert.equal(staged.sender.firmware[1],0);assert.throws(()=>s.frame('receiver'),/canceled/);
});

test('pinned opener snapshots action, cancel owner and runtime bytes before asynchronous verification',{skip:!process.env.PARADISE_LINK_ROOM_CANDIDATE_DIST},async()=>{
 const {readFile}=await import('node:fs/promises'),{join}=await import('node:path'),{openParadiseStockOperator:open}=await import('./paradise-stock-operator.mjs');
 const dir=process.env.PARADISE_LINK_ROOM_CANDIDATE_DIST;
 const js=new Uint8Array(await readFile(join(dir,'pocketpet_wasm.js'))),wasm=new Uint8Array(await readFile(join(dir,'normalized.wasm')));
 const owner=new AbortController(),options={...play(),js,wasm,signal:owner.signal};
 const original=crypto.subtle.digest.bind(crypto.subtle);let release,entered;
 const arrived=new Promise(r=>entered=r),held=new Promise(r=>release=r);
 crypto.subtle.digest=async(...args)=>{if(args[1]?.byteLength===js.byteLength){entered();await held;}return original(...args);};
 try{const promise=open(options);await arrived;options.action='food';options.signal=new AbortController().signal;js.fill(0);wasm.fill(0);owner.abort();release();await assert.rejects(promise,/canceled/);}
 finally{release();crypto.subtle.digest=original;}
});

test('manual cold import binds both native checkpoints to exact prior reviewed identity; never reuses claimed wire proof',async()=>{
 const first=make(GeneratedGuest,await stage(play()),'playdate');let prior,baseline={},post={};
 try{await first.baseline('Before generated guest');first.step(2);prior=JSON.stringify(await first.seal('After generated guest'));
  for(const role of ['sender','receiver']){baseline[role]=first.checkpoint(role,'baseline');post[role]=first.checkpoint(role,'post');}
 }finally{first.dispose();}
 const second=make(GeneratedGuest,await stage(play()),'playdate');
 try{const resumed=await second.resumeCold({receiptText:prior,baseline,post});assert.equal(resumed.phase,'reloaded');
  assert.equal(resumed.coldImport.priorWireUnverified,true);assert.equal(resumed.coldImport.browserProcessIndependentlyVerified,false);assert.equal(resumed.wire,null);
  assert.equal(resumed.checkpoints.post.receiver.freshDigest,resumed.checkpoints.post.receiver.sha256);
  await second.recordReload('Fresh generated guest observation');const rolled=await second.rollback();assert.equal(rolled.checkpoints.rollback.receiver.baselineMatch,true);
  assert.equal(rolled.guestVerified,false);
 }finally{second.dispose();}
 const bad=make(GeneratedGuest,await stage(play()),'playdate');const tampered=baseline.receiver.slice();tampered[0]^=1;
 await assert.rejects(bad.resumeCold({receiptText:prior,baseline:{...baseline,receiver:tampered},post}),/SHA-256 mismatch/);assert.equal(bad.receipt().phase,'closed');
});
