import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runArchivedParadiseUartWasmFixture} from './paradise-uart-wasm-runner.mjs';
await assert.rejects(runArchivedParadiseUartWasmFixture(new Uint8Array()),/Expected/);
const bytes=new Uint8Array(await readFile(process.argv[2]));
const r=await runArchivedParadiseUartWasmFixture(bytes);
assert.deepEqual(r,{stamp:'SYNTHETIC TEST ONLY',deviceFamily:'archived Paradise and My Lab UART',passed:true,stockVerified:false,unlocks:false,controllerChecks:6,pairedChecks:1,paradiseToMyLab:37,myLabToParadise:29,fifoDepth:16,rxClock:'host-paced',txClock:'guest cycles',gameFlowsVerified:false,networkTested:false});
await assert.rejects(runArchivedParadiseUartWasmFixture(Uint8Array.of(0,97,115,109,1,0,0,0)),/SHA-256/);
// A custom name section changes identity without changing the ABI.
const impostor=new Uint8Array(bytes.length+4);
impostor.set(bytes);impostor.set([0,2,1,120],bytes.length);
const shape=m=>WebAssembly.Module.exports(m);
assert.deepEqual(shape(await WebAssembly.compile(impostor)),shape(await WebAssembly.compile(bytes)));
await assert.rejects(runArchivedParadiseUartWasmFixture(impostor),/SHA-256/);
const tampered=bytes.slice();tampered[tampered.length-1]^=1;
await assert.rejects(runArchivedParadiseUartWasmFixture(tampered),/SHA-256/);
console.log(JSON.stringify(r));
