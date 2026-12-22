import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDisposableNfcPane} from './nfc-pane-browser.mjs';
const firmware=new Uint8Array(0x800000);
new DataView(firmware.buffer).setUint32(0x400000,0x02000200,true);
const firmwareSha256=createHash('sha256').update(firmware).digest('hex');
for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
 const binary=new Uint8Array(readFileSync(new URL('./'+model+'-pn512-native-disposable.wasm',import.meta.url)));
 const review={model,format,firmwareSha256,traceSha256:'1'.repeat(64)};
 test('actual '+model+' isolated pane: no synthetic RX/TX/header crossover',async()=>{
   const a=await openDisposableNfcPane({firmware,binary,review,disposableConsent:true});
   try{
    assert.equal(a.format,format);assert.equal(a.cycles(),0n);assert.equal(a.state(),'detached');
    assert.throws(()=>a.restore(new TextEncoder().encode(format==='CCP1'?'4UQ1':'CCP1')),/same-format/);
    assert(a.begin());assert.equal(a.state(),'modeled-host-uart');
    assert.equal(a.take(),null);const oversized=new Uint8Array(65);Object.defineProperty(oversized,'length',{value:1});assert.throws(()=>a.offer(1,oversized),/bounded opaque/);assert(!a.offer(1,Uint8Array.of(7)));
    assert.throws(()=>a.capture(),/No native checkpoint/);
    assert(a.finish());assert(a.begin());assert(a.abort());assert.equal(a.state(),'discard-required');
    assert(!a.begin());assert.throws(()=>a.capture(),/No native checkpoint/);
    assert(!a.rfVerified&&!a.guestVerified&&!a.unlocks);
   }finally{a.free();}
 });
 test('wrong model-specific binary, hash and consent fail '+model,async()=>{
   const args={firmware,binary,review,disposableConsent:true};
   const bad=binary.slice();bad[bad.length-1]^=1;
   await assert.rejects(openDisposableNfcPane({...args,binary:bad}),/identity/);
   await assert.rejects(openDisposableNfcPane({...args,review:{...review,model:model==='fouru'?'fouruplus':'fouru',format:format==='CCP1'?'4UQ1':'CCP1'}}),/identity/);
   await assert.rejects(openDisposableNfcPane({...args,disposableConsent:false}),/disposable/);
 });
}
