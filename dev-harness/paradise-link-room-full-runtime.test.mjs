import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {join} from 'node:path';
import {smokeCompiledLinkRoom as smoke} from './paradise-link-room-full-runtime.mjs';
const dir=process.env.PARADISE_LINK_ROOM_CANDIDATE_DIST;
test('actual full compiled private native candidate ABI refuses two unloaded guests',{skip:!dir},async()=>{
 const js=await readFile(join(dir,'pocketpet_wasm.js')),wasm=await readFile(join(dir,'normalized.wasm'));
 const r=await smoke({js,wasm});
 assert.deepEqual(r,{stamp:'UNLOADED FULL NATIVE DIAGNOSTIC ONLY',twoIndependentEmptyGuests:true,diagnosticAbi:true,wireRefused:true,firmwareLoaded:false,guestVerified:false,losslessVerified:false,unlocks:false});
 const bad=Uint8Array.from(wasm);bad[bad.length-1]^=1;
 await assert.rejects(smoke({js,wasm:bad}),/pin mismatch/);
});
test('arbitrary runtime refuses before loader invocation',async()=>{
 await assert.rejects(smoke({js:Uint8Array.of(1),wasm:Uint8Array.of(2)}),/pin mismatch/);
});
