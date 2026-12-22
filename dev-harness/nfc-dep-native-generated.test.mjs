import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {runGeneratedNativeDep as run} from './nfc-dep-native-generated.mjs';
const binary=await readFile(new URL('./nfc-dep-native-generated.wasm',import.meta.url));
for(const model of ['fouru','fouruplus'])test(model+' generated native Type A + DEP/LLCP/SNEP 3-fragment receipt',async()=>{
 const r=await run({model,binary});assert.equal(r.model,model);assert.equal(r.upstreamProfile,model==='fouru'?'4u-plain':'4u');
 for(const k of ['typeAActivation','atrLlcp','snepThreeFragments','syntheticMimeOnly','nativeCrc'])assert.equal(r[k],true);
 assert.equal(r.replyDelayCycles,9000);assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert.equal(r.guestVerified,false);assert.equal(r.unlocks,false);
});
test('unknown model, modified bytecode and arbitrary payload/firmware refuse',async()=>{
 const bad=binary.slice();bad[bad.length-1]^=1;await assert.rejects(run({model:'fouru',binary:bad}),/pin mismatch/);
 await assert.rejects(run({model:'friends',binary}),/Select/);await assert.rejects(run({model:'fouruplus',binary,payload:Uint8Array.of(1)}),/Only/);
});
