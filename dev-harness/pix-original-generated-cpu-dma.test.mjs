import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveOriginalPixGeneratedCpuDma as prove,proveOriginalPixGeneratedFullFrame as full} from './pix-original-generated-cpu-dma.mjs';
const binary=await readFile(new URL('../tests/pix/pkg/pix_fast_bg.wasm',import.meta.url));
for(const [caseId,match] of [['normal',[true,true]],['corrupt',[true,false]],['no-frame',[false,false]]]){
 test('actual original Pix CPU native two-block DMA and exact fresh rollback: '+caseId,async()=>{
  const r=await prove({binary,caseId}); A.deepEqual(r.match,match);A.equal(r.actualGuestCpuCopiedBytes,6144);
  A.equal(r.actualNativeDmaBlocks,2); A.equal(r.terminalCycles,'1440002');A.equal(r.terminalPC,124);
  A(r.pendingCheckpointRejected&&r.freshNativeStateExact&&r.freshNativeLcdExact&&r.rollbackExact&&r.displacedRetained);
  A(!r.cameraConsentRequested&&!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
 });
}
test('actual native busy DMA checkpoint refuses cancel and exact initial native rollback',async()=>{
 const r=await prove({binary,caseId:'cancel'});A.equal(r.canceledCycles,'480001');A(r.pendingCheckpointRejected&&r.rollbackExact);
 A(!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
});
test('reject caller firmware/image/Party and corrupted binary',async()=>{
 for(const bad of [{model:'pixparty'},{firmware:new Uint8Array(1)},{frame:new Uint16Array(192*144)},{caseId:'stock'}])await A.rejects(prove({binary,...bad}),/generated-only/);
 const bad=new Uint8Array(binary);bad[99]^=1;await A.rejects(prove({binary:bad}),/pin mismatch/);
});

test('actual original Pix generated Thumb copies all 18 native RGB565 DMA strips with exact native restore',async()=>{
 const r=await full({binary});A.equal(r.actualGuestCpuCopiedBytes,55296);A.equal(r.actualNativeDmaBlocks,18);
 A.deepEqual(r.counts,Array.from({length:18},(_,i)=>i+1));A.equal(r.nativeRamSha256,'7c3a82bb0a79b6fe1d49186e4427141c94ea92bb24cc1dcbae841513b60c1c55');
 A.equal(r.nativeRamSha256,r.inputSha256);A.equal(r.terminalCycles,'9120017');A.equal(r.terminalPC,94);
 A(r.freshNativeStateExact&&r.freshNativeLcdExact&&r.rollbackExact&&r.displacedRetained);
 A(!r.privateOpticalReference&&!r.cameraConsentRequested&&!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
});
test('full frame reference only exact separately approved RGB565 SHA and never generic caller firmware',async()=>{
 const reference=new Uint8Array(55296);
 await A.rejects(full({binary,reference}),/exact private reviewed/);
 await A.rejects(full({binary,reference,approvedReference:true}),/pin mismatch/);
 await A.rejects(full({binary,returnNativeReference:true}),/exact private reviewed/);
 await A.rejects(full({binary,firmware:reference}),/exact private reviewed/);
});
