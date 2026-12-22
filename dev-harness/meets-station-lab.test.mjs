import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {planMeetsStationLocalCopy,exerciseMeetsStationDownload} from './meets-station-lab.mjs';
const fairy='a10b5d827123b5959e7af33b177f7324cd00685f6c955c7e6ad95557ca68fa10';
const magic='0be297694ea52d39bd96452ce352c1e78ae7db7e9df2035717211f663c0539d2';
const hash=n=>n.repeat(64);
const data=()=>{
 const record=new Uint8Array(0x62),v=new DataView(record.buffer);
 record.set(new TextEncoder().encode('TAMAGO'));
 v.setUint32(0x48,record.length);v.setUint32(0x4e,0x81023400);v.setUint16(0x5a,83);
 v.setUint16(record.length-2,record.reduce((sum,b)=>sum+b,0)&65535);
 return record;
};
const fixture=(firmwareSha256=fairy,expectedEdition='Fairy v057')=>{
 const record=data(),recordSha256=createHash('sha256').update(record).digest('hex');
 return {firmwareSha256,expectedEdition,record,manifest:{schema:'meets-station-accessory-v1',
  targetEdition:expectedEdition,targetFirmwareSha256:firmwareSha256,recordSha256,kind:'accessory',recordId:83,
  sourceItemLabel:'generated accessory from fixture',nativeName:'Generated accessory',menu:'treasure-box-accessories'}};
};
test('real Studio plan is applied and rolled back only on private copies, for each pinned edition',async()=>{
 for(const [fw,name] of [[fairy,'Fairy v057'],[magic,'Magic v058']]){
  const flash=new Uint8Array(0x800000),state=new Uint8Array(0x80);
  const result=await planMeetsStationLocalCopy({...fixture(fw,name),flash,state});
  assert(result.editChanged&&result.rollbackExact);assert(!result.guestVerified&&!result.stationTransport&&!result.unlocks);
  assert(flash.every(x=>!x)&&state.every(x=>!x));
 }
});
test('Wonder Garden, ambiguous edition, wrong checksum and changed fingerprints refuse',async()=>{
 const banks={flash:new Uint8Array(0x800000),state:new Uint8Array(0x80)};
 for(const bad of [fixture(hash('9'),'Wonder Garden v063'),fixture(fairy,'Magic v058'),fixture(fairy,'Fairy')]){
  await assert.rejects(planMeetsStationLocalCopy({...bad,...banks}),/edition/);
 }
 const bad=fixture();bad.manifest.recordSha256=hash('9');
 await assert.rejects(planMeetsStationLocalCopy({...bad,...banks}),/fingerprint/);
});
test('generated hardware fixture requires captured source, exact route, cold reload, rollback and cancel cleanup',async()=>{
 for(const mode of ['contract','no-capture','Studio','wrong-menu','rollback','cancel']){
  const f=fixture(),receiver={},cold={},restored={},ctl=new AbortController();let cleanup=[];
  const capture={schema:'meets-station-capture-review-v1',captureSha256:hash('3'),targetFirmwareSha256:fairy,
     targetEdition:f.expectedEdition,recordSha256:f.manifest.recordSha256,sourceItemLabel:f.manifest.sourceItemLabel,
     hardwareReference:'generated fixture',observedMedium:'generated fixture'};
  const run=exerciseMeetsStationDownload({...f,receiver,reviewedCapture:mode==='no-capture'?null:capture,signal:ctl.signal,
   identify:()=>({firmwareSha256:fairy,edition:f.expectedEdition,role:'station-receiver'}),
   observe:(_,phase)=>({name:f.manifest.nativeName,menu:mode==='wrong-menu'?'wrong':f.manifest.menu,count:['before','rolled-back'].includes(phase)?0:1}),
   checkpoint:(_,phase)=>({sha256:hash(phase==='baseline'?'1':'2')}),
   transfer:()=>({captureSha256:capture.captureSha256,route:mode==='Studio'?'local-studio':'native-station-receiver'}),
   reopen:()=>cold,rollback:()=>{if(mode==='cancel')ctl.abort();
    return {guest:restored,appliedSha256:hash('1'),retainedDisplacedSha256:hash(mode==='rollback'?'8':'2')};},
   dispose:guests=>{cleanup=guests;}});
  if(mode==='contract'){const r=await run;assert(!r.guestVerified&&!r.unlocks);assert.equal(cleanup.length,3);}
  else{await assert.rejects(run);assert(cleanup.includes(receiver));if(mode==='cancel')assert(cleanup.includes(restored));}
 }
});
