import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readSmartCardBusDiagnostics,requireSmartWireLock} from '../companion/devices/smart-native-boundary.mjs';
import {runSmartSyntheticBoundaryTests} from './smart-boundary.mjs';

test('synthetic Smart boundary routes all read-only paths and rejects writes/misrouting',()=>{
 const result=runSmartSyntheticBoundaryTests();
 assert.equal(result.stamp,'SYNTHETIC TEST ONLY');
 assert.equal(result.unlocks,false);
 assert(result.passed,JSON.stringify(result));
 assert.equal(result.checks.length,10);
 assert.throws(()=>requireSmartWireLock({model:'smart',path:'__proto__',media:'internal-nor',action:'inspect-nor'}),/known diagnostic path/);
});

test('diagnostics sample only those three existing native methods, handle invalid values, and expose no bytes',()=>{
 const called=[];
 const x=readSmartCardBusDiagnostics(new Proxy({
  web_flash_phase:()=>1,web_flash_revision:()=>-1,sm_cycles:()=>9007199254740995n,
 },{get:(o,k)=>{called.push(k);return o[k];}}));
 assert.deepEqual([...new Set(called)].sort(),['sm_cycles','web_flash_phase','web_flash_revision']);
 assert.deepEqual(x.internalNor,{phase:1,programming:true,revision:0xffffffff});
 assert.equal(x.cycles,'9007199254740995');assert.equal(x.activePetDependency,null);assert.equal(x.slot,null);
 assert.equal(readSmartCardBusDiagnostics({web_flash_phase:()=>NaN,web_flash_revision:()=>{throw Error();},sm_cycles:()=>-1n}).internalNor.programming,null);
});

test('bundled Smart RTC binary exposes the observed telemetry functions without guest boot',async()=>{
 const wasm=await readFile(new URL('../smart-local/web-engine-rtc.wasm',import.meta.url));
 const exports=WebAssembly.Module.exports(await WebAssembly.compile(wasm));
 for(const name of ['web_flash_phase','web_flash_revision','sm_cycles'])
  assert(exports.some(x=>x.kind==='function'&&x.name===name),name);
 // Do not discover or guess alternate card endpoints. In absence of
 // independently verified card and slot evidence the boundary still locks.
 assert.equal(readSmartCardBusDiagnostics({}).cardBusVerified,false);
});
