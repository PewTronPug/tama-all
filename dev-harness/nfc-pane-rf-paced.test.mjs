import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {openGeneratedRfPacedEndpoint as open} from './nfc-pane-rf-paced.mjs';
for(const model of ['fouru','fouruplus']){
 test(model+' archived host UART receives separately paced modeled RF and CRC',async()=>{
  const binary=await readFile(new URL('./'+model+'-rf-paced-generated.wasm',import.meta.url)),p=await open({model,binary});
  try{
   assert(p.connect());assert(p.writeGuest(0x41)&&p.startGuest()&&p.advance(1));
   const tx=p.take();assert.deepEqual(tx.bytes,Uint8Array.of(0x41));
   assert(p.offer(tx.turn,Uint8Array.of(0,0x31,0xfe)));
   const cycles=p.rfByteCycles();assert.equal(cycles,1132);assert.equal(p.readGuest(),null);assert.equal(p.rfIrq(),false);
   assert(p.advance(1));assert.equal(p.readGuest(),0);assert.equal(p.rfIrq(),false);
   assert(p.advance(cycles-2));assert.equal(p.readGuest(),null);
   assert(p.advance(1));assert.equal(p.readGuest(),0x31);assert.equal(p.rfIrq(),false);
   for(const v of [0xfe,0x8b]){assert(p.advance(cycles));assert.equal(p.readGuest(),v);assert.equal(p.rfIrq(),false);}
   assert(p.advance(cycles));assert.equal(p.readGuest(),0xb1);assert.equal(p.rfIrq(),true);assert.equal(p.readGuest(),null);
   assert(p.finish());assert.equal(p.state(),'detached');assert.equal(p.guestVerified,false);
   console.log(model,'generated native host modeled RF byte cycles',cycles);
  }finally{p.free();}
 });
}
test('separate checkpoint families, wrong payload cap and mismatched binaries refuse',async()=>{
 const binary=await readFile(new URL('./fouru-rf-paced-generated.wasm',import.meta.url)),p=await open({model:'fouru',binary});
 try{assert.equal(p.checkpointFamily,'4UQ1');assert(p.connect());assert(p.writeGuest(1)&&p.startGuest()&&p.advance(1));
 const tx=p.take();assert.throws(()=>p.offer(tx.turn,new Uint8Array(63)),/bounded/);assert(!p.offer(tx.turn+1,Uint8Array.of(1)));
 assert.equal(p.disconnect(),'discard-required');assert(!p.connect());
 }finally{p.free();}
 await assert.rejects(open({model:'fouruplus',binary}),/Wrong exact/);
});

for(const model of ['fouru','fouruplus'])test(model+' in-flight 62-byte modeled air frame quarantines without trailing data or IRQ',async()=>{
 const binary=await readFile(new URL('./'+model+'-rf-paced-generated.wasm',import.meta.url)),p=await open({model,binary});
 try{assert(p.connect()&&p.writeGuest(0x41)&&p.startGuest()&&p.advance(1));const tx=p.take();
 assert(p.offer(tx.turn,new Uint8Array(62).fill(0x7a)));assert(p.advance(1));assert.equal(p.readGuest(),0x7a);assert.equal(p.rfIrq(),false);
 assert(!p.finish());assert.equal(p.disconnect(),'discard-required');assert(!p.advance(4096));assert(!p.connect());assert.equal(p.readGuest(),null);assert.equal(p.rfIrq(),false);
 }finally{p.free();}
});
