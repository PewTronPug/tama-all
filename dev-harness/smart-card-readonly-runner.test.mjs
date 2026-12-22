import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {runSmartReadOnlyGenerated} from './smart-card-readonly-runner.mjs';
const bytes=await readFile(new URL('./smart-card-readonly-generated.wasm',import.meta.url));
test('actual generated native read-only Smart card audit and quarantine, no arbitrary media entry',async()=>assert.deepEqual(await runSmartReadOnlyGenerated(bytes),{stamp:'SYNTHETIC TEST ONLY',model:'smart',readCommandsVerified:true,programAttemptQuarantined:true,internalNorUnchanged:true,retailMedia:false,guestVerified:false,unlocks:false}));
test('tampered or spoofed oversized generated audit input rejected',async()=>{
 const altered=Buffer.from(bytes);altered[0]^=1;await assert.rejects(runSmartReadOnlyGenerated(altered),/pin mismatch/);
 const oversized=new Uint8Array(2*1024*1024+1);Object.defineProperty(oversized,'length',{value:1});await assert.rejects(runSmartReadOnlyGenerated(oversized),/required/);
});
