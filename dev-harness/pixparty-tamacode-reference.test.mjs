import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixedGeneratedPartyTamaCode,generatedPartyYuyv} from './pixparty-tamacode-reference.mjs';
import {inspectOriginalPixDownload} from './pix-tamacode-download-reference.mjs';
import {proveGeneratedPartyTamaCode as prove} from './pix-party-tamacube-candidate.mjs';
const read=n=>readFile(new URL(n,import.meta.url)),binary=await read('./pix-party-tamacube-qr-generated.wasm');
test('separate TG2 type8 synthetic party record and C matrix pin',async()=>{
 const r=await fixedGeneratedPartyTamaCode();
 assert.equal(r.payload.length,53);assert.equal(r.payloadSha256,'009dd8691b89227376811e7393ea5daf11911e00a47809729237e0c754fd5653');
 assert.equal(r.rows.length,29);assert(r.rows.every(x=>x.length===29));
 const c=await read('./pix-party-generated-qr-fixture.inc');for(const row of r.rows)assert(c.toString().includes('"'+row+'"'));
 await assert.rejects(inspectOriginalPixDownload(r.payload),/qualifying/);
 await assert.rejects(prove({binary,model:'pix'}),/Fixed generated/);
 await assert.rejects(prove({binary:await read('./pix-party-tamacube-cpu-generated.wasm')}),/pin mismatch/);
});
for(const caseId of ['intact','finder-damaged'])test('actual Party native full YUYV capture CPU copy '+caseId,async()=>{
 const r=await prove({binary,caseId}),ref=await generatedPartyYuyv(caseId);
 assert.equal(r.actualNativeYuyvBytes,153600);assert.equal(r.actualNativeCaptureLines,240);assert.equal(r.nativeFrameTicks,4);assert.equal(r.terminalCycles,'5120000');
 assert.equal(r.nativeRamSha256,caseId==='intact'?'6a5c408bf77abd2d62c9a8b48d50b6852cbdf8ef394db68ff70a0d8e3793c9d8':"229677e812a02cde6ea0ebf776f1160f04060e64fcfc684e51b6bb48a315096d");
 assert.deepEqual(r.nativeOpticalReference,ref.frame);assert.deepEqual(r.generatedPayload,ref.payload);
 assert(r.fullFlashExact&&r.freshNativeStateExact&&r.freshNativeLcdExact&&r.rollbackExact&&r.displacedRetained&&r.pendingCheckpointRejected);
 assert(!r.originalPixDmaUsed&&!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
});
test('Party generated full pending CAP cancellation discards and restores',async()=>{
 const r=await prove({binary,caseId:'cancel'});assert(r.partialLines>0&&r.partialLines<240&&r.pendingCheckpointRejected&&r.rollbackExact&&!r.stockScanVerified&&!r.unlocks);
});
