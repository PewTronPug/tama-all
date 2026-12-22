import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {openGeneratedLinkRoomDiscard as open} from './paradise-link-discard.mjs';
const binary=await readFile(new URL('./paradise-link-discard-generated.wasm',import.meta.url));
for(const model of ['paradise','mylab']){
 test(model+' patched native FCR, peripheral reset and host clear account each discarded byte',async()=>{
  const p=await open({model,binary});try{
   assert(p.connect());assert(p.writeGuest(0));assert(p.writeGuest(1));
   assert.equal(p.stats().txPending,2);assert(p.discardCase(1));
   assert.equal(p.stats().txPending,0);assert.equal(p.stats().txDiscarded,2);assert.equal(p.stats().txLost,0);
   assert(p.offer(0)&&p.offer(2)&&p.advance(0));assert(p.discardCase(2));
   assert.equal(p.stats().rxDiscarded,2);assert.equal(p.stats().rxDropped,2);assert.equal(p.stats().guestConsumed,0);
   assert(p.writeGuest(42)&&p.offer(43)&&p.advance(0));assert(p.discardCase(3));
   assert.equal(p.stats().txDiscarded,3);assert.equal(p.stats().rxDiscarded,3);
   assert(p.writeGuest(44)&&p.advance(3000));assert.equal(p.stats().txPending,1);
   assert(p.offer(0)&&p.offer(55));assert(p.discardCase(4));
   assert.equal(p.stats().txDiscarded,4);assert.equal(p.stats().rxDiscarded,5);
   assert.equal(p.stats().txPending+p.stats().rxPending,0);
   assert(p.discardCase(4)&&p.discardCase(3));assert.equal(p.stats().txDiscarded,4);assert.equal(p.stats().rxDiscarded,5);
   assert(p.writeGuest(9)&&p.advance(3000));assert.deepEqual(p.take(),Uint8Array.of(9));
   assert(p.offer(0)&&p.advance(0));assert.equal(p.readGuest(),0);
   assert.equal(p.stats().guestConsumed,1);assert.equal(p.stats().rxDiscarded,5);assert.equal(p.stats().txDiscarded,4);
   assert.equal(p.disconnect(),'clean');assert.equal(p.unlocks,false);
  }finally{p.free();}
 });
}
