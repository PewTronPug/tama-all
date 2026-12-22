import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedParadiseUartFlash as prove} from './paradise-generated-uart-flash.mjs';
const dir=process.env.PARADISE_FULL_CANDIDATE,files=async()=>({js:await readFile(dir+'/pocketpet_wasm.js'),wasm:await readFile(dir+'/normalized.wasm')});
for(const fault of ['none','checksum'])test('actual generated Paradise native UART sender to recipient flash DMA '+fault,{skip:!dir},async()=>{
 const r=await prove({...await files(),fault});A.equal(r.actualNativeUartBytes,36);A.deepEqual(r.nativeAck,[6,6,fault==='none'?161:225]);
 A.equal(r.receiverChecksum,fault==='none'?4643:4644);A.equal(r.transmittedChecksum,4643);A.equal(r.recipientFlashBytes,fault==='none'?36:0);A.equal(r.recipientFlashPages,fault==='none'?2:0);
 A.equal(r.actualNativeFlashDma,fault==='none');A.equal(r.acceptedDiagnostic,fault==='none');
 A.deepEqual(r.nativeCycles,['105605','105631']);A.equal(r.steps,22);A.equal(r.maxNativeCycleSkew,26);
 A(r.quiet.queuesEmpty&&r.quiet.deliveredBytesConsumed&&r.quiet.sessionEpochUnchanged&&r.freshNativeExact&&r.rollbackExact&&r.displacedRetained);
 A(!r.stockVerified&&!r.unlocks);
});
for(const fault of ['cancel','truncate'])test('actual generated Paradise incomplete UART cannot write flash '+fault,{skip:!dir},async()=>{
 const r=await prove({...await files(),fault});A(r.refused&&r.rollbackExact&&r.flashUnchanged&&!r.stockVerified&&!r.unlocks);
 if(fault==='cancel')A.deepEqual(r.cycles,['14400','14405']);else A.equal(r.steps,120);
});
test('generated flash diagnostic rejects external firmware/payload/model/checkpoint or unknown software',{skip:!dir},async()=>{
 const input=await files();
 for(const extra of [{firmware:new Uint8Array(1)},{payload:new Uint8Array(1)},{model:'mylab'},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({...input,...extra}),/fixed generated/);
 const wrong=new Uint8Array(input.wasm);wrong[10]^=1;await A.rejects(prove({...input,wasm:wrong}),/pin mismatch/);
});
