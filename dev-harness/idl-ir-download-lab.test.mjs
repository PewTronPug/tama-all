import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {exerciseIdlIrMeal,reviewIdlIrMeal} from './idl-ir-download-lab.mjs';
const peripheral=new Uint8Array(readFileSync(new URL('./ir-generated-fixture.wasm',import.meta.url)));
const sha=n=>n.repeat(64);
function setup(route='idl'){
 const r=new Uint8Array(96),v=new DataView(r.buffer);
 r.set(new TextEncoder().encode('TAMAGO'));r.set(new TextEncoder().encode('generated'),0x34);
 v.setUint32(0x48,96);if(route==='photo')r.set([2,3,0,1],0x4e);else if(route==='id')r.set([1,1,0,1],0x4e);else r.set([0x81,0,2,1],0x4e);v.setUint16(94,r.reduce((s,b)=>s+b,0));
 const download=Uint8Array.of(255,216,255,192,0,11,8,0,1,0,1,1,1,17,0,255,218,0,8,1,1,0,0,63,0,85,255,217,...r);
 const firmwareSha256=sha('1'),downloadSha256=createHash('sha256').update(download).digest('hex');
 const fixture={schema:'idl-ir-meal-v1',model:'idl',profile:'idl-ccp1',medium:'ir-jpeg',knownSourceModel:'idl',firmwareSha256,downloadSha256,
   revision:'generated',nativeName:'Meal fixture',sourceLabel:'generated local',recordId:'generated'};
 return {fixture,download,archivedPeripheral:peripheral,raw:r};
}
test('actual pinned archived timing, exact iD L meal JPEG, no stock credit',async()=>{
 const f=setup(),r=await reviewIdlIrMeal(f);assert(r.peripheralTiming&&!r.guestVerified&&!r.unlocks);
 await assert.rejects(reviewIdlIrMeal({...f,download:f.raw}),/meal JPEG/);
 await assert.rejects(reviewIdlIrMeal({...f,fixture:{...f.fixture,model:'id'}}),/iD L firmware/);
 for(const other of ['photo','id'])await assert.rejects(reviewIdlIrMeal(setup(other)),/meal JPEG/);
 await assert.rejects(reviewIdlIrMeal({...f,fixture:{...f.fixture,knownSourceModel:'ps'}}),/iD L firmware/);
 await assert.rejects(reviewIdlIrMeal({...f,archivedPeripheral:new Uint8Array(1)}),/SHA-256/);
});
test('strict native receive contract, preserved rollback and cancellations on generated guests',async()=>{
 for(const mode of ['ok','missing','wrong-route','wrong-reload','late-cancel']){
  const f=setup(),receiver={},loaded={},restored={},ctl=new AbortController();let guests=[];
  const capture={...f.fixture,schema:'idl-ir-receiver-review-v1',captureSha256:sha('4')};
  const job=exerciseIdlIrMeal({...f,receiver,signal:ctl.signal,capture:mode==='missing'?null:capture,
   identify:()=>f.fixture,observe:(_,phase)=>({label:f.fixture.nativeName,menu:'meal-list',
    count:phase==='before'||phase==='rolled-back'||mode==='wrong-reload'&&phase==='cold-reload'?0:1}),
   checkpoint:(_,phase)=>({sha256:sha(phase==='baseline'?'2':'3')}),
   receive:()=>({route:mode==='wrong-route'?'local-flash':'native-idl-ir',captureSha256:capture.captureSha256,downloadSha256:f.fixture.downloadSha256}),
   reopen:()=>loaded,rollback:()=>{if(mode==='late-cancel')ctl.abort();return {guest:restored,appliedSha256:sha('2'),retainedDisplacedSha256:sha('3')};},
   dispose:xs=>{guests=xs;}});
  if(mode==='ok'){assert(!(await job).guestVerified);assert.equal(guests.length,3);}
  else{await assert.rejects(job);assert(guests.includes(receiver));if(mode==='late-cancel')assert(guests.includes(restored));}
 }
});
