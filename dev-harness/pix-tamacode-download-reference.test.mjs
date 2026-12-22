import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixedOriginalPixTamaCodeFrame,inspectOriginalPixDownload,ORIGINAL_PIX_DIAGNOSTIC_ITEM} from './pix-tamacode-download-reference.mjs';
import {proveOriginalPixGeneratedTamaCode as prove} from './pix-original-generated-cpu-dma.mjs';
const binary=await readFile(new URL('../tests/pix/pkg/pix_fast_bg.wasm',import.meta.url));
test('fixed original TMG download 53 binary bytes, no Party or local preview confusion',async()=>{
 const r=await fixedOriginalPixTamaCodeFrame();
 assert.equal(r.payload.length,53);assert.equal(r.frame.length,55296);
 assert.equal(r.receipt.itemId,ORIGINAL_PIX_DIAGNOSTIC_ITEM);
 assert.equal(r.receipt.wireVersion,0);assert(!r.receipt.unlocks&&!r.receipt.guestVerified);
 const altered=r.payload.slice();altered[6]^=1;
 await assert.rejects(inspectOriginalPixDownload(altered),/qualifying/);
 await assert.rejects(inspectOriginalPixDownload(new Uint8Array(52)),/53-byte/);
 await assert.rejects(prove({binary,model:'pixparty'}),/Fixed generated/);
 await assert.rejects(prove({binary,frame:r.frame}),/Fixed generated/);
});
for(const caseId of ['intact','finder-damaged'])test('actual original Pix full native CPU copied generated QR '+caseId,async()=>{
 const r=await prove({binary,caseId});assert.equal(r.actualNativeDmaBlocks,18);assert.equal(r.actualGuestCpuCopiedBytes,55296);
 assert.equal(r.terminalPC,94);assert.equal(r.terminalCycles,'9120017');
 assert(r.generatedTamaCode&&r.freshNativeStateExact&&r.freshNativeLcdExact&&r.rollbackExact&&r.displacedRetained);
 assert(!r.cameraConsentRequested&&!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
 const reference=await fixedOriginalPixTamaCodeFrame(caseId);
 assert.deepEqual(r.nativeOpticalReference,reference.frame);assert.deepEqual(r.generatedPayload,reference.payload);
});
