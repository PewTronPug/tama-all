import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedParadisePlaydateTcp as prove,generatedParadisePlaydateCold as make,verifyGeneratedParadisePlaydateCold as verify} from './paradise-playdate-tcp-native.mjs';
const root=process.env.PARADISE_FULL_CANDIDATE;
const files=async()=>({js:await readFile(root+'/pocketpet_wasm.js'),wasm:await readFile(root+'/normalized.wasm'),program:await readFile(new URL('./paradise-tcp-playdate-generated-cpu.bin',import.meta.url))});
for(const fault of ['none','retry','body-altered','cancel-partial','cancel-reviewed'])test('actual native playdate TCP '+fault,{skip:!root},async()=>{
 const r=await prove({...await files(),fault});assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert(r.rollbackExact&&r.flashUnchanged&&!r.stockVerified&&!r.unlocks);
 if(fault==='body-altered'){assert.equal(r.validChunks,2);assert.equal(r.validBytes,8192);return;}
 if(fault==='cancel-partial'){assert.equal(r.validChunks,3);assert.equal(r.validBytes,12288);return;}
 assert.equal(r.validBytes,131092);assert.equal(r.validChunks,33);
 if(fault==='cancel-reviewed')return;
 assert(r.nativeSha256Mask&&r.explicitNativeB&&r.displacedRetained);assert.equal(r.nativeFold,3506285639);assert.equal(r.nativeCRC.length,33);assert.equal(r.nativeCRC[32],10749);assert.equal(r.nativeTail[17],12);
 if(fault==='none'){assert.equal(r.nativeUartBytes,131657);assert.equal(r.nativeTxBytes,180);assert.equal(r.terminalCycles,'56010753');assert.equal(r.terminalPC,1328);}
 else{assert.equal(r.nativeNak,1);assert.equal(r.nativeEnq,1);}
});
test('actual native playdate exact cold oracle and independently swapped/corrupt checkpoint rejection',{skip:!root},async()=>{
 const input=await files(),saved=await make(input);
 const owned=structuredClone(saved),pending=verify(input,owned);owned.baseline.fill(0);owned.displaced.fill(0);
 assert((await pending).coldVerified);
 await assert.rejects(verify(input,{baseline:saved.displaced,displaced:saved.baseline}),/oracle mismatch/);
 const bad=structuredClone(saved);bad.displaced[bad.displaced.length-1]^=1;await assert.rejects(verify(input,bad),/oracle mismatch/);
});
test('program pin rejects changed fixed binary and other input fields',{skip:!root},async()=>{
 const x=await files();x.program[100]^=1;await assert.rejects(prove(x),/pin mismatch/);await assert.rejects(prove({...x,model:'neon'}),/only/);
});
import {proveGeneratedParadisePlaydateReciprocal as reciprocal} from './paradise-playdate-tcp-native.mjs';
for(const fault of ['none','tx-retry','cancel-transmit','cancel-reviewed'])test('actual native reciprocal playdate TCP '+fault,{skip:!root},async()=>{
 const input=await files();input.program=await readFile(new URL('./paradise-tcp-playdate-reciprocal-generated-cpu.bin',import.meta.url));
 const r=await reciprocal({...input,fault});assert(r.rollbackExact&&r.flashUnchanged&&!r.stockVerified&&!r.unlocks);
 assert.equal(r.validBytes,131092);
 if(fault.startsWith('cancel')){assert.equal(r.nativeTxAcknowledgedChunks,fault==='cancel-transmit'?3:0);return;}
 assert(r.actualNativeReciprocalTx&&r.explicitNativeB&&r.displacedRetained);assert.equal(r.txPayloadBytes,131092);assert.equal(r.txChunks,33);assert.equal(r.txFold,1008987076);assert.equal(r.txCRC[32],3098);assert.equal(r.nativeTxTail[17],15);
 if(fault==='none'){assert.equal(r.nativeUartBytes,131827);assert.equal(r.nativeTxBytes,131812);assert.equal(r.terminalCycles,'343091222');assert.equal(r.terminalPC,1850);}
 else assert.equal(r.nativeTxRetry,1);
});
import {generatedParadisePlaydateReciprocalCold as makeReciprocal,verifyGeneratedParadisePlaydateReciprocalCold as verifyReciprocal} from './paradise-playdate-tcp-native.mjs';
test('actual native reciprocal exact cold oracle independently rejects receive-only and corrupt checkpoint',{skip:!root},async()=>{
 const rx=await files(),input={...rx,program:await readFile(new URL('./paradise-tcp-playdate-reciprocal-generated-cpu.bin',import.meta.url))};
 const saved=await makeReciprocal(input),other=await make(rx);
 assert((await verifyReciprocal(input,saved)).coldVerified);
 await assert.rejects(verifyReciprocal(input,other),/oracle mismatch/);
 const dirty=structuredClone(saved);dirty.displaced[dirty.displaced.length-1]^=1;await assert.rejects(verifyReciprocal(input,dirty),/oracle mismatch/);
});
import {proveGeneratedParadisePlaydatePhases as phases} from './paradise-playdate-tcp-native.mjs';
for(const fault of ['none','decline','no-breed','wrong-sync','wrong-result','cancel-choice','ambiguous-choice','peer-decline'])test('actual native playdate later phases '+fault,{skip:!root},async()=>{
 const input=await files();input.program=await readFile(new URL('./paradise-tcp-playdate-phases-generated-cpu.bin',import.meta.url));
 const r=await phases({...input,fault});assert(r.rollbackExact&&r.flashUnchanged&&!r.stockVerified&&!r.unlocks);
 assert.equal(r.validBytes,131092);
 if(['wrong-sync','wrong-result','cancel-choice','ambiguous-choice'].includes(fault)){assert.equal(r.nativeTxAcknowledgedChunks,33);assert(r.label);return;}
 assert(r.actualNativeReciprocalTx&&r.explicitNativeB&&r.displacedRetained);assert.equal(r.nativeLaterPhases.friendship,7);
 if(fault==='none'){assert.deepEqual(r.nativeLaterPhases,{friendship:7,result:4,canBreed:true,localChoice:true,sync1:true,sync2:true});assert.equal(r.nativeUartBytes,131922);assert.equal(r.nativeTxBytes,131867);assert.equal(r.terminalCycles,'342693770');assert.equal(r.terminalPC,1974);}
 if(fault==='decline')assert.deepEqual(r.nativeLaterPhases,{friendship:7,result:0,canBreed:true,localChoice:false,sync1:true,sync2:false});
 if(fault==='peer-decline')assert.deepEqual(r.nativeLaterPhases,{friendship:7,result:0,canBreed:true,localChoice:true,sync1:true,sync2:false});
 if(fault==='no-breed')assert.deepEqual(r.nativeLaterPhases,{friendship:7,result:0,canBreed:false,localChoice:null,sync1:false,sync2:false});
});
import {generatedParadisePlaydatePhasesCold as makePhases,verifyGeneratedParadisePlaydatePhasesCold as verifyPhases} from './paradise-playdate-tcp-native.mjs';
test('actual native later phases cold oracle rejects prior reciprocal and corrupt checkpoint',{skip:!root},async()=>{
 const rx=await files(),input={...rx,program:await readFile(new URL('./paradise-tcp-playdate-phases-generated-cpu.bin',import.meta.url))};
 const saved=await makePhases(input),other=await makeReciprocal({...rx,program:await readFile(new URL('./paradise-tcp-playdate-reciprocal-generated-cpu.bin',import.meta.url))});
 assert((await verifyPhases(input,saved)).coldVerified);
 await assert.rejects(verifyPhases(input,other),/oracle mismatch/);
 const dirty=structuredClone(saved);dirty.displaced[dirty.displaced.length-1]^=1;await assert.rejects(verifyPhases(input,dirty),/oracle mismatch/);
});
