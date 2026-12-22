import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {runGeneratedNativeRf as run} from './nfc-rf-native-generated.mjs';
const binary=await readFile(new URL('./nfc-rf-native-generated.wasm',import.meta.url));
for(const model of ['fouru','fouruplus'])test(model+' exact upstream PN512 peer RF timing/CRC/drop diagnostic',async()=>{
 const r=await run({binary,model});assert.equal(r.nativeAirRate,212000);assert.equal(r.nativeCrc,true);assert.equal(r.twoDirections,true);
 assert.equal(r.unarmedAndBusyDrops,true);assert.equal(r.resetFlush,true);assert.equal(r.guestVerified,false);assert.equal(r.unlocks,false);
});
test('wrong model and tampered generated binary refuse',async()=>{
 const bad=Uint8Array.from(binary);bad[bad.length-1]^=1;
 await assert.rejects(run({binary:bad,model:'fouru'}),/pin mismatch/);await assert.rejects(run({binary,model:'friends'}),/Select/);await assert.rejects(run({binary,model:'fouru',firmware:new Uint8Array(1)}),/Only/);
});
