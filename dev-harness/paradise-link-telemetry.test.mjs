import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openGeneratedLinkRoomTelemetry as open} from './paradise-link-telemetry.mjs';
const binary=await readFile(new URL('./paradise-link-telemetry-generated.wasm',import.meta.url));
for(const [from,to] of [['paradise','paradise'],['mylab','paradise'],['paradise','mylab']]){
 test(from+' to '+to+': pending, guest consumption, zero-byte and quiet boundaries',async()=>{
  const a=await open({binary,model:from}),b=await open({binary,model:to});
  try{
   assert(a.connect()&&b.connect());
   assert.equal(b.stats().guestConsumed,0);
   assert.equal(b.readGuest(),null);
   assert.equal(b.stats().guestConsumed,0);
   for(const byte of [0,0x61,0xff])assert(a.writeGuest(byte));
   assert.equal(a.stats().txPending,3);
   assert.equal(a.take(),null);
   assert(a.advance(10000));
   const bytes=a.take();assert.deepEqual(bytes,Uint8Array.of(0,0x61,0xff));
   assert.equal(a.stats().txPending,0);
   for(const byte of bytes)assert(b.offer(byte));
   assert.equal(b.stats().rxPending,3);assert.equal(b.stats().guestConsumed,0);
   assert.equal(b.stats().rxDropped,0);assert.equal(b.stats().txLost,0);
   assert(b.advance(0));assert.equal(b.stats().rxPending,3);
   assert.equal(b.readGuest(),0);assert.equal(b.stats().guestConsumed,1);
   assert.equal(b.stats().rxPending,2);
   assert.equal(b.readGuest(),0x61);assert.equal(b.readGuest(),0xff);
   assert.equal(b.readGuest(),null);
   assert.equal(b.stats().guestConsumed,3);assert.equal(b.stats().rxPending,0);
   assert.equal(b.stats().rxDropped,0);assert.equal(b.stats().txLost,0);
   assert.equal(a.disconnect(),'clean');assert.equal(b.disconnect(),'clean');
   assert(b.connect());assert.equal(b.stats().guestConsumed,0);
   assert(b.offer(5));assert.equal(b.stats().rxPending,1);
   assert.equal(b.disconnect(),'discard-required');assert(!b.connect());
   assert.equal(b.guestVerified,false);assert.equal(b.unlocks,false);
  }finally{a.free();b.free();}
 });
}
test('rejects tampered bytes and unknown edition; pin is diagnostic-only',async()=>{
 const bad=new Uint8Array(binary);bad[bad.length-1]^=1;
 await assert.rejects(open({binary:bad,model:'paradise'}),/Unknown/);
 await assert.rejects(open({binary,model:'neon'}),/generated Paradise or My Lab/);
 await assert.rejects(open({binary,model:'paradise',save:new Uint8Array(1)}),/Only/);
});
