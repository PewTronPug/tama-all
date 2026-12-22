import test from 'node:test';import A from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {proveGeneratedTamaGoFigureEeprom as prove,generatedTamaGoFigureEepromColdFixture as cold,verifyGeneratedTamaGoFigureEepromCold as verify} from './t7-generated-figure-eeprom.mjs';
const binary=await readFile(new URL('./t7-figure-eeprom-generated.wasm',import.meta.url));
const hashes=['','c5a9bf27d2d622d90b96ad95ef6c86e7a18d4fe361761abb5df1389a9d86b22c','ede3452e0e9bc68ff2f445080d8bd3a2ea58c6f1c29f2dc2d523b68cd70cc11e','607187c83f6cd63f820cdbd40151c816cbdd3f95661f65dae41179b511ce4392'];
const coldHashes=[null,['3da85e1d38473bfee6ab0dc76aa4a930653703af50e7130eb4f7e5b0e4890fb2','bbc5c90716f49f0222a797cbc6429c088409d99d1aa3fb0a2ca2ef3cb68071ba'],['07ca7e566ed6f66b211145a17ad0974c11e964b197ada15ad6ff1f10fea30550','198da293a4c5fe62343e889f844a5512938b9b52f328c8c8164a93808b1ff2e3'],['20eda578dcf8f4c499cce314b3a580aa27f6c96e1c1598f8d7ff472ce12568bc','f88c209d99edc89903a7463b946c1fee8a47ede897cb2e6a8c33ed5eb4c27e53']];
for(const figureType of [1,2,3]){
 for(const fault of ['none','checksum','body','wrong-type','cancel-read','cancel-validated','cancel-halfway','cancel-busy'])test('actual native Tama-Go figure type '+figureType+' EEPROM '+fault,async()=>{
  const q=await prove({binary,figureType,fault});A(q.rollbackExact&&!q.stockVerified&&!q.unlocks);A.equal(q.stamp,'SYNTHETIC TEST ONLY');
  if(fault==='cancel-read'){A(q.refused&&q.nativeSpiEjectRefused&&q.nativeProgrammingNotAdmitted&&q.batteryUnchangedAfterRollback);return;}
  A(q.actualGuestCpu&&q.nativeFigureMediaUnchanged&&q.slotEjectedBeforeEeprom&&q.batteryUnchangedBeforeApproval);
  A.equal(q.nativeFigureReadBytes,fault==='wrong-type'?0:16);A.equal(q.nativeSlotSignal,(fault==='wrong-type'?figureType%3+1:figureType)<<5);
  A.equal(q.nativeValidationMarker,fault==='checksum'?225:fault==='body'?227:fault==='wrong-type'?226:161);
  A.equal(q.nativeSum,fault==='wrong-type'?0:['checksum','body'].includes(fault)?136+figureType:8+figureType);
  A.equal(q.receivedChecksum,fault==='wrong-type'?0:fault==='body'?136+figureType:8+figureType);
  if(fault==='none'){A.equal(q.nativeEepromProgrammedBytes,16);A.equal(q.nativeEepromReadbackBytes,16);A.equal(q.nativeEepromOffset,0x1f8);A.equal(q.nativeEepromReadbackSha256,hashes[figureType]);A.equal(q.nativeAckCount,26);A.equal(q.persistedPageMask,6);A.equal(q.nativeFirstPageMask,2);A.equal(q.nativeFirstDirtyPageMask,2);A.equal(q.nativeSecondDirtyPageMask,4);A.equal(q.nativeTerminalPC,50579);A.equal(q.nativeBaselinePC,49179);A(q.nativeFlushQuietOnly&&q.acceptedDiagnostic&&q.freshNativeExact&&q.displacedRetained&&q.lcdExact);}
  else if(fault==='cancel-halfway'){A.equal(q.nativePartialBatteryBytes,8);A.equal(q.persistedPageMask,2);A.equal(q.nativeAckCount,11);A(q.batteryUnchangedAfterRollback&&!q.acceptedDiagnostic);}
  else if(fault==='cancel-busy'){A.equal(q.nativeEepromState,4);A.equal(q.nativeDirtyPageMask,2);A(q.activeEepromCheckpointRefused&&q.batteryUnchangedAfterRollback&&!q.acceptedDiagnostic);}
  else{A.equal(q.nativeEepromProgrammedBytes,0);A(q.batteryUnchanged&&!q.acceptedDiagnostic);}
 });
 test('type '+figureType+' exact generated cold pair and corrupt/swap rejection',async()=>{
  const {baseline,displaced}=await cold({binary,figureType}),q=await verify({binary,figureType,saved:{baseline,displaced}});
  A(q.coldBaseline&&q.coldDisplaced&&!q.unlocks);A.deepEqual([q.baselineSha256,q.displacedSha256],coldHashes[figureType]);
  const bad=displaced.slice();bad[36+2+0x1f8]^=1;await A.rejects(verify({binary,figureType,saved:{baseline,displaced:bad}}),/exact generated cold checkpoints/i);
  await A.rejects(verify({binary,figureType,saved:{baseline:displaced,displaced:baseline}}),/exact generated cold checkpoints/i);
 });
}
test('foreign stock/firmware/media and mixed native type checkpoint refuse',async()=>{
 for(const bad of [{model:'friends'},{firmware:new Uint8Array(1)},{media:new Uint8Array(1)},{checkpoint:new Uint8Array(1)},{figureType:4},{fault:'other'}])await A.rejects(prove({binary,...bad}),/generated/);
 const altered=Uint8Array.from(binary);altered[20]^=1;await A.rejects(prove({binary:altered}),/binary pin/);
 const q=await cold({binary,figureType:1});await A.rejects(verify({binary,figureType:2,saved:{baseline:q.baseline,displaced:q.displaced}}),/exact generated cold checkpoints/i);
});
