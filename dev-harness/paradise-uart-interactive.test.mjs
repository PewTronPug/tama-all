import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openGeneratedParadiseUartEndpoint as open} from './paradise-uart-interactive.mjs';
const fixture=process.env.PARADISE_UART_INTERACTIVE_WASM;
const binary=fixture?await readFile(fixture):null;
for(const [source,target] of [['paradise','paradise'],['mylab','mylab'],['mylab','paradise']]){
 test(source+' -> '+target+' original generated UART two-endpoint lifecycle',{skip:!binary},async()=>{
  const a=await open({binary,model:source}),b=await open({binary,model:target});
  try{
   assert.equal(a.cycles(),0n);assert.equal(b.cycles(),0n);
   assert(a.connect()&&b.connect()&&!a.connect());
   const payload=Array.from({length:16},(_,i)=>37+i);
   for(const v of payload)assert(a.writeGuest(v));
   assert(!a.writeGuest(99));assert.equal(a.take(),null);
   assert(a.advance(2080));assert.equal(a.take(),null);
   assert(a.advance(1));assert.deepEqual(a.take(),Uint8Array.of(37));
   assert(a.advance(40000));assert.deepEqual(a.take(),Uint8Array.from(payload.slice(1)));
   assert.equal(a.take(),null);
   for(const v of payload)assert(b.offer(v));
   assert(!b.offer(0));assert.equal(b.readGuest(),null);assert(!b.irq());
   assert(b.advance(0));assert.equal(b.cycles(),0n);assert(b.irq());
   for(const v of payload)assert.equal(b.readGuest(),v);
   assert(!b.irq());assert.equal(b.readGuest(),null);
   assert(b.writeGuest(0xd2));assert(b.advance(2081));const reverse=b.take();
   assert.deepEqual(reverse,Uint8Array.of(0xd2));assert(a.offer(reverse[0]));
   assert(a.advance(0));assert.equal(a.readGuest(),0xd2);
   assert.equal(a.disconnect(),'clean');assert.equal(b.disconnect(),'clean');
   assert(a.connect()&&b.connect());assert.equal(a.take(),null);assert.equal(b.readGuest(),null);
   assert(b.offer(0xc1)&&b.advance(0)&&b.irq());
   assert.equal(b.disconnect(),'discard-required');
   assert.equal(b.state(),'discard-required');assert(!b.connect()&&!b.offer(1)&&!b.advance(0));
   assert.equal(b.readGuest(),null);assert.equal(a.disconnect(),'clean');
  }finally{a.free();b.free();}
  assert.throws(()=>a.readGuest(),/closed/);
 });
}
test('exact fixture required, no arbitrary game data or unsupported model',{skip:!binary},async()=>{
 const bad=new Uint8Array(binary);bad[bad.length-1]^=1;
 await assert.rejects(open({model:'paradise',binary:bad}),/Unknown/);
 await assert.rejects(open({model:'glacier',binary}),/generated Paradise or My Lab/);
 await assert.rejects(open({model:'paradise',binary,firmware:Uint8Array.of(1)}),/Only/);
});
