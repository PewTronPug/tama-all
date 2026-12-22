import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COLOR_DOWNLOAD_MAX_BYTES,parseColorDownloadContainer as parse} from './color-download-container.mjs';
function make(n=0x68,declared=n,forceSum){
 const b=new Uint8Array(n);
 b.set(new TextEncoder().encode('TAMAGO'));
 const d=new DataView(b.buffer);
 [...'Test 日本'].forEach((x,i)=>d.setUint16(6+2*i,x.charCodeAt(0)));
 b.set(new TextEncoder().encode('generated'),0x34);
 d.setUint32(0x48,declared);b.set([0x81,0x27,0x41],0x4e);
 if(forceSum!==undefined){
  let add=(forceSum-b.reduce((s,x)=>s+x,0))&0xffff;
  // Caller uses a larger buffer for this generated ambiguity fixture.
  for(let p=0x52;p<n-2&&add;p++){const x=Math.min(255,add);b[p]=x;add-=x;}
  assert.equal(add,0);
 }
 d.setUint16(n-2,b.reduce((s,x)=>s+x,0)&0xffff);
 return b;
}
const concat=(...xs)=>Uint8Array.from(xs.flatMap(x=>[...x]));
// Generated one-component marker geometry; no stock artwork/coefficients.
function jpg(record,scan=[0x55,0xff,0x00,0xaa],end=[0xff,0xd9]){
 const app=[0xff,0xe1,0,10,0xff,0xd9,84,65,77,65,71,79]; // Fake EOI+magic inside APP.
 const sof=[0xff,0xc0,0,11,8,0,1,0,1,1,1,0x11,0];
 const sos=[0xff,0xda,0,8,1,1,0,0,63,0];
 return concat([0xff,0xd8],app,sof,sos,scan,end,record);
}
test('reads only genuine record metadata with explicit model-specific category offsets',()=>{
 for(const model of ['id','idl','ps','fouru','fouruplus']){
  const r=parse(make(),{model});
  assert.equal(r.category,model==='id'?0x27:0x41);assert.equal(r.categoryOffset,model==='id'?0x4f:0x50);
  assert.equal(r.name,'Test 日本');assert.equal(r.id,'generated');
  assert.equal(r.container,'raw');assert.equal(r.scope,'record checksum only');
  assert.equal(r.type,0x81);assert.equal(r.checksumValid,true);assert.equal(r.installed,false);
  assert.equal(r.compatibilityVerified,false);assert.equal(r.unlocks,false);
  assert(Object.isFrozen(r));assert(!Object.values(r).some(ArrayBuffer.isView));
 }
 for(const model of ['iD','4u-plain','pluscolor','on','__proto__',{},null])assert.throws(()=>parse(make(),{model}),/explicitly/);
 assert.throws(()=>parse(make()),/explicitly/);
});
test('JPEG EOI is scan-aware and APP contents cannot spoof a record offset',()=>{
 const r=parse(jpg(concat([0,255],make())),{model:'ps'});
 assert.equal(r.container,'jpeg');assert.equal(r.id,'generated');
 for(const b of [jpg(make(),[0x77,0xff,0xff,0x00]),jpg(make(),[]),jpg(make(),[1],[]),concat([0xff,0xd8,0xff,0xe1,0xff,0xff],make()),concat([0xff,0xd8,0xff,0xd9],make()),jpg(concat(new Uint8Array(17),make())),jpg(concat([12],make()))])
  assert.throws(()=>parse(b,{model:'ps'}),/JPEG|record immediately/);
});
test('rejects hostile lengths and checksum; bounded fallback refuses ambiguity',()=>{
 const opt={model:'fouruplus'};
 assert.throws(()=>parse(new Uint8Array(COLOR_DOWNLOAD_MAX_BYTES+1),opt),/limit/);
 assert.throws(()=>parse(make(0x68,0x59),opt),/length/);
 assert.throws(()=>parse(make(0x68,0x69),opt),/length/);
 assert.throws(()=>parse(make().slice(0,-1),opt),/length/);
 const corrupt=make();corrupt[0x52]^=1;
 assert.throws(()=>parse(corrupt,opt),/checksum/);
 assert.throws(()=>parse(concat(make(),[0x51]),opt),/padding/);
 const trailer=parse(concat(make(),[0,255]),opt);
 assert.equal(trailer.trailingBytes,2);assert.equal(trailer.usedFallback,false);
 const fallback=parse(concat(make(0x68,0x64),[0,255]),opt);
 assert.equal(fallback.recordLength,0x68);assert.equal(fallback.usedFallback,true);
 assert.throws(()=>parse(make(0xa0,0x60),opt),/length/);
 const zeroSum=make(0x200,0x200,0);
 assert.throws(()=>parse(concat(zeroSum,[0,0]),opt),/Ambiguous/);
});
