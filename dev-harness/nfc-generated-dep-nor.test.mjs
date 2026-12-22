import test from 'node:test';import A from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {proveGeneratedNfcDepNor as prove,generatedNfcDepNorColdFixture as cold,verifyGeneratedNfcDepNorCold as verify} from './nfc-generated-dep-nor.mjs';
const phoneBinary=await readFile(new URL('./nfc-dep-phone-generated.wasm',import.meta.url)),inputs={};
const hash='ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832';
for(const [model,format,offset] of [['fouru','4UQ1',0x5b0000],['fouruplus','CCP1',0x5c0000]]){
 const hostBinary=await readFile(new URL('./'+model+'-pn512-paced-disposable.wasm',import.meta.url)),input=inputs[model]={model,hostBinary,phoneBinary};
 for(const fault of ['none','corrupt','cancel','cancel-validated','cancel-program'])test('actual native '+model+' NFC-DEP to generated NOR '+fault,async()=>{
  const r=await prove({...input,fault});A.equal(r.format,format);A.equal(r.stamp,'SYNTHETIC TEST ONLY');A(r.rollbackExact&&!r.stockVerified&&!r.unlocks);
  if(fault==='cancel'){A.equal(r.nativeConsumedAtCancel,129);A.equal(r.canceledCycles,'217804');A(r.nativeProgrammingNotAdmitted&&r.norUnchangedAfterRollback);return;}
  A.deepEqual(r.nativeCounters,{completedTurns:9,receiveBytes:445});A.deepEqual(r.nativeIrq,Array(9).fill(96));A.equal(r.nativeValidationMarker,fault==='corrupt'?225:161);A.equal(r.nativeValidationPC,fault==='corrupt'?33558610:33558716);A.equal(r.nativeValidationCycles,fault==='corrupt'?'617404':'619804');A(r.norUnchangedBeforeApproval&&r.actualGuestCpu);
  if(fault==='none'){A.equal(r.nativeProgrammedBytes,300);A.equal(r.nativeReadbackBytes,300);A.equal(r.nativeOverlayOffset,offset);A.equal(r.nativeOverlayKind,'live-overlay-not-committed');A.equal(r.nativeReadbackSha256,hash);A.equal(r.terminalCycles,'626409');A.equal(r.terminalPC,4180);A.equal(r.busyBlocked,6);A(r.acceptedDiagnostic&&r.freshNativeExact&&r.displacedRetained);}
  else if(fault==='cancel-program'){A.equal(r.partialChangedOverlayBytes,3);A.equal(r.partialCycles,'619896');A.equal(r.busyBlocked,2);A(r.norUnchangedAfterRollback&&!r.acceptedDiagnostic);}
  else{A.equal(r.nativeProgrammedBytes,0);A(r.norUnchanged&&!r.acceptedDiagnostic&&r.displacedRetained);}
 });
 test('exact generated '+model+' cold baseline and displaced native overlay; corrupted/swap rejects',async()=>{
  const {baseline,displaced}=await cold(input);const r=await verify({...input,saved:{baseline,displaced}});A(r.coldBaseline&&r.coldDisplaced&&!r.unlocks);
  const dirty=displaced.slice();dirty[100]^=1;await A.rejects(verify({...input,saved:{baseline,displaced:dirty}}),/Exact generated cold checkpoints/);
  await A.rejects(verify({...input,saved:{baseline:displaced,displaced:baseline}}),/Exact generated cold checkpoints/);
 });
}
test('fixed generated software and model, no alternate transport or external firmware/checkpoint/content',async()=>{
 const input=inputs.fouru;
 for(const bad of [{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)},{payload:new Uint8Array(1)},{transport:'generated-mode5'},{model:'idl'}])await A.rejects(prove({...input,...bad}),/generated/);
 await A.rejects(prove({...input,model:'fouruplus'}),/paced mode-6 pin mismatch/);
 const cp=await cold(input);await A.rejects(verify({...inputs.fouruplus,saved:{baseline:cp.baseline,displaced:cp.displaced}}),/Exact generated cold checkpoints/);
});
