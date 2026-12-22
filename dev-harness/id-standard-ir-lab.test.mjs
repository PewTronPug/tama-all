import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reviewIdStandardIr,exerciseIdStandardIr} from './id-standard-ir-lab.mjs';
const colorWasm=new Uint8Array(readFileSync(new URL('../normal-color/color-core.wasm',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const sha=n=>n.repeat(64);
function setup(route='meal'){
 const firmware=new Uint8Array(0x800000);
 new DataView(firmware.buffer).setUint32(0x400000,0x02000400,true);
 const r=new Uint8Array(96),v=new DataView(r.buffer);
 r.set(new TextEncoder().encode('TAMAGO'));v.setUint32(0x48,96);
 if(route==='photo')r.set([2,3,0,1],0x4e);else if(route==='idl')r.set([0x81,0,2,1],0x4e);else r.set([1,1,0,1],0x4e);
 v.setUint16(94,r.reduce((s,b)=>s+b,0));
 const download=Uint8Array.of(255,216,255,192,0,11,8,0,1,0,1,1,1,17,0,255,218,0,8,1,1,0,0,63,0,85,255,217,...r);
 const fixture={schema:'id-standard-ir-meal-v1',model:'id',variant:'standard-id',profile:'id-ccp1',revision:'generated',
  nativeName:'Generated meal',sourceLabel:'generated only',firmwareSha256:hash(firmware),downloadSha256:hash(download)};
 return {fixture,firmware,download,colorWasm};
}
test('opens exact shipped iD core with separate generated geometry, rejects cross-model and other content',async()=>{
 const f=setup();assert((await reviewIdStandardIr(f)).nativeGeometry);
 await assert.rejects(reviewIdStandardIr({...f,firmware:f.firmware.subarray(0,0x400000)}),/8 MiB/);
 await assert.rejects(reviewIdStandardIr(setup('photo')),/meal route/);
 await assert.rejects(reviewIdStandardIr(setup('idl')),/meal route/);
 await assert.rejects(reviewIdStandardIr({...f,fixture:{...f.fixture,model:'idl'}}),/standard iD firmware/);
 const wrong=f.firmware.slice();new DataView(wrong.buffer).setUint32(0x400000,0x00c00400,true);
 await assert.rejects(reviewIdStandardIr({...f,firmware:wrong,fixture:{...f.fixture,firmwareSha256:hash(wrong)}}),/could not boot/);
});
test('stockless exact iD IR acceptance requires matching source, native route, native reload and rollback, no promotion',async()=>{
 for(const mode of ['ok','wrong-route','wrong-identity','reload','cancel']){
  const f=setup(),receiver={},cold={},restored={},ctl=new AbortController();let disposed=[];
  const capture={...f.fixture,schema:'id-standard-ir-capture-v1',medium:'ir-jpeg',captureSha256:sha('1')};
  const r=exerciseIdStandardIr({...f,receiver,capture,signal:ctl.signal,
   identify:()=>mode==='wrong-identity'?{...f.fixture,model:'idl'}:f.fixture,
   observe:(_,phase)=>({menu:'restaurant-meals',label:f.fixture.nativeName,
    count:phase==='before'||phase==='rolled-back'||mode==='reload'&&phase==='cold-reload'?0:1}),
   checkpoint:(_,stage)=>({sha256:sha(stage==='baseline'?'2':'3')}),
   receive:()=>({route:mode==='wrong-route'?'local-flash':'native-id-ir',captureSha256:capture.captureSha256,downloadSha256:f.fixture.downloadSha256}),
   reopen:()=>cold,rollback:()=>{if(mode==='cancel')ctl.abort();
    return {guest:restored,appliedSha256:sha('2'),retainedDisplacedSha256:sha('3')};},
   dispose:guests=>{disposed=guests;}});
  if(mode==='ok'){const result=await r;assert(!result.guestVerified&&!result.unlocks);assert.equal(disposed.length,3);}
  else{await assert.rejects(r);assert(disposed.includes(receiver));if(mode==='cancel')assert(disposed.includes(restored));}
 }
});
