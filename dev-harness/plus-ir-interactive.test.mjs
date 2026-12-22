import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {openGeneratedPlusIrEndpoint as open} from './plus-ir-interactive.mjs';
const path=process.env.PLUS_IR_INTERACTIVE_WASM;
test('actual distinct native Plus Color generated GPIO carrier and demodulated pulse timing',{skip:!path},async()=>{
 const binary=await readFile(path),a=await open({model:'pluscolor',binary}),b=await open({model:'pluscolor',binary});
 const reach=(e,goal)=>{for(let left=goal-e.cycles();left>0n;left=goal-e.cycles())assert(e.advance(Number(left>4096n?4096n:left)));};
 try {
  assert(a.connect()&&b.connect());
  const send=e=>{assert(e.writeGuest(true)&&!e.writeGuest(true));assert(e.advance(800)&&e.writeGuest(false));assert(e.advance(3000));assert.equal(e.take(),null);assert(e.advance(1));const f=e.take();assert.deepEqual(f,Uint8Array.of(255,255,40,0));assert.equal(e.take(),null);return f;};
  const receive=(e,frame)=>{const baseline=e.readGuest();assert(baseline&32);assert.throws(()=>e.offer(Uint8Array.of(4)),/four-byte/);assert(!e.offer(Uint8Array.of(0,0,0,0)));assert(e.offer(frame));reach(e,1310699n);assert.equal(e.readGuest(),baseline);assert(e.advance(1));assert.equal(e.cycles(),1310700n);assert.equal(e.readGuest(),baseline&~32);reach(e,1314499n);assert.equal(e.readGuest(),baseline&~32);assert(e.advance(1));assert.equal(e.cycles(),1314500n);assert.equal(e.readGuest(),baseline);};
  receive(b,send(a));receive(a,send(b));assert.equal(a.disconnect(),'clean');assert.equal(b.disconnect(),'clean');
  assert(a.connect());assert(a.offer(Uint8Array.of(255,255,40,0)));assert(a.advance(1));assert.equal(a.disconnect(),'discard-required');assert(!a.connect()&&!a.advance(1));assert.equal(a.readGuest(),null);
 }finally{a.free();b.free();}assert.throws(()=>a.readGuest(),/closed/);
});
test('separate standard Plus Color model and exact compiled GPIO software only',{skip:!path},async()=>{
 const binary=await readFile(path),bad=new Uint8Array(binary);bad[bad.length-1]^=1;
 for(const opts of [{model:'plus-color-hexa',binary},{model:'idl',binary},{model:'pluscolor',binary:bad},{model:'pluscolor',binary,firmware:Uint8Array.of(1)}])await assert.rejects(open(opts));
});
