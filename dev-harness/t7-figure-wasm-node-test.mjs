import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runArchivedT7FigureWasmFixture} from './t7-figure-wasm-runner.mjs';
const bytes=new Uint8Array(await readFile(process.argv[2]));
const r=await runArchivedT7FigureWasmFixture(bytes);
assert.deepEqual(r,{stamp:'SYNTHETIC TEST ONLY',deviceFamily:'Tama-Go figure SPI',passed:true,stockVerified:false,unlocks:false,gate:'quiet-checkpoint'});
await assert.rejects(runArchivedT7FigureWasmFixture(Uint8Array.of(0,97,115,109,1,0,0,0)),/SHA-256/);
// A custom name section changes identity without changing the ABI.
const impostor=new Uint8Array(bytes.length+4);
impostor.set(bytes);impostor.set([0,2,1,120],bytes.length);
const shape=m=>WebAssembly.Module.exports(m);
assert.deepEqual(shape(await WebAssembly.compile(impostor)),shape(await WebAssembly.compile(bytes)));
await assert.rejects(runArchivedT7FigureWasmFixture(impostor),/SHA-256/);
const tampered=bytes.slice();tampered[tampered.length-1]^=1;
await assert.rejects(runArchivedT7FigureWasmFixture(tampered),/SHA-256/);
console.log(JSON.stringify(r));
