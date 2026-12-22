import test from 'node:test';import A from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {proveGeneratedPlusColorGpioNor as prove,generatedPlusColorGpioNorColdFixture as cold,verifyGeneratedPlusColorGpioNorCold as verify} from './plus-color-generated-gpio-nor.mjs';
const binary=await readFile(new URL('./plus-color-gpio-native-disposable.wasm',import.meta.url));
const hash='a9c109688028a36eaa33a21e7aa1537bcc5f221264b3d8f3de69640c12e26b56';
for(const fault of ['none','corrupt','body','cancel','truncated','unsampled','cancel-validated','cancel-program'])test('actual Plus Color native GPIO to NOR '+fault,async()=>{
 const r=await prove({binary,fault});A(r.rollbackExact&&!r.stockVerified&&!r.unlocks);A.equal(r.stamp,'SYNTHETIC TEST ONLY');
 if(['cancel','truncated','unsampled'].includes(fault)){A(r.refused&&r.nativeProgramNotAdmitted);if(fault==='truncated'){A.equal(r.nativeBytesReceived,14);A(r.norUnchanged);}else A(r.quarantined);return;}
 A(r.actualGuestCpu&&r.norUnchangedBeforeApproval);A.equal(r.nativeBytesReceived,16);A.equal(r.groups.length,8);A(r.groups.every(x=>x.edges===32));
 A.equal(r.nativeValidationMarker,fault==='corrupt'?225:fault==='body'?227:161);A.equal(r.actualNativeChecksum,['corrupt','body'].includes(fault)?1095:1223);A.equal(r.receivedChecksum,fault==='body'?1095:1223);
 if(fault==='none'){A.equal(r.nativeReadbackSha256,hash);A.equal(r.nativeProgrammedBytes,16);A.equal(r.nativeReadbackBytes,16);A.equal(r.nativeOverlayOffset,0x3d0000);A.equal(r.nativeOverlayKind,'live-overlay-not-committed');A.equal(r.terminalCycles,'376423');A.equal(r.terminalPC,4204);A.equal(r.halfwayCycles,'376222');A.equal(r.busyBlocked,12);A(r.freshNativeExact&&r.displacedRetained&&r.acceptedDiagnostic);}
 else if(fault==='cancel-program'){A.equal(r.partialChangedBytes,8);A.equal(r.partialCycles,'376222');A.equal(r.busyBlocked,6);A(r.norUnchangedAfterRollback&&!r.acceptedDiagnostic);}
 else{A.equal(r.nativeProgrammedBytes,0);A(r.norUnchanged&&!r.acceptedDiagnostic);}
});
test('fixed generated exact cold baseline/displaced, swapped and altered rejected',async()=>{
 const {baseline,displaced}=await cold({binary}),r=await verify({binary,saved:{baseline,displaced}});A(r.coldBaseline&&r.coldDisplaced&&!r.unlocks);
 A.equal(r.baselineSha256,'47b16deee2ce720e30143790aaa1e112da9cfe7b514d2472ebb07394d0372561');
 A.equal(r.displacedSha256,'90fe1a8541fa1924c14ab2287454d667feb1e7da154962185792235a541e167e');
 const changed=displaced.slice();changed[100]^=1;await A.rejects(verify({binary,saved:{baseline,displaced:changed}}),/Exact generated cold checkpoints/);
 await A.rejects(verify({binary,saved:{baseline:displaced,displaced:baseline}}),/Exact generated cold checkpoints/);
});
test('reject foreign model, raw firmware/checkpoint/payload, unknown executable',async()=>{
 for(const bad of [{model:'ps'},{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)},{payload:new Uint8Array(1)},{fault:'other'}])await A.rejects(prove({binary,...bad}),/generated/);
 const changed=binary.slice();changed[20]^=1;await A.rejects(prove({binary:changed}),/Wrong isolated Plus Color/);
});
