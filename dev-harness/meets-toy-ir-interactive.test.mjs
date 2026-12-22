import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openGeneratedMeetsIrEndpoint as open} from './meets-toy-ir-interactive.mjs';
const path=process.env.MEETS_IR_INTERACTIVE_WASM;
const binary=path?await readFile(path):null;
test('two exact native T18 toy IR endpoints, bounded duplex, timing and cancellation',{skip:!binary},async()=>{
 const a=await open({model:'on',binary}),b=await open({model:'on',binary});
 try{
  assert(a.connect()&&b.connect()&&!b.connect());assert.equal(a.cycles(),0n);
  for(let i=0;i<16;i++)assert(a.writeGuest(0xA0+i));
  assert(!a.writeGuest(0xff)); // original native TX FIFO full.
  assert.equal(a.take(),null);assert(a.advance(999));assert.equal(a.take(),null);
  assert(a.advance(1));assert.equal(a.cycles(),1000n);
  assert.deepEqual(a.take(),Uint8Array.of(0xA0));
  assert.equal(b.readGuest(),null);assert(!b.irq());
  for(let i=0;i<32;i++)assert(b.offer(0xA0+i));
  assert(!b.offer(0));
  assert.equal(b.readGuest(),null);assert(b.advance(1)&&b.irq());
  assert.equal(b.readGuest(),0xA0);
  assert(!b.irq());assert(b.advance(999));assert.equal(b.readGuest(),null);
  assert(b.advance(1));assert.equal(b.readGuest(),0xA1);
  for(let i=2;i<32;i++){assert(b.advance(1000));assert.equal(b.readGuest(),0xA0+i);}
  assert.equal(b.readGuest(),null);assert(!b.irq());
  for(let i=1;i<16;i++){
    assert(a.advance(1000));assert.deepEqual(a.take(),Uint8Array.of(0xA0+i));
  }
  assert(b.writeGuest(0xD1));assert(b.advance(999));assert.equal(b.take(),null);
  assert(b.advance(1));const reverse=b.take();assert.deepEqual(reverse,Uint8Array.of(0xD1));
  assert(a.offer(reverse[0])&&a.advance(1));assert.equal(a.readGuest(),0xD1);
  assert.equal(a.disconnect(),'clean');assert.equal(b.disconnect(),'clean');
  assert(a.connect()&&b.connect());
  assert.equal(a.take(),null);assert.equal(b.readGuest(),null);
  assert(b.offer(0x31)&&b.advance(1)&&b.irq());
  assert.equal(b.disconnect(),'discard-required');
  assert(!b.connect()&&!b.advance(1)&&!b.offer(0x34));assert.equal(b.readGuest(),null);
 }finally{a.free();b.free();}
 assert.throws(()=>a.readGuest(),/closed/);
});
test('real two-instance captured-byte round trip and software negatives',{skip:!binary},async()=>{
 const a=await open({model:'on',binary}),b=await open({model:'on',binary});
 try{
   assert(a.connect()&&b.connect());
   for(const [from,to,v] of [[a,b,0x11],[b,a,0x22]]){
    assert(from.writeGuest(v)&&from.advance(1000));
    const bytes=from.take();assert.deepEqual(bytes,Uint8Array.of(v));
    assert(to.offer(bytes[0])&&to.advance(1));
    assert.equal(to.readGuest(),v);
   }
 }finally{a.free();b.free();}
 const changed=new Uint8Array(binary);changed[changed.length-1]^=1;
 await assert.rejects(open({model:'on',binary:changed}),/Unknown/);
 await assert.rejects(open({model:'wonder-garden',binary}),/generated Meets/i);
 await assert.rejects(open({model:'on',binary,firmware:Uint8Array.of(7)}),/Select only/);
});
