import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedOriginalIdPhotoRecord as prove} from './id-stock-native.mjs';
const binary=await readFile(new URL('./id-stock-native.wasm',import.meta.url));
for(const [category,flag,sum] of [['photo-dress',1,19867],['photo-background',2,20742]]){
 test('actual original iD native CPU 256-byte generated raw photo record '+category,async()=>{
  const r=await prove({binary,category});A.equal(r.payloadBytes,256);A.equal(r.actualNativeCpuChecksum,sum);A.equal(r.receivedChecksum,sum);A.equal(r.nativeResult,161);A.equal(r.expectedFlag,flag);A.equal(r.receivedFlag,flag);
  A.equal(r.nativePc,12584326);A.equal(r.cycles,'462848');A.equal(r.steps,902);A.deepEqual(r.stats,{offered:256,consumed:256,drained:2,waiting:0});
  A(r.generatedRecordOnly&&r.acceptedDiagnostic&&r.nativeReceivedExact&&r.flashUnchanged&&r.freshNativeExact&&r.rollbackExact&&r.displacedRetained);
  A(!r.stockVerified&&!r.unlocks);
 });
 for(const [fault,marker] of [['wrong-category',226],['foreign-layout',226],['bad-length',226],['checksum',225]])test('actual original iD native CPU rejects '+category+' '+fault,async()=>{
  const r=await prove({binary,category,fault});A.equal(r.nativeResult,marker);A.equal(r.stats.consumed,256);
  A.equal(r.actualNativeCpuChecksum===r.receivedChecksum,fault!=='checksum');A(!r.acceptedDiagnostic&&r.nativeReceivedExact&&r.rollbackExact&&!r.unlocks);
 });
 for(const fault of ['cancel','truncated'])test('actual original iD native CPU incomplete '+category+' '+fault+' rejects and rolls back',async()=>{
  const r=await prove({binary,category,fault});A.equal(r.payloadBytesOffered,fault==='cancel'?129:128);
  if(fault==='cancel')A(r.quarantined&&r.cycles==='231424');else A(r.electricalQuiet);
  A(r.refused&&r.rollbackExact&&!r.stockVerified&&!r.unlocks);
 });
}
test('reject caller firmware/download, iD L model, unestablished Movie and other native executable',async()=>{
 for(const extra of [{firmware:new Uint8Array(1)},{download:new Uint8Array(1)},{model:'idl'}])await A.rejects(prove({binary,...extra}),/fixed generated/);
 await A.rejects(prove({binary,category:'movie-play'}),/unsupported movie/);
 const other=await readFile(new URL('./color-ir-native-disposable.wasm',import.meta.url));await A.rejects(prove({binary:other}),/Unknown original iD native executable/);
});
