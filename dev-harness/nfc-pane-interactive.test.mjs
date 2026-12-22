import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openGeneratedNfcEndpoint as open} from './nfc-pane-interactive.mjs';
const dir=process.env.NFC_INTERACTIVE_WASM_DIR;
const read=model=>readFile(join(dir,model+'-interactive.wasm'));
for(const [model,format,p,s] of [['fouru','4UQ1',0x30,0x40],['fouruplus','CCP1',0x70,0x80]]){
 test(model+' same-model interactive native UART, two exact turns',{skip:!dir},async()=>{
  const binary=await read(model),a=await open({binary,model}),b=await open({binary,model});
  try{
   assert.equal(a.checkpointFamily,format);assert.equal(a.cycles(),0n);assert.equal(b.cycles(),0n);
   assert(a.connect()&&b.connect());
   const transfer=([{e,bytes},{e:b,bytes:bb}],prior=0)=>{
    for(const [lane,tx] of [[e,bytes],[b,bb]]){
     assert(!lane.offer(9,Uint8Array.of(1)));assert.equal(lane.readGuest(),null);
     assert(!lane.startGuest());
     for(const value of tx)assert(lane.writeGuest(value));
     assert(lane.startGuest()&&!lane.startGuest()&&!lane.writeGuest(1));
     assert.equal(lane.take(),null);
     const start=lane.cycles();
     if(tx.length>1){assert(lane.advance(tx.length-1));assert.equal(lane.take(),null);}
     assert(lane.advance(1));assert.equal(lane.cycles(),start+BigInt(tx.length));
    }
    const aa=e.take(),ba=b.take();
    assert.deepEqual(aa.bytes,Uint8Array.from(bytes));assert.deepEqual(ba.bytes,Uint8Array.from(bb));
    assert.equal(aa.turn,prior+1);assert.equal(ba.turn,prior+1);assert.equal(e.take(),null);
    assert(!e.finish()&&!b.finish());
    assert(!e.offer(aa.turn+1,ba.bytes));if(prior)assert(!e.offer(prior,ba.bytes));
    assert(e.offer(aa.turn,ba.bytes)&&b.offer(ba.turn,aa.bytes));
    assert(!e.offer(aa.turn,ba.bytes)&&!e.finish()); // unread RX must block completion
    return aa.turn;
   };
   const left=[p,p+1,p+2],right=[s,s+1];
   const turn=transfer([{e:a,bytes:left},{e:b,bytes:right}]);
   assert.deepEqual(right.map(()=>a.readGuest()),right);assert.equal(a.readGuest(),null);
   assert.deepEqual(left.map(()=>b.readGuest()),left);assert.equal(b.readGuest(),null);
   assert(a.finish()&&b.finish());
   assert(a.connect()&&b.connect());
   const max=Array.from({length:64},(_,n)=>n);
   // Complete a resumed two-direction exchange with a full native FIFO.
   for(const byte of max)assert(a.writeGuest(byte));
   assert(!a.writeGuest(255));assert(a.startGuest());
   assert(a.advance(63)&&a.take()===null&&a.advance(1));
   const more=a.take();assert.deepEqual(more.bytes,Uint8Array.from(max));assert.equal(more.turn,turn+1);
   assert(b.writeGuest(s)&&b.startGuest()&&b.advance(1));
   const less=b.take();assert.equal(less.turn,turn+1);
   assert(!a.offer(turn,less.bytes)&&a.offer(more.turn,less.bytes)&&b.offer(less.turn,more.bytes));
   assert.equal(a.readGuest(),s);assert(a.finish());
   assert.equal(b.disconnect(),'discard-required'); // all unread; explicit abort.
   assert(!b.connect()&&!b.startGuest()&&!b.offer(less.turn,more.bytes));assert.equal(b.readGuest(),null);
  }finally{a.free();b.free();}
  assert.throws(()=>a.readGuest(),/closed/);
 });
}
test('separate pinned native constructors; wrong variant/tamper/firmware refused',{skip:!dir},async()=>{
 const a=await read('fouru'),b=await read('fouruplus');
 await assert.rejects(open({model:'fouru',binary:b}),/Wrong exact model/);
 await assert.rejects(open({model:'fouruplus',binary:a}),/Wrong exact model/);
 const bad=new Uint8Array(a);bad[bad.length-1]^=1;
 await assert.rejects(open({model:'fouru',binary:bad}),/Wrong exact model/);
 await assert.rejects(open({model:'fouru',binary:a,firmware:Uint8Array.of(7)}),/Select only/);
});
