import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openGeneratedColorIrEndpoint as open} from './color-ir-interactive.mjs';
const artifact=process.env.COLOR_IR_INTERACTIVE_WASM;
const binary=artifact?await readFile(artifact):null;
for(const model of ['ps','idl']){
test('2 exact native generated endpoints: '+model,{skip:!binary},async()=>{
 const a=await open({binary,model}),b=await open({binary,model});
 try{
  assert.equal(a.cycles(),0n);assert.equal(b.cycles(),0n);
  assert(a.connect()&&b.connect());
  const send=(from,to,byte,expectedRxCycles)=>{
   const base=from.cycles(), remote=to.cycles();
   assert(from.writeGuest(byte)&&!from.writeGuest(byte));
   assert.equal(from.take(),null);assert(from.advance(319));assert.equal(from.take(),null);
   assert(from.advance(1));assert.equal(from.cycles(),base+320n);
   const tx=from.take();assert.deepEqual(tx,Uint8Array.of(byte));assert.equal(from.take(),null);
   assert.equal(to.readGuest(),null);assert(to.offer(tx[0]));
   if(expectedRxCycles>1){assert(to.advance(expectedRxCycles-1));assert.equal(to.readGuest(),null);}
   assert(to.advance(1));assert.equal(to.cycles(),remote+BigInt(expectedRxCycles));
   assert.equal(to.readGuest(),byte);assert.equal(to.readGuest(),null);
  };
  send(a,b,0x41,320);send(b,a,0x94,1); // A already reached its native armed receive deadline.
  assert.equal(a.disconnect(),'clean');assert.equal(b.disconnect(),'clean');
  assert(a.connect()&&b.connect());
  assert.equal(b.readGuest(),null);assert.equal(a.take(),null);
  assert(b.offer(0x11)&&b.advance(320)); // Leave native receive register unread.
  assert.equal(b.disconnect(),'discard-required');
  assert(!b.connect()&&!b.offer(0x44));assert.equal(b.readGuest(),null);
  assert.equal(a.disconnect(),'clean');
 }finally{a.free();b.free();}
 assert.throws(()=>a.readGuest(),/closed/);
});}
test('does not admit mixed lane labels, arbitrary ROM input or altered executable',{skip:!binary},async()=>{
 const changed=Uint8Array.from(binary);changed[changed.length-1]^=1;
 await assert.rejects(open({binary:changed,model:'ps'}),/Unknown/);
 await assert.rejects(open({binary,model:'id'}),/Only/);
 await assert.rejects(open({binary,model:'ps',firmware:new Uint8Array()}),/Only/);
});
