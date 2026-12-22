import test from 'node:test';import A from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {proveGeneratedOriginalIdPhotoNor as prove} from './id-stock-native.mjs';
const binary=await readFile(new URL('./id-stock-native.wasm',import.meta.url));
for(const [category,offset,hash] of [['photo-dress',0x3f0000,'b532345d7e7e7f5756b4ecf12c126b9736f7e1000b5bebc482e1d3afbd5a2b5d'],['photo-background',0x3ee000,'357117a0a1149f2e19c59595b1b7d2508bc38b6a965cf6c62c0e0bd7e3830548']]){
 for(const fault of ['none','checksum','wrong-category','foreign-layout','bad-length','body','cancel','truncated','cancel-validated','cancel-program'])test('native original iD photo NOR '+category+' '+fault,async()=>{
  const r=await prove({binary,category,fault});A(r.rollbackExact&&!r.stockVerified&&!r.unlocks);A.equal(r.profile,'original-id-4MiB');
  if(['cancel','truncated'].includes(fault)){A(r.refused&&r.nativeProgramNotAdmitted);return;}
  A(r.actualGuestCpu&&r.flashUnchangedBeforeApproval);A.equal(r.nativeValidationMarker,fault==='checksum'?225:['wrong-category','foreign-layout','bad-length'].includes(fault)?226:fault==='body'?227:161);
  if(fault==='none'){A.equal(r.nativeProgrammedBytes,256);A.equal(r.nativeReadbackBytes,256);A.equal(r.nativeFlashOffset,offset);A.equal(r.nativeRecordSha256,hash);A.equal(r.nativeReadbackSha256,hash);A.equal(r.terminalCycles,'470531');A.equal(r.terminalPC,4180);A.equal(r.busyBlocked,7);A(r.freshNativeExact&&r.displacedRetained&&r.acceptedDiagnostic);}
  else if(fault==='cancel-program'){A.equal(r.partialChangedBytes,25);A.equal(r.partialCycles,'465189');A.equal(r.busyBlocked,9);A(r.flashUnchangedAfterRollback&&!r.acceptedDiagnostic);}
  else{A.equal(r.nativeProgrammedBytes,0);A(r.flashUnchanged&&!r.acceptedDiagnostic);}
 });
}
test('no Movie, wrong model, firmware, checkpoint or arbitrary record',async()=>{
 for(const bad of [{model:'idl'},{category:'movie-play'},{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)},{payload:new Uint8Array(1)}])await A.rejects(prove({binary,...bad}),/generated/);
});

import {generatedOriginalIdPhotoNorColdFixture as makeCold,verifyGeneratedOriginalIdPhotoNorCold as verifyCold} from './id-stock-native.mjs';
test('fixed original iD cold payloads restore exact native flash/CPU/LCD, reject category and corruption',async()=>{
 const category='photo-dress',saved=await makeCold({binary,category});
 const {baseline,displaced}=saved;
 const r=await verifyCold({binary,category,saved:{baseline,displaced}});
 A(r.coldBaseline&&r.coldDisplaced&&!r.stockVerified&&!r.unlocks);
 await A.rejects(verifyCold({binary,category:'photo-background',saved:{baseline,displaced}}),/mismatch/);
 const copy=structuredClone(displaced);copy.native[copy.native.length-1]^=1;
 await A.rejects(verifyCold({binary,category,saved:{baseline,displaced:copy}}),/mismatch/);
 await A.rejects(verifyCold({binary,category,saved:{baseline,displaced,extra:1}}),/fixture only/);
});
test('generated iD cold restore owns immutable bytes before asynchronous replay',async()=>{
 const category='photo-background', {baseline,displaced}=await makeCold({binary,category});
 const pending=verifyCold({binary,category,saved:{baseline,displaced}});
 displaced.native.fill(42);baseline.flash.fill(42);
 const r=await pending;A(r.coldBaseline&&r.coldDisplaced&&!r.unlocks);
 let called=false;
 const accessor={baseline, get displaced(){called=true;return displaced;}};
 await A.rejects(verifyCold({binary,category,saved:accessor}),/Invalid generated/);
 A.equal(called,false);
});
