import {instantiateAssertWasi} from './assert-wasi-fixture.mjs';
// Run generated exact guest-facing MMIO probes and each unmodified pinned
// isolated browser candidate. Do not load real firmware or saves.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openColorIrDisposable} from './color-ir-browser-runtime.mjs';
const hash=b=>createHash('sha256').update(b).digest();
const probeBytes=await readFile(process.argv[2]);assert.equal(hash(probeBytes).toString('hex'),'11cc6ed9fba1f13ac4289b5e5b9a9a441001488687961bc73b6eba24af7efc43','exact active-assert probe');
const probe=await WebAssembly.compile(probeBytes);
const binary=await readFile(new URL('./color-ir-native-disposable.wasm',import.meta.url));
const firmware=new Uint8Array(0x800000);
new DataView(firmware.buffer).setUint32(0x400000,0x02000400,true);
const digest=hash(firmware), firmwareSha256=digest.toString('hex');
const cases=[['ps',13],['idl',12]], checkpoints=new Map();
for(const [model,profile] of cases){
 const {exports:e}=(await instantiateAssertWasi(probe)).instance;
 e._initialize();
 const mem=(pos,size)=>new Uint8Array(e.memory.buffer,pos,size);
 mem(e.color_rom(),firmware.length).set(firmware);mem(e.color_digest(),32).set(digest);
 assert.equal(e.color_open(profile,firmware.length),1);
 e.color_ir_fixture_rtc();
 const count=e.color_ir_quiet_save();assert.equal(count,98128);
 checkpoints.set(model,mem(e.color_blob(),count).slice());
 assert.equal(e.color_ir_fixture_lifecycle(profile),0);
 const {exports:o}=(await instantiateAssertWasi(probe)).instance;o._initialize();
 new Uint8Array(o.memory.buffer,o.color_rom(),firmware.length).set(firmware);
 new Uint8Array(o.memory.buffer,o.color_digest(),32).set(digest);
 assert.equal(o.color_open(profile,firmware.length),1);o.color_ir_fixture_rtc();
 assert.equal(o.color_ir_fixture_overrun(profile),0);
 console.log('SYNTHETIC TEST ONLY',model,'unread native RX preserved through exact 21119/21120-cycle deadline; transfer quarantined, no clean checkpoint.');
}
for(const [model] of cases){
 const fresh=()=>openColorIrDisposable({binary,firmware,review:{model,firmwareSha256},disposableConsent:true});
 const good=await fresh(),cross=await fresh();
 const bytes=checkpoints.get(model), other=checkpoints.get(model==='ps'?'idl':'ps');
 try {
  good.restore(bytes);
  assert.deepEqual(good.capture(),bytes);
  assert.throws(()=>cross.restore(other),/Native isolated Color checkpoint rejected/);
  assert.throws(()=>cross.state(),/discarded/);
 }finally{good.free();cross.free();}
 console.log('SYNTHETIC TEST ONLY',model,'exact initial 320-cycle RX/TX scheduling, quiet detach, reattachment follows retained cadence, unread native RX cancellation, closed save/restore; pristine CCP1 restored by pinned candidate, other native model rejected with same generated ROM identity.');
}
