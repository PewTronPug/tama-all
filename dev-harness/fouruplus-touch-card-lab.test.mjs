import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {exerciseFouruPlusTouchCard,reviewFouruPlusTouchCard} from './fouruplus-touch-card-lab.mjs';
const pn512Wasm=new Uint8Array(readFileSync(new URL('./fouruplus-pn512-generated-fixture.wasm',import.meta.url)));
const sha=b=>createHash('sha256').update(b).digest('hex');
const firmware=new Uint8Array(0x800000);new DataView(firmware.buffer).setUint32(0x400000,0x02000200,true);
const trace=Uint8Array.of(1,2,3,4);
const fixture={schema:'fouruplus-touch-card-v1',model:'fouruplus',profile:'fouruplus-ccp1',format:'CCP1',pack:'generated separately verified 4U+ pack',packSource:'generated label, no actual media',
  firmwareSha256:sha(firmware),traceSha256:sha(trace),revision:'generated',nativeMenu:'generated native menu',nativeItem:'generated test item'};
const options={fixture,trace,firmware,pn512Wasm};
test('actual pinned 4U+ timed PN512 WASM; reject other model, packet digest, and ABI inputs',async()=>{
 const result=await reviewFouruPlusTouchCard(options);assert(result.timing&&!result.rfVerified&&!result.guestVerified&&!result.unlocks);
 await assert.rejects(reviewFouruPlusTouchCard({...options,fixture:{...fixture,model:'fouru',format:'4UQ1'}}),/CCP1/);
 await assert.rejects(reviewFouruPlusTouchCard({...options,trace:Uint8Array.of(4,3,2,1)}),/fingerprint/);
 const wrong=pn512Wasm.slice();wrong[wrong.length-1]^=1;
 await assert.rejects(reviewFouruPlusTouchCard({...options,pn512Wasm:wrong}),/pinned build/);
});
test('wrong checkpoint, missing authorization, or abort cannot enter the native transport callback',async()=>{
 for(const mode of ['4uq1','bad-native-ccp1','no-capture','cancel']){
  const ctl=new AbortController(),receiver={};let moves=0,disposed=[];
  const checkpoint=Uint8Array.of(52,85,81,49);
  const faked= Uint8Array.of(...new Uint8Array(65));
  if(mode==='bad-native-ccp1'){
    const d=new DataView(faked.buffer);faked.set(new TextEncoder().encode('CCP1'));
    d.setUint32(4,1,true);d.setUint32(8,14,true);d.setUint32(12,0x800000,true);d.setUint32(16,1,true);
    faked.set(Buffer.from(fixture.firmwareSha256,'hex'),28);
  }
  const oldFetch=globalThis.fetch;
  globalThis.fetch=async url=>new Response(readFileSync(new URL(url)),{headers:{'Content-Type':'application/wasm'}});
  try{
    const run=exerciseFouruPlusTouchCard({...options,receiver,signal:ctl.signal,
      authorizeDisposable:mode!=='no-capture',capture:{...fixture,schema:'fouruplus-touch-card-physical-review-v1',observedMedium:'native-fouruplus-nfc',hardwareReference:'generated only'},
      identify:()=>fixture,observe:()=>({menu:fixture.nativeMenu,item:fixture.nativeItem,count:0}),
      checkpoint:()=>{if(mode==='cancel')ctl.abort();return {bytes:mode==='bad-native-ccp1'?faked:checkpoint};},
      receive:()=>{moves++;},reopen:()=>{},rollback:()=>{},dispose:xs=>{disposed=xs;}});
    await assert.rejects(run,mode==='4uq1'?/full CCP1/:mode==='bad-native-ccp1'?/Native checkpoint fixture rejected/:mode==='cancel'?/canceled/:/independently reviewed/);
    assert.equal(moves,0);assert(disposed.includes(receiver));
  }finally{globalThis.fetch=oldFetch;}
 }
});
