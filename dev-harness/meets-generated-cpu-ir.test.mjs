import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedMeetsCpuIr as prove} from './meets-generated-cpu-ir.mjs';
const binary=await readFile(new URL('./meets-generated-cpu-ir.wasm',import.meta.url));
for(const [fault,rx,cycles,rounds] of [['none',[24,24],[193600,193600],482],['corrupt',[24,24],[193600,193600],482],['truncate',[24,23],[400816,400816],1001],['cancel',[2,2],[65208,65208],161]])test('actual fixed T18 ARM7 native toy UART '+fault,async()=>{
 const r=await prove({binary,model:'on',fault});A.deepEqual(r.nativeGuestBytes,rx);A.deepEqual(r.cycles,cycles);A.equal(r.rounds,rounds);
 A.equal(r.diagnosticAccepted,fault==='none');A.equal(r.freshNativeExact,['none','corrupt'].includes(fault));A.equal(r.displacedRetained,r.freshNativeExact);A(r.rollbackExact&&r.actualGuestCpu&&r.nativeToyUart&&!r.stockVerified&&!r.stationVerified&&!r.unlocks);A.equal(r.stamp,'SYNTHETIC TEST ONLY');
});
test('exact binary, exclusive fixed generated model and fault, no caller firmware/checkpoints',async()=>{
 for(const extra of [{model:'Fairy v057'},{model:'Wonder Garden v063'},{model:'idl'},{fault:'other'},{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({binary,model:'on',...extra}),/Fixed generated/);
 const copy=Uint8Array.from(binary);copy[11]^=1;await A.rejects(prove({binary:copy,model:'on'}),/pin mismatch/);
});
