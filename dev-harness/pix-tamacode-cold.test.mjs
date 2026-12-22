import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generatedOriginalPixQrColdFixture as o,verifyOriginalPixQrCold as ov} from './pix-original-generated-cpu-dma.mjs';
import {generatedPartyQrColdFixture as p,verifyPartyQrCold as pv} from './pix-party-tamacube-candidate.mjs';
const originalBinary=await readFile(new URL('../tests/pix/pkg/pix_fast_bg.wasm',import.meta.url));
const partyBinary=await readFile(new URL('./pix-party-tamacube-qr-generated.wasm',import.meta.url));
test('separate original/Party cold native generated states; frozen inputs and foreign checkpoint refusal',async()=>{
 const original=await o({binary:originalBinary}),party=await p({binary:partyBinary});
 for(const [model,binary,verify,saved,other] of [['pix',originalBinary,ov,original,party],['pixparty',partyBinary,pv,party,original]]){
  const clone=structuredClone(saved),pending=verify({binary,saved:clone});clone.baseline.fill(42);clone.displaced.fill(43);
  const receipt=await pending;assert.equal(receipt.model,model);assert(receipt.coldBaseline&&receipt.coldDisplaced&&!receipt.stockScanVerified&&!receipt.unlocks);
  await assert.rejects(verify({binary,saved:other}));
  const corrupt=structuredClone(saved);corrupt.displaced[corrupt.displaced.length-1]^=1;
  await assert.rejects(verify({binary,saved:corrupt}));
  let called=false;const accessor={baseline:saved.baseline,get displaced(){called=true;return saved.displaced;}};
  await assert.rejects(verify({binary,saved:accessor}),/checkpoint/);assert(!called);
 }
});
