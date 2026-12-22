import test from 'node:test';import A from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {proveGeneratedMeetsCpuRadio as prove} from './meets-generated-cpu-radio.mjs';
const binary=await readFile(new URL('./meets-generated-cpu-radio.wasm',import.meta.url));
for(const [fault,tx,rx,cycle,raw] of [['none',24,24,6880,162],['corrupt',24,24,6880,163],['truncate',24,12,29672,0],['cancel',0,0,0,0]])test('actual T18 ARM7 app-radio SPI '+fault,async()=>{
 const r=await prove({binary,model:'on',fault});
 A.equal(r.baselineCycles,416);A.equal(r.partialUploadCycles,2440);A.equal(r.partialUploadBytes,13);A.equal(r.nativePhoneCallbackBytes,tx);A.equal(r.nativePhoneCallbacks,tx?1:0);A.equal(r.nativeGuestPayloadBytes,rx);A.equal(r.terminalOrWaitCycles,cycle);A.equal(r.designatedNativeSramByte,raw);A.equal(r.pendingIncomingBytes,rx?rx+rx/6:0);A.equal(r.capacityRefusal,!!rx);A.equal(r.diagnosticAccepted,fault==='none');A.equal(r.freshDetachedNativeExact,rx===24);A.equal(r.displacedRetained,rx===24);A.equal(r.nativeToyUartBytes,0);A(r.rollbackExact&&r.actualGuestCpu&&r.nativeModeledAppRadioSpi&&!r.activeRadioStateRestored&&!r.stockVerified&&!r.stationVerified&&!r.unlocks);A.equal(r.stamp,'SYNTHETIC TEST ONLY');
});
test('fixed model, firmware, payload, fault, pin checks',async()=>{
 for(const extra of [{model:'Fairy v057'},{model:'Wonder Garden v063'},{model:'idl'},{fault:'other'},{firmware:new Uint8Array(1)},{payload:new Uint8Array(1)},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({binary,model:'on',...extra}),/Fixed generated/);
 const copy=Uint8Array.from(binary);copy[11]^=1;await A.rejects(prove({binary:copy,model:'on'}),/pin mismatch/);
});
