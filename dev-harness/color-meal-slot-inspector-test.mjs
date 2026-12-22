import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {inspectColorMealSlot} from './color-meal-slot-inspector.mjs';
const root=resolve(import.meta.dirname,'..');
const sha=x=>createHash('sha256').update(x).digest('hex');
const expectedUrl=new URL('../normal-color/color-core.wasm',import.meta.url).href;
globalThis.fetch=async url=>{
 assert.equal(String(url),expectedUrl);
 const bytes=readFileSync(resolve(root,'normal-color/color-core.wasm'));
 assert.equal(sha(bytes),'bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8');
 return new Response(bytes);
};
function fixture(model,dir){
 const rom=Buffer.alloc(0x800000,0xff);
 rom.writeUInt32LE(model==='ps'?0x02000200:0x02000400,0x400000);
 return {model,rom,firmwareHash:sha(rom),checkpoint:readFileSync(resolve(dir,'baseline.generated')),
  changed:readFileSync(resolve(dir,'changed.generated')),record:readFileSync(resolve(dir,'record')),slot:0,disposableAuthorized:true};
}
function rewriteCrc(b){
 let c=0xffffffff;
 for(let i=0;i<b.length-4;i++){c^=b[i];for(let k=0;k<8;k++)c=(c>>>1)^((-(c&1))&0xedb88320);}
 b.writeUInt32LE((~c)>>>0,b.length-4);
}
function changeHeader(r,index,value){
 const b=Buffer.from(r);b[index]=value;let sum=0;
 for(let i=0;i<b.length-2;i++)sum+=b[i];
 b.writeUInt16BE(sum&0xffff,b.length-2);return b;
}
const ps=fixture('ps',process.argv[2]),idl=fixture('idl',process.argv[3]);
for(const [f,foreign] of [[ps,idl],[idl,ps]]){
 const call=o=>inspectColorMealSlot({...f,...o});
 const before=[sha(f.rom),sha(f.checkpoint),sha(f.changed),sha(f.record)];
 const erased=await call();
 assert.deepEqual(erased,{stamp:'SYNTHETIC TEST ONLY',scope:'read-only meal-slot preflight',model:f.model,slot:0,slotBytes:2048,
  status:'erased',source:'original-firmware',container:'raw',recordBytes:96,nativeRestoreAccepted:true,compatibilityVerified:false,stockVerified:false,acceptedByGuest:false,installed:false,unlocks:false});
 const wrapped=Buffer.concat([Buffer.from('ffd8ffe1000affd954414d41474fffc0000b080001000101011100ffda0008010100003f0055ff00aaffd9','hex'),f.record]);
 const jpeg=await call({record:wrapped});assert.equal(jpeg.container,'jpeg');assert.equal(jpeg.status,'erased');assert.equal(jpeg.recordBytes,96);
 const occupied=await call({checkpoint:f.changed});
 assert.equal(occupied.status,'record-marker-present');assert.equal(occupied.source,'committed-checkpoint-sector');
 const neighbor=await call({checkpoint:f.changed,slot:1});
 assert.equal(neighbor.status,'erased');assert.equal(neighbor.source,'committed-checkpoint-sector');
 const dirty=Buffer.from(f.changed);dirty[60+98064+4]=0x31;rewriteCrc(dirty);
 assert.equal((await call({checkpoint:dirty})).status,'non-erased');
 const hash=Buffer.from(f.rom);hash[0]^=1;
 await assert.rejects(call({rom:hash}),/Actual firmware hash/);
 const corrupt=Buffer.from(f.changed);corrupt[corrupt.length-1]^=1;
 await assert.rejects(call({checkpoint:corrupt}),/CRC mismatch/);
 const live=Buffer.from(f.changed);live.writeUInt32LE(1,24);rewriteCrc(live);
 await assert.rejects(call({checkpoint:live}),/Live overlays/);
 const badSector=Buffer.from(f.changed);badSector.writeUInt32LE(0x590001,60+98064);rewriteCrc(badSector);
 await assert.rejects(call({checkpoint:badSector}),/native restore rejected/);
 await assert.rejects(call({checkpoint:foreign.checkpoint}),/format or model/);
 const legacy=Buffer.from(f.changed);legacy.write('4UQ1');
 await assert.rejects(call({checkpoint:legacy}),/format or model/);
 await assert.rejects(call({firmwareHash:foreign.firmwareHash}),/Checkpoint firmware identity/);
 await assert.rejects(call({record:changeHeader(f.record,0x50,0x0d)}),/meal record/);
 if(f.model==='idl')await assert.rejects(call({record:changeHeader(f.record,0x51,0)}),/meal record/);
 await assert.rejects(call({disposableAuthorized:false}),/Authorized/);
 await assert.rejects(call({slot:20}),/Select one/);
 await assert.rejects(call({model:'fouruplus'}),/Choose P’s/);
 assert.deepEqual([sha(f.rom),sha(f.checkpoint),sha(f.changed),sha(f.record)],before,'input bytes unchanged');
 console.log('SYNTHETIC TEST ONLY: '+f.model+' read-only erased/occupied/dirty native banks, neighbor, invalid inputs/exact identities. No installed/stock claim.');
}
