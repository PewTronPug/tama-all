import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {proveGeneratedNfcNativeSlot as prove} from './nfc-generated-native-slot-read.mjs';
const fixtures=[
 ['fouru','../fouru-clock-local.wasm','4UQ1',0x5b0000,'7d69c7eef0e50836f47abdaa117d2fb8da3e70447f3382a6b1ad446afdddfbd3'],
 ['fouruplus','../normal-color/fouruplus-core.wasm','CCP1',0x5c0000,'a2842c1492c55ab1d75b83852b72e4e21fb7eea10dd4c22457643af39ea8e78e']
];
for(const [model,path,format,offset,hash] of fixtures)test(model+' actual native immutable synthetic slot and CPU read',async()=>{
 const binary=new Uint8Array(fs.readFileSync(new URL(path,import.meta.url))),r=await prove({model,binary});
 assert.equal(r.format,format);assert.equal(r.slotOffset,offset);assert.equal(r.actualCpuRead,96);assert.equal(r.terminalPC,33555030);assert.equal(r.cycles,16200);assert.equal(r.sectorCount,1);assert.equal(r.nativeRecordSha256,hash);
 assert(r.nativePlanMatchesGolden&&r.nativeBaselineRollback&&r.displacedRetained&&r.badCrcRejected&&r.nativeWrongModelRejected&&r.nativeWrongDigestRejected&&!r.stockVerified&&!r.unlocks);
});
test('cross binary pin, corrupted binary and wrong model refuse',async()=>{
 for(const [model,path] of fixtures){
  const other=fixtures.find(x=>x[0]!==model);await assert.rejects(prove({model,binary:new Uint8Array(fs.readFileSync(new URL(other[1],import.meta.url)))}),/pin mismatch/);
  const b=new Uint8Array(fs.readFileSync(new URL(path,import.meta.url)));b[0]^=1;await assert.rejects(prove({model,binary:b}),/pin mismatch/);
 }await assert.rejects(prove({model:'friends',binary:new Uint8Array(5)}),/Exact generated lane/);
});
import {proveGeneratedNativeNorProgram as program} from './nfc-generated-native-slot-read.mjs';
for(const [model,path,format,offset,hash] of fixtures)test(model+' actual RAM-executed native NOR program and partial abort',async()=>{
 const r=await program({model,binary:new Uint8Array(fs.readFileSync(new URL(path,import.meta.url)))});
 assert.equal(r.format,format);assert.equal(r.nativeLiveOverlayOffset,offset);assert.equal(r.nativeProgrammedBytes,96);assert.equal(r.nativeReadbackBytes,96);assert.equal(r.nativeLiveOverlayCount,1);assert.equal(r.terminalPC,4174);assert.equal(r.cycles,21600);assert.equal(r.recordSha256,hash);
 assert.equal(r.partialProgrammedBytes,3);assert.equal(r.partialCycles,6091);assert.equal(r.blockedBusySnapshots,1);assert(r.rollbackExact&&r.displacedExact&&r.partialAbortRollback&&!r.stockVerified&&!r.unlocks);
});
