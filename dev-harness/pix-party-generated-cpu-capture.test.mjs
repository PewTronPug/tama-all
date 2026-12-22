import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedPartyCpuCapture as prove,runPixPartyTamacubeGenerated,openPixPartyTamacube} from './pix-party-tamacube-candidate.mjs';
const binary=await readFile(new URL('./pix-party-tamacube-cpu-generated.wasm',import.meta.url));
for(const [caseId,witness] of [['normal',256],['corrupt',255],['null-sensor',1]]){
 test('actual independent Party ARM CPU CAP read and native rollback: '+caseId,async()=>{
  const r=await prove({binary,caseId});A.equal(r.actualGuestCpuCopiedBytes,256);A.equal(r.actualNativeCaptureLines,8);
  A.deepEqual(r.nativeTerminalWitness,[256,256]);A.deepEqual(r.originalWitness,[witness,witness]);A.equal(r.terminalCycles,'2560000');
  A(r.pendingCheckpointRejected&&r.freshNativeStateExact&&r.freshNativeLcdExact&&r.rollbackExact&&r.displacedRetained&&r.fullFlashExact);
  A(!r.originalPixDmaUsed&&!r.cameraConsentRequested&&!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
 });
}
test('Party actual partial 7-line capture cannot checkpoint after synthetic sensor clear; restore actual baseline',async()=>{
 const r=await prove({binary,caseId:'cancel'});A.equal(r.partialLines,7);A.equal(r.canceledCycles,'1280000');
 A(r.pendingCheckpointRejected&&r.rollbackExact&&r.rollbackLcdExact);A(r.rollbackNative.canonicalGuestStateExact&&r.rollbackNative.fullFlashExact);
 A(!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
});
test('reject original Pix, stock Party, legacy generated Party, caller firmware or frames',async()=>{
 const other=await Promise.all(['../tests/pix/pkg/pix_fast_bg.wasm','./pix-party-tamacube-stock.wasm','./pix-party-tamacube-generated.wasm'].map(n=>readFile(new URL(n,import.meta.url))));
 for(const v of other)await A.rejects(prove({binary:v}),/binary pin mismatch|Bounded pinned/);
 for(const extra of [{model:'pix'},{firmware:new Uint8Array(1)},{frame:new Uint8Array(1)},{caseId:'stock'}])await A.rejects(prove({binary,...extra}),/generated-only/);
 await A.rejects(runPixPartyTamacubeGenerated(binary),/binary pin mismatch/);
 const fw=new Uint8Array(8*1024*1024),sha=await crypto.subtle.digest('SHA-256',fw);
 await A.rejects(openPixPartyTamacube({binary,firmware:fw,firmwareSha256:Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join(''),revision:'synthetic',authorized:true}),/binary pin mismatch/);
});
