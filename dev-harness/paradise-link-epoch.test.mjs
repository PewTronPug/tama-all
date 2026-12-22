import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {openGeneratedLinkRoomEpoch as open} from './paradise-link-epoch.mjs';
import {inspectParadiseNativeWire as inspect,checkParadiseNativeSession as check,proveParadiseNativeQuiet as prove} from './paradise-link-quiet.mjs';
const binary=await readFile(new URL('./paradise-link-epoch-generated.wasm',import.meta.url));
for(const model of ['paradise','mylab']){
 test(model+' real generated native epochs and wide counters distinguish empty reset and byte discard',async()=>{
  const a=await open({model,binary}),b=await open({model,binary});
  try{
   assert(a.connect()&&b.connect());
   const beforeA=inspect(a),beforeB=inspect(b);assert(beforeA.controllerEpoch>0n);
   assert(a.writeGuest(0));assert(a.advance(3000));
   const lastA=check(a,beforeA);assert.equal(lastA.txHost,1);
   assert.deepEqual(a.take(),Uint8Array.of(0));assert(b.offer(0)&&b.advance(0));assert.equal(b.readGuest(),0);
   const receipt=prove({a,b,beforeA,beforeB,lastA,aToB:1,bToA:0});assert.equal(receipt.losslessVerified,false);assert.equal(receipt.stamp,'SYNTHETIC TEST ONLY');
   // Independently found seam: preloaded RX consumed before final observation
   // cannot be retroactively attributed to a cable delivery.
   assert(b.offer(45));const preloaded=inspect(b);assert(b.advance(0));assert.equal(b.readGuest(),45);
   assert.throws(()=>prove({a,b,beforeA:inspect(a),beforeB:preloaded,aToB:1,bToA:0}),/not empty/);
   // An empty native reset used to be invisible from drop or byte counts.
   assert(a.discardCase(3));assert.equal(a.stats().txDiscarded,0);assert.throws(()=>check(a,beforeA),/session changed/);
   let next=inspect(a);assert(a.discardCase(4));assert.throws(()=>check(a,next),/session changed/);
   next=inspect(a);assert(a.writeGuest(22));assert(a.discardCase(1));assert.equal(a.stats().txLost,0);
   assert.equal(a.wire_discard_status()[1],1n);assert.throws(()=>check(a,next),/discarded/);
   // Same numerical values in another endpoint do not authorize a baseline.
   assert.throws(()=>check(b,beforeA),/different guest/);
   assert.equal(a.disconnect(),'clean');assert(a.connect());assert.throws(()=>check(a,next),/session changed/);
  }finally{a.free();b.free();}
 });
}
