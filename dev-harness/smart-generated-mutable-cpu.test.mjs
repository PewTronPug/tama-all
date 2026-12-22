import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedSmartMutableCpu as prove} from './smart-generated-mutable-cpu.mjs';
const binary=await readFile(new URL('./smart-card-native-cpu-mutable-generated.wasm',import.meta.url));
test('actual Smart native u’nSP CPU card program/erase, native WEL and fixed generated media isolation, exact RTC/NOR',async()=>{
 const r=await prove({binary});A.deepEqual(r.nativeReadback,[0,255,255,255,255,2,0,60,165,48,5,0,255,5,255]);
 A.equal(r.reads,11);A.equal(r.writes,5);A.equal(r.baselineCycles,'12023');A.equal(r.terminalCycles,'36027');
 A(r.actualCpuProgramErase&&r.noWelIgnored&&r.programBitsOnlyClear&&r.eraseSectorExact&&r.adjacentSectorUnchanged&&r.mediaWipedAfterEject&&r.freshMediaIsolated&&r.internalNorUnchanged&&r.exactFreshRestore&&r.rollbackExact&&r.displacedRetained);
 A(!r.lcdCompared&&!r.stockVerified&&!r.unlocks);
});
test('actual native Smart selected/FIFO pending cancels without card/NOR writes, rollback exact',async()=>{
 const r=await prove({binary,fault:'cancel'});A(r.refused&&r.rollbackExact&&!r.stockVerified&&!r.unlocks);
});
test('no arbitrary stock, model, media, checkpoint or direct native card commands',async()=>{
 for(const bad of [{model:'ps'},{media:new Uint8Array(1)},{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({binary,...bad}),/fixed generated/);
 for(const f of ['./smart-stock-card-readonly.wasm','./smart-card-native-disposable.wasm'])await A.rejects(prove({binary:await readFile(new URL(f,import.meta.url))}),/CPU pin/);
 const m=await WebAssembly.compile(binary);A(WebAssembly.Module.exports(m).every(x=>x.name==='memory'||x.name==='_initialize'||x.name.startsWith('smart_mut_cpu_')));
});
