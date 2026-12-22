import test from 'node:test';import A from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {proveGeneratedSmartCardNor as prove,generatedSmartCardNorColdFixture as cold,verifyGeneratedSmartCardNorCold as verify} from './smart-generated-card-nor.mjs';
const binary=await readFile(new URL('./smart-card-native-nor-generated.wasm',import.meta.url)),hash='98830183bcd52792de7892b8fefa32fc2495373f296e1181244dfcc4a374f975';
for(const fault of ['none','checksum','body','cancel-read','forbidden-card-write','cancel-validated','cancel-halfway','cancel-busy','second-read-mismatch'])test('actual native Smart card to independent internal NOR '+fault,async()=>{
 const q=await prove({binary,fault});A(q.rollbackExact&&!q.stockVerified&&!q.unlocks);A.equal(q.stamp,'SYNTHETIC TEST ONLY');
 if(['cancel-read','forbidden-card-write'].includes(fault)){A(q.refused&&q.quarantined&&q.nativeProgrammingNotAdmitted&&q.internalNorUnchangedAfterRollback);if(fault==='forbidden-card-write')A.equal(q.nativeCardWrites,0);return;}
 A(q.actualGuestCpu&&q.cardUnmountedBeforeNor&&q.cardMediaWipedAfterCleanEject&&q.norUnchangedBeforeApproval);
 A.equal(q.nativeBothReadsMatch,fault!=='second-read-mismatch');A.equal(q.nativeCardReads,32);A.equal(q.nativeCardWrites,0);A.equal(q.nativeCardBytesPerRead,16);
 A.equal(q.nativeChecksum,['checksum','body'].includes(fault)?1371:1243);A.equal(q.nativeReceivedChecksum,fault==='body'?1371:1243);A.equal(q.nativeMarker,fault==='checksum'?225:['body','second-read-mismatch'].includes(fault)?227:161);
 if(fault==='none'){A.equal(q.nativeNorProgrammedBytes,16);A.equal(q.nativeNorReadbackBytes,16);A.equal(q.nativeNorScratchOffset,0x6000);A.equal(q.nativeReadbackSha256,hash);A.equal(q.nativeNorRevisionDelta,16);A.equal(q.halfwayCycles,'60005');A.equal(q.terminalCycles,'84008');A(q.acceptedDiagnostic&&q.freshNativeExact&&q.displacedRetained);A(!q.lcdCompared);}
 else if(fault==='cancel-halfway'){A.equal(q.partialChangedBytes,8);A.equal(q.partialCycles,'60005');A(q.internalNorUnchangedAfterRollback&&!q.acceptedDiagnostic);}
 else if(fault==='cancel-busy'){A.equal(q.nativeNorRevisionDelta,8);A.equal(q.partialCycles,'48076');A(q.activeNorCheckpointRefused&&q.norUnchangedAfterRollback&&!q.acceptedDiagnostic);}
 else {A.equal(q.nativeNorProgrammedBytes,0);A(q.norUnchanged&&!q.acceptedDiagnostic&&q.displacedRetained);}
});
test('paired exact generated cold RTC/NOR, corrupt and swapped reject before native restore',async()=>{
 const {baselineRtc,baselineNor,displacedRtc,displacedNor}=await cold({binary}),saved={baselineRtc,baselineNor,displacedRtc,displacedNor};
 const q=await verify({binary,saved});A(q.coldBaseline&&q.coldDisplaced&&!q.unlocks);
 A.equal(q.baselineRtcSha256,'523f6b733277935e6ed8101d6dbd8f5018baeaf1139b58a313320ae52e6a5a01');A.equal(q.baselineNorSha256,'6e111211c896c161881ee0b31749a5ad4032f8aa048477df5f844176e804248c');
 A.equal(q.displacedRtcSha256,'63bc26052bdf8960c6521d4cb34fa8b61180a94102f8b806d0e55fc6ac941b0b');A.equal(q.displacedNorSha256,'be8528ec1be4368fdfa8997659e3281bfec0da73e61b97201ad548dde01c4eae');
 const bad=displacedNor.slice();bad[0x6000]^=1;await A.rejects(verify({binary,saved:{...saved,displacedNor:bad}}),/exact generated cold checkpoints/i);
 await A.rejects(verify({binary,saved:{...saved,baselineRtc:displacedRtc}}),/exact generated cold checkpoints/i);
});
test('fixed generated-only executable, no raw firmware/card/checkpoint/usage/stock',async()=>{
 for(const bad of [{firmware:new Uint8Array(1)},{media:new Uint8Array(1)},{checkpoint:new Uint8Array(1)},{usage:3},{model:'pix'},{fault:'other'}])await A.rejects(prove({binary,...bad}),/generated/);
 const changed=binary.slice();changed[20]^=1;await A.rejects(prove({binary:changed}),/binary pin/);
});
