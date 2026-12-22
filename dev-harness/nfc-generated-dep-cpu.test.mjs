import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedNfcDepCpu as prove} from './nfc-generated-dep-cpu.mjs';
const transport=process.env.NFC_DEP_CPU_TRANSPORT??'generated-mode5',paced=transport==='paced-mode6';
const phoneBinary=await readFile(new URL('./nfc-dep-phone-generated.wasm',import.meta.url)),host={};
for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
 host[model]=await readFile(new URL('./'+model+(paced?'-pn512-paced-disposable.wasm':'-dep-session-generated.wasm'),import.meta.url));
 for(const fault of ['none','corrupt'])test('actual native '+model+' CPU nine-turn generated NFC-DEP '+fault,async()=>{
  const r=await prove({model,hostBinary:host[model],phoneBinary,fault,transport});A.equal(r.format,format);A.equal(r.protocolTurns,9);A.equal(r.nativeRxBytes,445);A.equal(r.nativeFull134ByteFrames,2);A.equal(r.generatedContentBytes,300);
  A.equal(r.nativeContentSha256,fault==='none'?'ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832':'86baf5493dfca652df4909c944badfdf930f397f6cdf301b2ef15b1a9835fee5');
  A.equal(r.acceptedDiagnostic,fault==='none');A.deepEqual(r.nativeIrq,Array(9).fill(96));A.equal(r.terminalCycles,'617404');A.equal(r.terminalPC,33558572);A.equal(r.maxDeliveryOvershoot,0);A.equal(r.steps,1028);
  if(paced)A.deepEqual(r.nativeCounters,{completedTurns:9,receiveBytes:445});
  A(r.actualGuestCpu&&r.nativePhoneStateMachine&&r.internalNorUnchanged&&r.freshNativeExact&&r.rollbackExact&&r.displacedRetained&&!r.stockVerified&&!r.unlocks);
 });
 test('actual native '+model+' CPU long-frame partial cancellation rejects checkpoint and rolls back',async()=>{
  const r=await prove({model,hostBinary:host[model],phoneBinary,transport,fault:'cancel'});A.equal(r.format,format);A.equal(r.partialTurn,6);A.equal(r.minimumScheduledBytes,71);A.equal(r.minimumNativeReads,7);A.equal(r.canceledCycles,'217804');if(paced)A.equal(r.nativeConsumedAtCancel,129);A(r.refused&&r.rollbackExact&&!r.stockVerified&&!r.unlocks);
 });
}
test('separate native families, pin checks and no caller firmware, content or checkpoint',async()=>{
 const input={model:'fouru',hostBinary:host.fouru,phoneBinary,transport};
 await A.rejects(prove({...input,model:'fouruplus'}),/mode-[56] pin mismatch/);
 for(const bad of [{firmware:new Uint8Array(1)},{payload:new Uint8Array(1)},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({...input,...bad}),/Fixed generated/);
 const p=Uint8Array.from(phoneBinary);p[10]^=1;await A.rejects(prove({...input,phoneBinary:p}),/fixture pin/);
});
