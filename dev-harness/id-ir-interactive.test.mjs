import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {openGeneratedIdIrEndpoint as open} from './id-ir-interactive.mjs';
const path=process.env.ID_IR_INTERACTIVE_WASM;
test('distinct upstream standard iD generated native UART endpoints',{skip:!path},async()=>{
 const binary=await readFile(path),a=await open({binary,model:'id'}),b=await open({binary,model:'id'});
 try{
  assert(a.connect()&&b.connect());assert(a.writeGuest(0x17));assert(!a.writeGuest(1));assert.equal(a.take(),null);assert(a.advance(1599));assert.equal(a.take(),null);assert(a.advance(1));const first=a.take();assert.deepEqual(first,Uint8Array.of(0x17));assert(b.offer(first[0]));assert(b.advance(1599));assert.equal(b.readGuest(),null);assert(b.advance(1));assert.equal(b.readGuest(),0x17);
  assert(b.writeGuest(0x91)&&b.advance(1600));assert(a.offer(b.take()[0]));assert(a.advance(1));assert.equal(a.readGuest(),0x91);assert.equal(a.disconnect(),'clean');assert.equal(b.disconnect(),'clean');
  assert(a.connect()&&b.connect());for(let i=0;i<32;i++)assert(b.offer(i));assert(!b.offer(33));for(let i=0;i<32;i++){assert(b.advance(1600));assert.equal(b.readGuest(),i);}
  assert(b.offer(0x61)&&b.advance(1600));assert.equal(b.disconnect(),'discard-required');assert(!b.connect()&&!b.advance(1)&&!b.offer(1));
 }finally{a.free();b.free();}assert.throws(()=>a.readGuest(),/closed/);
});
test('unsupported variant/firmware and changed exact software fixture refused',{skip:!path},async()=>{
 const binary=await readFile(path),bad=new Uint8Array(binary);bad[bad.length-1]^=1;
 for(const x of [{binary:bad,model:'id'},{binary,model:'id-melody'},{binary,model:'idl'},{binary,model:'id',firmware:Uint8Array.of(1)}])await assert.rejects(open(x));
});
