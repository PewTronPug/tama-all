import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openParadiseGiftCable,exerciseParadiseGift} from './paradise-gift-lab.mjs';
function generated(byte){
  return {clears:0,ticks:0,received:[],wire_clear(){this.clears++;this.consumed=0;this.host=0;this.out=0;this.epoch=(this.epoch||0)+1;return true;},wire_pending(){return Uint32Array.of(0,this.host||0,0,this.out||0);},wire_discard_status(){return new BigUint64Array(2);},wire_session_epoch(){return BigUint64Array.of(BigInt(this.epoch||0),BigInt(this.epoch||0),BigInt(this.ticks||this.n||0));},wire_status(){return Uint32Array.of(461538,0,0,0,this.consumed||0,0,0);},tick(n){this.consumed=(this.consumed||0)+(this.host||0);this.host=0;this.ticks+=n;this.out=this.ticks===1000?1:0;},
    wire_take(){const out=this.out?Uint8Array.of(byte):new Uint8Array();this.out=0;return out;},
    wire_rx(bytes){this.received.push([...bytes]);this.host=(this.host||0)+bytes.length;return true;}};
}
test('pairs exact directional bytes at identical elapsed emulated microseconds with complete teardown',()=>{
 const lab=generated(3),receiver=generated(9),c=openParadiseGiftCable(lab,receiver);
 assert.deepEqual(c.step(2),{rounds:2,labBytes:1,paradiseBytes:1,attached:true});
 assert.equal(lab.ticks,2000);assert.equal(receiver.ticks,2000);
 assert.deepEqual(lab.received,[[9]]);assert.deepEqual(receiver.received,[[3]]);
 c.close();assert.equal(lab.clears,2);assert.equal(receiver.clears,2);assert.throws(()=>c.step(),/closed/);
});
test('fails closed on saturation, missing exports, reuse and burst overflow',()=>{
 const a=generated(1),b=generated(2);b.wire_rx=()=>false;
 assert.throws(()=>openParadiseGiftCable(a,a),/independent/);
 assert.throws(()=>openParadiseGiftCable(a,{}),/independent/);
 const c=openParadiseGiftCable(a,b);assert.throws(()=>c.step(),/saturated/);assert.equal(c.report().attached,false);
 const d=openParadiseGiftCable(generated(1),{...generated(2),wire_take:()=>new Uint8Array(2049)});
 assert.throws(()=>d.step(),/output/);assert.equal(d.report().attached,false);
 const e=openParadiseGiftCable(generated(1),{...generated(2),tick:async()=>{}});
 assert.throws(()=>e.step(),/synchronous/);assert.equal(e.report().attached,false);
 const f=openParadiseGiftCable(generated(1),{...generated(2),wire_rx:()=>({truthy:true})});
 assert.throws(()=>f.step(),/saturated/);assert.equal(f.report().attached,false);
});
const SHA1='1'.repeat(64),SHA2='2'.repeat(64),BEFORE='3'.repeat(64),AFTER='4'.repeat(64);
const fixture={edition:'neon-planets',revision:'synthetic-separate',labSha256:SHA1,paradiseSha256:SHA2};
test('receipt requires gift, fresh reload, exact rollback and retained displaced save; never self-certifies',async()=>{
 for(const mode of ['observed','duplicate','same-instance','reload-missing','rollback-missing','rollback-digest','identity','unknown-edition','cancel','rollback-cancel']){
   const lab=generated(2),paradise=generated(4),reopened=generated(6),restored=generated(8),controller=new AbortController();
   let disposed=false,rolled=false;
   const job=exerciseParadiseGift({lab,paradise,fixture:mode==='unknown-edition'?{...fixture,edition:'unknown'}:fixture,signal:controller.signal,
    identify:(guest,role)=>({role,sha256:role==='mylab'?SHA1:mode==='identity'&&guest===reopened?SHA1:SHA2,edition:fixture.edition,revision:fixture.revision}),
    prove:(_,phase)=>({homemadeBonnetCount:phase==='before'||mode!=='rollback-missing'&&phase==='rolled-back'||
      mode==='reload-missing'&&phase==='reloaded'?0:mode==='duplicate'&&phase==='after'?2:1,color:'red'}),
    continueGift:({step})=>{step(2);if(mode==='cancel'){controller.abort();step();}},
    snapshotBaseline:guest=>({sha256:guest===paradise?BEFORE:AFTER}),
    reopenReceiver:()=>mode==='same-instance'?paradise:reopened,
    restoreBaseline:({baseline,displaced})=>{rolled=true;if(mode==='rollback-cancel')controller.abort();return {guest:restored,appliedSha256:baseline.sha256,
      retainedDisplacedSha256:mode==='rollback-digest'?SHA1:displaced.sha256};},
    dispose:guests=>{disposed=true;if(mode==='rollback-cancel')assert.equal(guests.restored,restored);}});
   if(mode==='observed'){const result=await job;assert(rolled);assert.equal(result.guestVerified,false);assert.equal(result.unlocks,false);}
   else await assert.rejects(job,mode.includes('cancel')?/canceled/:undefined);
   assert(disposed);
 }
});

test('strict candidate refuses legacy ABI before clearing and refuses pending before seal',()=>{
 const a=generated(1),b=generated(2);delete b.wire_pending;
 assert.throws(()=>openParadiseGiftCable(a,b,{requireNativeQuiet:true}),/Missing/);
 assert.equal(a.clears,0);assert.equal(b.clears,0);
 const c=generated(1),d=generated(2);
 d.wire_pending=()=>Uint32Array.of(0,1,0,0);
 assert.throws(()=>openParadiseGiftCable(c,d,{requireNativeQuiet:true}),/Pre-existing/);
 assert.equal(c.clears,0);assert.equal(d.clears,0);
 const e=generated(1),f=generated(2),cable=openParadiseGiftCable(e,f,{requireNativeQuiet:true});
 cable.step(2);f.wire_pending=()=>Uint32Array.of(0,0,1,0);
 assert.throws(()=>cable.sealQuiet(),/not quiet/);
 cable.close();
});

test('strict native candidate aborts on epoch change before bridging any bytes from that round',()=>{
 const a=generated(1),b=generated(2);
 const c=openParadiseGiftCable(a,b,{requireNativeQuiet:true});
 const tick=a.tick;a.tick=function(ms){tick.call(this,ms);this.epoch++;};
 assert.throws(()=>c.step(),/session changed/);assert.equal(b.received.length,0);assert.equal(c.report().attached,false);
});

test('strict candidate follows native host drain capacity, not 16-byte hardware FIFO',()=>{
 const a=generated(1),b=generated(2),original=a.tick;
 a.tick=function(n){original.call(this,n);if(this.ticks===1000)this.out=32;};
 a.wire_take=function(){const bytes=new Uint8Array(this.out).map((_,i)=>i);this.out=0;return bytes;};
 const c=openParadiseGiftCable(a,b,{requireNativeQuiet:true});c.step(2);
 assert.deepEqual(b.received[0],Array.from({length:32},(_,i)=>i));assert.equal(c.sealQuiet().b.consumed,32);c.close();
});
test('strict candidate preflights both host queues and rejects a spoofed drain without partial delivery',()=>{
 for(const mode of ['host-frame','receiver-cap','drain-mismatch','spoofed-length']){
  const a=generated(1),b=generated(2);
  const at=a.tick,bt=b.tick;
  if(mode==='host-frame')a.tick=function(n){at.call(this,n);this.out=2049;};
  if(mode==='receiver-cap')b.tick=function(n){bt.call(this,n);this.host=8192;};
  if(mode==='drain-mismatch')a.wire_take=()=>new Uint8Array(0);
  if(mode==='spoofed-length')a.wire_take=()=>{const bytes=new Uint8Array(2049);Object.defineProperty(bytes,'length',{value:1});return bytes;};
  const c=openParadiseGiftCable(a,b,{requireNativeQuiet:true});assert.throws(()=>c.step(),/saturate|output|drain length/);
  assert.equal(a.received.length,0);assert.equal(b.received.length,0);assert.equal(c.report().attached,false);
 }
});
test('native write success without exact receiver host queue change cannot be claimed as delivery',()=>{
 const a=generated(1),b=generated(2);b.wire_rx=()=>true;
 const c=openParadiseGiftCable(a,b,{requireNativeQuiet:true});
 assert.throws(()=>c.step(),/offered bytes mismatch/);assert.equal(c.report().attached,false);
});
