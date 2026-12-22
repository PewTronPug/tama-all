import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runArchivedFouruPlusPn512WasmFixture} from './fouruplus-pn512-wasm-runner.mjs';
await assert.rejects(runArchivedFouruPlusPn512WasmFixture(new Uint8Array()),/Expected/);
const bytes=new Uint8Array(await readFile(process.argv[2]));
const r=await runArchivedFouruPlusPn512WasmFixture(bytes);
assert.deepEqual(r,{stamp:'SYNTHETIC TEST ONLY',deviceFamily:'4U+ archived host UART, modeled PN512 subset',passed:true,stockVerified:false,unlocks:false,clock:'guest cycles',rfVerified:false,nfcidGenerated:false,model:'fouruplus',fouruCheckpointTested:false,contentTested:false,generatedRxBytes:23});
await assert.rejects(runArchivedFouruPlusPn512WasmFixture(Uint8Array.of(0,97,115,109,1,0,0,0)),/SHA-256/);
// A custom name section changes identity without changing the ABI.
const impostor=new Uint8Array(bytes.length+4);
impostor.set(bytes);impostor.set([0,2,1,120],bytes.length);
const shape=m=>WebAssembly.Module.exports(m);
assert.deepEqual(shape(await WebAssembly.compile(impostor)),shape(await WebAssembly.compile(bytes)));
await assert.rejects(runArchivedFouruPlusPn512WasmFixture(impostor),/SHA-256/);
const tampered=bytes.slice();tampered[tampered.length-1]^=1;
await assert.rejects(runArchivedFouruPlusPn512WasmFixture(tampered),/SHA-256/);
console.log(JSON.stringify(r));
