import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readParadiseUartDiagnostics,requireParadiseWireLock} from '../companion/devices/paradise-native-boundary.mjs';
import {runParadiseSyntheticBoundaryTests} from './paradise-uart-boundary.mjs';
test('synthetic Paradise/My Lab checks do not interact with UART or unlock any route',()=>{
 const r=runParadiseSyntheticBoundaryTests();
 assert.equal(r.stamp,'SYNTHETIC TEST ONLY');
 assert(r.passed,JSON.stringify(r));
 assert.equal(r.checks.length,13);
 assert.equal(r.unlocks,false);
});
test('clock accessors and malformed/native-width observations fail closed',()=>{
 const x=readParadiseUartDiagnostics({get rtc_seconds(){throw Error('must not access getter');},program_counter:()=>9007199254740992n},{model:'paradise'});
 assert.equal(x.rtcSeconds,null);assert.equal(x.programCounter,null);
 assert.equal(x.editionVerified,false);assert.equal(x.paradiseEdition,null);
 assert.throws(()=>requireParadiseWireLock({model:'paradise',action:'food',edition:'Neon Planets',verified:true}),/Locked: Send Food requires independently verified Neon/);
});
test('bundled public Paradise and My Lab WASMs have clock/PC but do not expose a UART/status interface',async()=>{
 for(const path of ['../pkg/pocketpet_wasm_bg.wasm','../my-lab/native/pocketpet_wasm_bg.wasm','../my-lab/pocketpet_wasm_bg.wasm']){
  const names=WebAssembly.Module.exports(await WebAssembly.compile(await readFile(new URL(path,import.meta.url)))).map(x=>x.name);
  for(const f of ['browsercore_rtc_seconds','browsercore_program_counter'])assert(names.includes(f),path+' '+f);
  assert(!names.some(n=>/(?:wire_|uart_)/.test(n)),path);
 }
});
