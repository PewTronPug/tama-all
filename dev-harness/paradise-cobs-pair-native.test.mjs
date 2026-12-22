import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedParadiseCobsPair as run} from './paradise-cobs-pair-native.mjs';
const root=process.env.PARADISE_FULL_CANDIDATE;
const files=async()=>({js:await readFile(root+'/pocketpet_wasm.js'),wasm:await readFile(root+'/normalized.wasm'),initiator:await readFile(new URL('./paradise-cobs-initiator-generated-cpu.bin',import.meta.url)),receiver:await readFile(new URL('./paradise-cobs-generated-cpu.bin',import.meta.url))});
for(const fault of ['none','cancel-before-start','cancel-before-reply','corrupt-in-flight'])test('actual native two-CPU pair '+fault,{skip:!root},async()=>{
 const r=await run({...await files(),fault});assert(r.rollbackExact&&r.flashUnchanged&&!r.stockVerified&&!r.unlocks);
 if(fault==='none'){assert(r.bothCpuGuest&&r.bothLocalB&&r.bothStationaryWhileWaiting&&r.queuesEmpty&&r.displacedRetained);assert.deepEqual(r.actualNativeTx,[273,33]);assert.equal(r.nativePayloadSha256,'936c3b9bd7122ab3682e076a9bb296976a6f4bd2631b284d884db6f6395e466b');console.log(r);}
});
import {generatedParadiseCobsPairColdFixture as make,verifyGeneratedParadiseCobsPairCold as verify} from './paradise-cobs-pair-native.mjs';
test('two actual native role cold snapshots fixed and immutable; swapped or corrupt refused',{skip:!root},async()=>{
 const x=await files(),s=await make(x),clone=structuredClone(s),promise=verify({...x,saved:clone});Object.values(clone).forEach(b=>b.fill(99));
 const r=await promise;assert(r.coldBaselineBoth&&r.coldDisplacedBoth&&!r.stockVerified&&!r.unlocks);
 const bad=structuredClone(s);bad.displacedA[bad.displacedA.length-1]^=1;
 await assert.rejects(verify({...x,saved:bad}),/oracle mismatch/);
 await assert.rejects(verify({...x,saved:{...s,baselineA:s.baselineB,baselineB:s.baselineA}}),/oracle mismatch/);
});
test('two role programs pinned independently',{skip:!root},async()=>{const x=await files();x.initiator[200]^=1;await assert.rejects(run(x),/program pin/);});
const negotiatedFiles=async()=>({...await files(),initiator:await readFile(new URL('./paradise-cobs-negotiated-initiator.bin',import.meta.url)),receiver:await readFile(new URL('./paradise-cobs-negotiated-receiver.bin',import.meta.url))});
for(const fault of ['none','corrupt-negotiation','refuse-capability','cancel-before-reply'])test('actual native negotiated pair '+fault,{skip:!root},async()=>{
 const r=await run({...await negotiatedFiles(),fault});assert(r.rollbackExact&&r.flashUnchanged&&!r.stockVerified&&!r.unlocks);
 if(fault==='none'){assert(r.actualNativeCapabilityNegotiation&&r.bothLocalB&&r.bothStationaryWhileWaiting&&r.queuesEmpty);assert.deepEqual(r.actualNativeTx,[298,45]);console.log(r);}
});
test('negotiated native role pair cold separates previous mode and rejects mismatch',{skip:!root},async()=>{
 const x=await negotiatedFiles(),s=await make(x),r=await verify({...x,saved:s});assert(r.coldBaselineBoth&&r.coldDisplacedBoth&&!r.unlocks);
 await assert.rejects(verify({...await files(),saved:s}),/oracle mismatch/);
 await assert.rejects(run({...x,receiver:(await files()).receiver}),/programs only/);
});
