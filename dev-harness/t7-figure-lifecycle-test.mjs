import {instantiateAssertWasi} from './assert-wasi-fixture.mjs';
// Exact original T7 browser-side MMIO probe; generated image/media only.
// Read/restore native snapshots through the separately pinned runtime.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {openDisposableTamaGoFigure} from './t7-figure-browser-runtime.mjs';
const probe=await readFile(process.argv[2]);assert.equal(createHash('sha256').update(probe).digest('hex'),'1c6b151d64e3d56894127709f59ebca000e3ca0d24f309b5ab593d188f4036c1','exact active-assert probe');
const binary=await readFile(new URL('./t7-figure-native-disposable.wasm',import.meta.url));
const {instance:{exports:e}}=await instantiateAssertWasi(probe);
e._initialize();
assert.equal(e.t7_figure_fixture_lifecycle(),0);
const firmware=new Uint8Array(655360);
new DataView(firmware.buffer).setUint16(0x3ffc,0x4000,true);
const hash=b=>createHash('sha256').update(b).digest();
const digest=hash(firmware),media=Uint8Array.of(0x29);
const review={model:'tamago',firmwareSha256:digest.toString('hex'),figureSha256:hash(media).toString('hex'),figureType:1,captureSha256:'1'.repeat(64)};
const mem=(pos,n)=>new Uint8Array(e.memory.buffer,pos,n);
mem(e.t7_rom_buffer(),firmware.length).set(firmware);mem(e.t7_identity_buffer(),32).set(digest);
assert.equal(e.t7_open_local(0,firmware.length),1);
const snapshot=()=>{
 const bytes=new Uint8Array(36+4098+2398);
 bytes.set([84,55,80,49]);
 bytes.set(mem(e.t7_checkpoint_eeprom_buffer(),4098),36);
 bytes.set(mem(e.t7_checkpoint_buffer(),2398),36+4098);
 bytes.set(hash(bytes.subarray(36)),4);
 return bytes;
};
assert.equal(e.t7_capture_pair(),1);
const baseline=snapshot();
assert.equal(e.t7_figure_fixture_lifecycle(),1);
const detached=snapshot();
const fresh=()=>openDisposableTamaGoFigure({binary,firmware,review,disposableConsent:true});
const after=await fresh(),rollback=await fresh(),closing=await fresh();
try{
 await after.restore(detached);
 assert.deepEqual(await after.capture(),detached);
 await rollback.restore(baseline);
 assert.deepEqual(await rollback.capture(),baseline);
 // Close with a reviewed insertion waiting on its hash: native effect
 // must not run and the old guest must never be usable again.
 const props=Object.getOwnPropertyDescriptor(globalThis,'crypto'),real=globalThis.crypto;
 let mark,release;
 const entered=new Promise(r=>mark=r),paused=new Promise(r=>release=r);
 const current=closing.revision();
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{async digest(name,value){
   const sha=await real.subtle.digest(name,value);mark();await paused;return sha;
 }}}});
 try{
   const inserting=closing.insert(media,current);
   await entered;closing.free();release();
   await assert.rejects(inserting,/canceled/);
   assert.throws(()=>closing.eject(current),/discarded/);
   await assert.rejects(closing.capture(),/discarded/);
 }finally{release();Object.defineProperty(globalThis,'crypto',props);}
}finally{after.free();rollback.free();closing.free();}
console.log('SYNTHETIC TEST ONLY: original native Tama-Go SPI pending RX, powered slot and stale/invalid revision refused; clean eject and explicit native EEPROM power-off; byte-identical T7P1 before and after independently restored; close cancels pending insertion.');
