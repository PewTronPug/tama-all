import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createFouruClockCore} from '../fouru-clock-core.mjs';
import {createNormalColorCore} from '../color-normal-runtime.mjs';

test('shipped 4U and 4U+ wrappers reject each other’s checkpoint envelope without touching the guest',async()=>{
 // Synthetic erased input + valid pointer, no copyrighted code or guest instruction execution.
 const input=new Uint8Array(0x800000).fill(255);
 new DataView(input.buffer).setUint32(0x400000,0x02000000,true);
 const compile=async path=>WebAssembly.compile(await readFile(new URL(path,import.meta.url)));
 const fouru=await createFouruClockCore(input,{loadModule:()=>compile('../fouru-clock-local.wasm')});
 const plus=await createNormalColorCore('fouruplus',input,{module:await compile('../normal-color/fouruplus-core.wasm')});
 try{
  for(const [native,wrong,expected] of [[fouru,'CCP1',/Invalid legacy 4U save/],[plus,'4UQ1',/Not a supported local color save/]]){
   const lcd=native.frame();
   assert.equal(lcd.length,128*128*4);
   assert.equal(native.execution_cycles(),0);
   const data=new Uint8Array(64).fill(29);
   data.set(new TextEncoder().encode(wrong));
   assert.throws(()=>native.restore(data),expected);
   assert.equal(native.execution_cycles(),0);
   assert.deepEqual(native.frame(),lcd);
  }
  assert.equal(fouru.restoredFullClock(),false);
  assert.equal(plus.restoredLegacy(),false);
 }finally{plus.free();fouru.free();}
});
