import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createNormalColorCore} from '../color-normal-runtime.mjs';
import {createFouruClockCore} from '../fouru-clock-core.mjs';
import {createNormalT7Core} from '../t7-normal-core.mjs';

const compile=async path=>WebAssembly.compile(await readFile(new URL(path,import.meta.url)));
const hash=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const stamp=(b,p,n)=>new DataView(b.buffer,b.byteOffset,b.byteLength).setUint32(p,n,true);

// Observe actual native memory and digest without replacing hash computation,
// native exports, or the kernel. Test-generated media only, no guest ticks.
async function observeNative(action,assertion){
 const original=WebAssembly.instantiate;
 let exports;
 WebAssembly.instantiate=async(...args)=>{const result=await original(...args);exports=(result.instance??result).exports;return result;};
 let core;
 try{core=await action();assert.ok(exports);assertion(core,exports);}
 finally{WebAssembly.instantiate=original;core?.free();}
}
test('native Color hashes and boots the same snapshotted P’s and Plus Color acquired mirror bytes',async()=>{
 const module=await compile('../normal-color/color-core.wasm');
 for(const model of ['ps','pluscolor']){
  let bytes=new Uint8Array(0x800000).fill(255);
  if(model==='ps')stamp(bytes,0x400000,0x02000200);
  else{stamp(bytes,0,0x00c00200);bytes.set(bytes.subarray(0,0x400000),0x400000);}
  const expected=await hash(bytes);
  await observeNative(()=>{
   const pending=createNormalColorCore(model,bytes,{module});
   bytes[12345]=42;
   if(model==='ps')stamp(bytes,0x400000,0x02000400);
   else stamp(bytes,0,0x00c00400);
   return pending;
  },(core,w)=>{
   const mem=new Uint8Array(w.memory.buffer);
   assert.equal(mem[w.color_rom()+12345],255);
   assert.deepEqual(mem.slice(w.color_digest(),w.color_digest()+32),expected);
   assert.equal(core.program_counter(),model==='ps'?0x02000200:0x00c00200);
   assert.equal(core.execution_cycles(),0);
  });
 }
});
test('original 4U uses the same immutable bytes for SHA and native input',async()=>{
 const module=await compile('../fouru-clock-local.wasm');
 const bytes=new Uint8Array(0x800000).fill(255);stamp(bytes,0x400000,0x02000200);
 const expected=await hash(bytes);
 await observeNative(()=>{
  const pending=createFouruClockCore(bytes,{loadModule:()=>module});
  bytes[12345]=42;return pending;
 },(core,w)=>{
  const mem=new Uint8Array(w.memory.buffer);
  assert.equal(mem[w.fouru_rom_input()+12345],255);
  assert.deepEqual(mem.slice(w.fouru_sha_input(),w.fouru_sha_input()+32),expected);
  assert.equal(core.execution_cycles(),0);
 });
});
test('Tama-Go and Friends boot and restore from one immutable request snapshot',async()=>{
 const savedFetch=globalThis.fetch,secure=globalThis.isSecureContext;
 globalThis.isSecureContext=true;
 globalThis.fetch=async url=>{
  assert.equal(String(url),new URL('../t7-local/t7-local.wasm',import.meta.url).href);
  return new Response(await readFile(url));
 };
 try{
  for(const [model,size,reset] of [['tamago',655360,0x3ffc],['friends',786432,0x7ffc]]){
   const original=new Uint8Array(size);original[reset+1]=0x40;
   const expected=await hash(original),base=hex(expected);
   const rom={model,hash:base},bytes=new Uint8Array(original);
   const start=createNormalT7Core(rom,bytes,null);
   bytes[12345]=42;rom.hash='0'.repeat(64);rom.model=model==='friends'?'tamago':'friends';
   const core=await start;let state;
   try{state=await core.save();assert.deepEqual(state.subarray(36+4098+12,36+4098+44),expected);}
   finally{core.free();}
   const restoredInput=new Uint8Array(state),restoreBytes=new Uint8Array(original);
   const restore=createNormalT7Core({model,hash:base},restoreBytes,restoredInput);
   restoredInput.fill(0);restoreBytes[12345]=42;
   const candidate=await restore;
   try{assert.deepEqual(await candidate.save(),state);}
   finally{candidate.free();}
  }
 }finally{globalThis.fetch=savedFetch;if(secure===undefined)delete globalThis.isSecureContext;else globalThis.isSecureContext=secure;}
});
