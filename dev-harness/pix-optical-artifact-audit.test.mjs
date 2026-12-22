import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inspectPinnedPixOpticalArtifact} from './pix-optical-artifact-audit.mjs';
const software=async name=>readFile(new URL('../tests/pix/pkg/'+name,import.meta.url));
test('both exact shipping binaries have CI symbols; inventory instantiates neither',async()=>{
 const original=await software('pix_fast_bg.wasm'),party=await software('pocketpet_wasm_bg.wasm');
 const a=await inspectPinnedPixOpticalArtifact({model:'pix',bytes:original});
 const b=await inspectPinnedPixOpticalArtifact({model:'pixparty',bytes:party});
 assert.notEqual(a.sha,b.sha);
 assert.deepEqual(a.helperNames,b.helperNames);
 for(const x of [a,b]) assert.equal(x.instances||x.scanReady||x.guestVerified||x.unlocks,false);
 await assert.rejects(inspectPinnedPixOpticalArtifact({model:'pixparty',bytes:original}),/Unknown/);
 const tamper=Uint8Array.from(party);tamper[tamper.length-1]^=1;
 await assert.rejects(inspectPinnedPixOpticalArtifact({model:'pixparty',bytes:tamper}),/Unknown/);
 await assert.rejects(inspectPinnedPixOpticalArtifact({model:'id',bytes:party}),/Unknown/);
});
