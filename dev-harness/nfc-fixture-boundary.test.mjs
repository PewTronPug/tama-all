import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {admitNfcCheckpointFixture as admit} from './nfc-fixture-boundary.mjs';
const firmware=new Uint8Array(0x800000);
new DataView(firmware.buffer).setUint32(0x400000,0x02000200,true); // Generated reset vector only; never tick.
const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',firmware));
const sha256=Buffer.from(digest).toString('hex');
function header(model){
 const four=model==='fouru', b=new Uint8Array(four?121:65);
 const v=new DataView(b.buffer),w=(p,n)=>v.setUint32(p,n,true);
 b.set(new TextEncoder().encode(four?'4UQ1':'CCP1'));
 if(four){
  w(4,0x26093502);w(8,1);w(12,84);w(16,3);
  b.set(new TextEncoder().encode('4UF4'),33);b.set(digest,49);
 }else{w(4,1);w(8,14);w(12,firmware.length);w(16,1);b.set(digest,28);}
 return b; // Deliberately impossible body; no stock firmware involved.
}
const options=m=>({expectedModel:m,approvedIdentity:{model:m,sha256},firmware,checkpoint:header(m),fixtureMode:'synthetic'});
test('explicit identity and full native family are required before any runtime loads',async()=>{
 await assert.rejects(admit(),/explicitly/);
 for(const m of ['fouru','fouruplus']){
  const o=options(m),other=m==='fouru'?'fouruplus':'fouru';
  await assert.rejects(admit({...o,approvedIdentity:undefined}),/explicitly approved/);
  await assert.rejects(admit({...o,approvedIdentity:{model:other,sha256}}),/explicitly approved/);
  for(const b of [new Uint8Array(0x800000),header(other),new TextEncoder().encode(m==='fouru'?'4UQ1':'CCP1')])
   await assert.rejects(admit({...o,checkpoint:b}),/full/);
  await assert.rejects(admit({...o,checkpoint:o.checkpoint.slice(0,-1)}),/Truncated/);
  await assert.rejects(admit({...o,approvedIdentity:{model:m,sha256:'ff'.repeat(32)}}),/Checkpoint firmware identity/);
  await assert.rejects(admit({...o,firmware:new Uint8Array(0x800000).fill(1)}),/Selected firmware SHA/);
 }
});
test('both real bundled runtimes reject a generated same-hash, valid-header malformed body',async()=>{
 const original=globalThis.fetch,requested=[];
 globalThis.fetch=async url=>{
  const suffix=String(url);
  assert(/(?:fouru-clock-local|fouruplus-core)\.wasm$/.test(suffix));
  requested.push(suffix);return new Response(await readFile(new URL(url)));
 };
 try{
  for(const m of ['fouru','fouruplus']){
   await assert.rejects(admit(options(m)), e=>{
    assert.match(e.message,/Native checkpoint fixture rejected/);
    // Assert the native restore call rejected, rather than a boot/load failure.
    assert.match(e.cause?.message??'',/4U checkpoint rejected|Color save rejected/);
    return true;
   });
  }
  assert.equal(requested.length,2);
 }finally{globalThis.fetch=original;}
});
