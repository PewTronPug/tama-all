import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs';
const binary=new Uint8Array(readFileSync(new URL('./plus-color-gpio-native-disposable.wasm',import.meta.url)));
const firmware=new Uint8Array(0x400000);new DataView(firmware.buffer).setUint32(0,0x00c00400,true);
const firmwareSha256=createHash('sha256').update(firmware).digest('hex');
const review={model:'pluscolor',firmwareSha256,traceSha256:'1'.repeat(64)};
test('actual Plus Color ABI admits only future alternating absolute GPIO cycles',async()=>{
 const p=await openDisposablePlusGpio({binary,firmware,review,disposableConsent:true});
 try{
  assert.equal(p.cycles(),0n);
  assert(!p.schedule([{at:0n,high:false},{at:4n,high:true}]));
  assert(!p.schedule([{at:2n,high:true},{at:4n,high:false}]));
  assert(!p.schedule([{at:2n,high:false},{at:1000001n,high:true}]));
  assert(p.schedule([{at:2n,high:false},{at:4n,high:true}]));
  assert.equal(p.state(),'pending');assert.equal(p.observed(),0);assert.throws(()=>p.capture(),/No native checkpoint/);
  assert(!p.schedule([{at:5n,high:false},{at:6n,high:true}]));
  assert(p.abort());assert.equal(p.state(),'discard-required');assert.throws(()=>p.capture(),/No native checkpoint/);
  assert(!p.stockVerified&&!p.unlocks);
 }finally{p.free();}
});
test('reject wrong Plus Color firmware/model/executable without native startup',async()=>{
 const opts={binary,firmware,review,disposableConsent:true};
 const bad=binary.slice();bad[bad.length-1]^=1;
 await assert.rejects(openDisposablePlusGpio({...opts,binary:bad}),/fingerprint/);
 await assert.rejects(openDisposablePlusGpio({...opts,review:{...review,model:'idl'}}),/Plus Color/);
});
