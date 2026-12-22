import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openPixPartyTamacube,runPixPartyTamacubeGenerated} from './pix-party-tamacube-candidate.mjs';
const read=name=>readFile(new URL(name,import.meta.url));
const generated=await read('./pix-party-tamacube-generated.wasm'),stock=await read('./pix-party-tamacube-stock.wasm');
const firmware=new Uint8Array(8*1024*1024);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const args={binary:stock,firmware,firmwareSha256:sha(firmware),revision:'Generated wrong revision',authorized:true};
test('independent Party Thumb program configures capture, receives exact YUYV and rolls back; null sensor completion is not scan',async()=>{
 const r=await runPixPartyTamacubeGenerated(generated);
 assert.equal(r.stamp,'SYNTHETIC TEST ONLY');
 assert.equal(r.exactYuyvBytes,64);assert.equal(r.nullSensorBytesWritten,0);
 assert.equal(r.nullSensorCaptureCompleted,true);assert.equal(r.originalPixDmaUsed,false);
 assert.equal(r.nullDiagnostics.sensorImageAttached,false);assert.equal(r.sensorDiagnostics.sensorImageAttached,true);
 for(const v of [r.freshNull,r.freshSensor,r.rollback,r.replayed]){
  assert.equal(v.canonicalGuestStateExact,true);assert.equal(v.fullFlashExact,true);assert.equal(v.nativeObservationsExact,true);assert.equal(v.unlocks,false);
 }
 assert.deepEqual(r.capTrace.records.map(x=>x.event),['write','write','write','write','write','capture-complete']);assert.equal(r.capTrace.truncated,false);assert.equal(r.traceNonInterference.canonicalGuestStateExact,true);assert.equal(r.traceNonInterference.fullFlashExact,true);assert.equal(r.traceOverflow.records,2048);assert.ok(r.traceOverflow.dropped>0);assert.equal(r.traceOverflow.truncated,true);assert.equal(r.traceOverflow.readObserved,true);assert.ok(r.capTrace.records.every(x=>Object.keys(x).sort().join(',')==='address,cycle,event'));
 assert.equal(r.stockScanVerified,false);assert.equal(r.opticalScanStateConfirmed,false);assert.equal(r.guestVerified,false);assert.equal(r.unlocks,false);
});
test('stock observer requires authorized exact input; an arbitrary generated 8MiB with matching SHA still fails Party revision',async()=>{
 await assert.rejects(openPixPartyTamacube({...args,authorized:false}),/authorized/);
 await assert.rejects(openPixPartyTamacube({...args,firmware:firmware.subarray(0,7),firmwareSha256:sha(firmware.subarray(0,7))}),/Exact byte length/);
 await assert.rejects(openPixPartyTamacube({...args,firmwareSha256:'a'.repeat(64)}),/SHA mismatch/);
 await assert.rejects(openPixPartyTamacube(args),/upstream-recognized Pix Party/);
});
test('stock and generated ABIs cannot substitute, stock exposes no generated camera or QR injection',async()=>{
 await assert.rejects(runPixPartyTamacubeGenerated(stock),/binary pin mismatch/);
 await assert.rejects(openPixPartyTamacube({...args,binary:generated}),/binary pin mismatch/);
 const m=await WebAssembly.compile(stock);assert.equal(WebAssembly.Module.imports(m).length,0);
 assert.equal(WebAssembly.Module.exports(m).some(v=>/generated|scan|qr|sensor|inject/i.test(v.name)),false);
});
test('admission snapshots runtime bytes before asynchronous firmware digest',async()=>{
 const mutable=Uint8Array.from(stock);mutable[0]=255;
 const pending=openPixPartyTamacube({...args,binary:mutable});
 mutable.set(stock);
 await assert.rejects(pending,/binary pin mismatch/);
});
