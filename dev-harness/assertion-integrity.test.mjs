import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {runArchivedIrWasmFixture} from './ir-wasm-runner.mjs';
import {runArchivedPn512WasmFixture} from './pn512-wasm-runner.mjs';
import {runArchivedFouruPlusPn512WasmFixture} from './fouruplus-pn512-wasm-runner.mjs';
import {runArchivedPlusColorGpioWasmFixture} from './plus-color-gpio-wasm-runner.mjs';
import {runArchivedSmartCardWasmFixture} from './smart-card-wasm-runner.mjs';
import {runArchivedT7FigureWasmFixture} from './t7-figure-wasm-runner.mjs';
const routes=[['ir','ir-native.c',runArchivedIrWasmFixture],['pn512','pn512-register-lab.c',runArchivedPn512WasmFixture],['fouruplus-pn512','fouruplus-pn512-native.c',runArchivedFouruPlusPn512WasmFixture],['plus-color-gpio','plus-color-gpio-lab.c',runArchivedPlusColorGpioWasmFixture],['smart-card','smart-card-native.c',runArchivedSmartCardWasmFixture],['t7-figure','t7-figure-native.c',runArchivedT7FigureWasmFixture]];
for(const [name,source,run] of routes)test(name+' exact active-assert generated C fixture',async()=>{
 const build=await readFile(new URL('./'+name+'-wasm-build.sh',import.meta.url),'utf8'),c=await readFile(new URL('./'+source,import.meta.url),'utf8');assert.match(build,/-UNDEBUG/);assert.match(c,/#ifdef NDEBUG\s*#error/);
 const bytes=await readFile(new URL('./'+name+'-generated-fixture.wasm',import.meta.url)),m=await WebAssembly.compile(bytes);
 // The old optimized-out fixtures omitted the assertion error path.
 assert(WebAssembly.Module.imports(m).some(x=>x.name==='fd_write'));
 const receipt=await run(bytes);assert.equal(receipt.passed,true);assert.equal(receipt.stockVerified,false);assert.equal(receipt.unlocks,false);
});
