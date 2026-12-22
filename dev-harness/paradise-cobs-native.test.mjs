import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generatedCobsFrame,decodeGeneratedCobsFrame,proveGeneratedParadiseCobs} from './paradise-cobs-native.mjs';
const root=process.env.PARADISE_FULL_CANDIDATE;
const files=async()=>({js:await readFile(root+'/pocketpet_wasm.js'),wasm:await readFile(root+'/normalized.wasm'),program:await readFile(new URL('./paradise-cobs-generated-cpu.bin',import.meta.url))});
test('COBS framing limits, embedded zero and header rejects',()=>{
 for(const p of [Uint8Array.of(0,1,0,255),new Uint8Array(247),new Uint8Array(247).fill(255)])assert.deepEqual(decodeGeneratedCobsFrame(generatedCobsFrame(p)),p);
 assert.throws(()=>generatedCobsFrame(new Uint8Array(248)),/bounded/);
 assert.throws(()=>decodeGeneratedCobsFrame(generatedCobsFrame(Uint8Array.of(1),{session:9})),/header/);
 assert.throws(()=>decodeGeneratedCobsFrame(Uint8Array.of(5,1,0)),/block/);
});
for(const fault of ['none','checksum','session','padding','malformed','oversize','wrong-body','cancel-partial','cancel-reviewed'])test('native COBS '+fault,{skip:!root},async()=>{
 const r=await proveGeneratedParadiseCobs({...await files(),fault});assert(r.rollbackExact&&!r.stockVerified&&!r.unlocks);
 if(fault.startsWith('cancel'))return;
 assert(r.actualNativeEcho&&r.localBRequired&&r.actualNativePayloadBytes===247&&r.displacedRetained&&r.flashUnchanged);
 console.log(fault,r.actualRx,r.actualTx,r.terminalCycles,r.terminalPC,r.nativePayloadSha256);
});
test('native COBS rejects unknown binary before boot',{skip:!root},async()=>{const x=await files();x.program[200]^=1;await assert.rejects(proveGeneratedParadiseCobs(x),/program pin/);});
import {generatedParadiseCobsColdFixture as make,verifyGeneratedParadiseCobsCold as verify} from './paradise-cobs-native.mjs';
test('native COBS cold exact fixture, input snapshot, corrupted and swapped rejects',{skip:!root},async()=>{
 const x=await files(),s=await make(x),clone=structuredClone(s),pending=verify({...x,saved:clone});clone.baseline.fill(99);clone.displaced.fill(99);
 const r=await pending;assert(r.coldBaseline&&r.coldDisplaced&&!r.stockVerified&&!r.unlocks);
 const bad=structuredClone(s);bad.displaced[bad.displaced.length-1]^=1;
 await assert.rejects(verify({...x,saved:bad}),/oracle mismatch/);
 await assert.rejects(verify({...x,saved:{baseline:s.displaced,displaced:s.baseline}}),/oracle mismatch/);
});
