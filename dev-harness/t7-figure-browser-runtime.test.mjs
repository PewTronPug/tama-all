import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDisposableTamaGoFigure} from './t7-figure-browser-runtime.mjs';
const binary=new Uint8Array(readFileSync(new URL('./t7-figure-native-disposable.wasm',import.meta.url)));
const firmware=new Uint8Array(655360),media=Uint8Array.of(7,9);
new DataView(firmware.buffer).setUint16(0x3ffc,0x4000,true);
const hash=b=>createHash('sha256').update(b).digest('hex');
const review={model:'tamago',firmwareSha256:hash(firmware),figureSha256:hash(media),figureType:1,captureSha256:'1'.repeat(64)};
const setup=()=>openDisposableTamaGoFigure({binary,firmware,review,disposableConsent:true});
test('actual private browser ABI: insert, no attached checkpoint, safely eject, exact cold restore',async()=>{
 const c=await setup(),fresh=await setup();
 try{
   const empty=c.revision(),prior=await c.capture();
   assert(await c.insert(media,empty));
   assert.notEqual(c.revision(),empty);assert(!await c.insert(media,empty));assert(!await c.insert(media,c.revision()));assert(!c.eject(empty));
   await assert.rejects(c.capture(),/ejected/);
   assert(c.eject(c.revision()));
   const checkpoint=await c.capture();assert.deepEqual(checkpoint,prior);
   await fresh.restore(checkpoint);assert.deepEqual(await fresh.capture(),checkpoint);
   assert(!c.guestVerified&&!c.unlocks);
 }finally{c.free();fresh.free();}
});
test('foreign model, modified runtime and wrong media are rejected',async()=>{
 const changed=binary.slice();changed[changed.length-1]^=1;
 await assert.rejects(openDisposableTamaGoFigure({binary:changed,firmware,review,disposableConsent:true}),/identity/);
 await assert.rejects(openDisposableTamaGoFigure({binary,firmware,review:{...review,model:'friends'},disposableConsent:true}),/Tama-Go/);
 const c=await setup();try{await assert.rejects(c.insert(Uint8Array.of(7),c.revision()),/media/);}finally{c.free();}
});
test('actual runtime restore owns guest across pending digest and closes on native rejection',async()=>{
 const a=await setup(),b=await setup(),bad=await setup(),badDigest=await setup();
 const real=globalThis.crypto,descriptor=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 let release,started;
 const waiting=new Promise(resolve=>{release=resolve;}),active=new Promise(resolve=>{started=resolve;});
 try{
   const original=await a.capture(),revision=b.revision();
   Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{async digest(name,bytes){
     if(bytes.byteLength===original.length-36){started();await waiting;}
     return real.subtle.digest(name,bytes);
   }}}});
   const restoring=b.restore(original);
   await active;
   await assert.rejects(b.insert(media,revision),/current native Tama-Go operation/);
   await assert.rejects(b.capture(),/current native Tama-Go operation/);
   assert.throws(()=>b.tick(5),/current native Tama-Go operation/);
   assert.throws(()=>b.eject(revision),/current native Tama-Go operation/);
   release();await restoring;
   Object.defineProperty(globalThis,'crypto',descriptor);
   assert.deepEqual(await b.capture(),original);
   const damaged=original.slice();damaged[36+4098]=0;
   damaged.set(createHash('sha256').update(damaged.subarray(36)).digest(),4);
   await assert.rejects(bad.restore(damaged),/Native exact/);
   assert.throws(()=>bad.revision(),/discarded/);
   const wrong=original.slice();wrong[4]^=1;
   await assert.rejects(badDigest.restore(wrong),/Invalid native T7P1 binding/);
   assert.throws(()=>badDigest.revision(),/discarded/);
 }finally{release();Object.defineProperty(globalThis,'crypto',descriptor);a.free();b.free();bad.free();badDigest.free();}
});
