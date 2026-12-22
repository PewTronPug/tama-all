import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {openGeneratedDepStreamEndpoint as open,runGeneratedDepStreamFixture as run} from './nfc-pane-dep-stream.mjs';
const fouru=await readFile(new URL('./fouru-dep-stream-generated.wasm',import.meta.url)),plus=await readFile(new URL('./fouruplus-dep-stream-generated.wasm',import.meta.url));
for(const [model,binary,checkpoint] of [['fouru',fouru,'4UQ1'],['fouruplus',plus,'CCP1']])test(model+' independently drains 134 native host FIFO bytes, checks delay/CRC/bare/overflow',async()=>{
 const r=await run({model,binary});assert.equal(r.checkpointFamily,checkpoint);assert.equal(r.responseBytes,134);assert.equal(r.chipFifoBytes,64);assert.equal(r.replyDelayCycles,9000);assert.equal(r.byteCycles,1132);
 for(const k of ['crcAndFinalIrq','bareActivationNoCrc','overflowQuarantined','wrongAndDuplicateTurnRejected'])assert.equal(r[k],true);
 assert.equal(r.guestVerified,false);assert.equal(r.unlocks,false);
});
test('foreign model, tampered ABI and arbitrary extra fixture refuse',async()=>{
 await assert.rejects(open({model:'fouru',binary:plus}),/Wrong exact/);
 await assert.rejects(open({model:'fouruplus',binary:fouru}),/Wrong exact/);
 const bad=Uint8Array.from(fouru);bad[bad.length-1]^=1;await assert.rejects(open({model:'fouru',binary:bad}),/Wrong exact/);await assert.rejects(open({model:'friends',binary:plus}),/required/);
 await assert.rejects(open({model:'fouru',binary:fouru,rom:new Uint8Array(1)}),/only/);
});

test('all three native lanes use one copied model and binary, regardless of caller mutation',async()=>{
 let modelReads=0,binaryReads=0;const opts={get model(){return ++modelReads===1?'fouru':'fouruplus';},get binary(){return ++binaryReads===1?fouru:plus;}};
 const r=await run(opts);assert.equal(r.model,'fouru');assert.equal(r.checkpointFamily,'4UQ1');assert.equal(modelReads,1);assert.equal(binaryReads,1);
 const caller={model:'fouru',binary:Uint8Array.from(fouru)},pending=run(caller);caller.model='fouruplus';caller.binary.fill(0);caller.binary=plus;
 assert.equal((await pending).model,'fouru');
});
