import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedPsMutableCpu as prove} from './ps-pierce-generated-cpu-mutable.mjs';
const binary=await readFile(new URL('./ps-pierce-native-cpu-mutable-generated.wasm',import.meta.url));
test('actual P’s native CPU generated standard program/erase reads WEL/WIP, page wrap, NOR bit clearing and sector edge',async()=>{
 const r=await prove({binary});A.deepEqual(r.nativeReadback,[0,173,82,81,2,1,1,0,0,2,81,1,0,0,1,1,0,255,255,67]);
 A.equal(r.baselineCycles,'368');A.equal(r.terminalCycles,'10690');A.equal(r.terminalPC,33556794);
 A(r.actualCpuProgramErase&&r.pageWrapExact&&r.programBitsOnlyClear&&r.eraseSectorExact&&r.adjacentSectorUnchanged&&r.volatileSameInstanceReseat&&r.freshMediaIsolated&&r.internalNorUnchanged&&r.exactFreshRestore&&r.lcdExact&&r.rollbackExact&&r.displacedRetained);
 A(!r.stockVerified&&!r.unlocks);
});
for(const fault of ['cancel','no-wel'])test('actual P’s generated CPU refuses '+fault+' and rolls back',async()=>{const r=await prove({binary,fault});A(r.refused&&r.rollbackExact&&!r.stockVerified&&!r.unlocks);});
test('no stock, other model, arbitrary card or direct host SIO; exact dedicated native pin',async()=>{
 for(const bad of [{model:'idl'},{media:new Uint8Array(1)},{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({binary,...bad}),/fixed generated/);
 for(const f of ['./ps-pierce-stock-readonly.wasm','./ps-pierce-native-mutable-generated.wasm'])await A.rejects(prove({binary:await readFile(new URL(f,import.meta.url))}),/runtime pin/);
 const mod=await WebAssembly.compile(binary);
 A(WebAssembly.Module.exports(mod).every(x=>x.name==='memory'||x.name==='_initialize'||x.name.startsWith('ps_mut_cpu_')));
 A(!WebAssembly.Module.exports(mod).some(x=>/fixture_byte|fixture_select|color_rom|media_input/.test(x.name)));
});
