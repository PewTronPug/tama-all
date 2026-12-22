// SYNTHETIC TEST ONLY. Actual archived test producer and untouched production
// WASM restore; generated reset vector/blank memory, never guest instructions.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {exportCompanionGameCheckpoint} from '../companion/game-checkpoint-export.mjs';
import {isNormalColorCheckpoint} from '../color-normal-runtime.mjs';
const probe=await WebAssembly.compile(await readFile(process.argv[2]));
const shipped=await readFile(new URL('../normal-color/color-core.wasm',import.meta.url));
const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const hex=b=>Buffer.from(b).toString('hex');
assert.equal(hex(await sha(shipped)),'bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8');
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>{
 assert.equal(String(url),new URL('../normal-color/color-core.wasm',import.meta.url).href);
 return new Response(shipped);
};
try{
 for(const [model,edition,mirrored] of [['id',11,false],['idl',12,false],['ps',13,false],['pluscolor',15,false],['pluscolor',15,true]]){
  const bank=new Uint8Array(edition===15?0x400000:0x800000);
  new DataView(bank.buffer).setUint32(edition===15?0:0x400000,edition===15?0xc00200:0x02000200,true);
  let raw=bank;if(mirrored){raw=new Uint8Array(0x800000);raw.set(bank);raw.set(bank,bank.length);}
  const digest=await sha(raw),rom={id:model+':generated',model,hash:hex(digest),name:model,rom:raw.buffer};
  const a=(await WebAssembly.instantiate(probe,{})).exports;a._initialize();
  const m=new Uint8Array(a.memory.buffer);m.set(bank,a.color_rom());m.set(digest,a.color_digest());
  assert.equal(a.color_open(edition,bank.length),1);
  a.fixture_rtc();const n=a.color_save();assert.equal(n,98128);
  const bytes=new Uint8Array(a.memory.buffer).slice(a.color_blob(),a.color_blob()+n);
  const good={id:rom.id,model,romHash:rom.hash,state:bytes.buffer};let row=good,delivered=[];
  const opts={rom,which:model,isCurrent:()=>true,load:async()=>row,isFull:isNormalColorCheckpoint,deliver:(b,name)=>delivered.push([b,name])};
  await exportCompanionGameCheckpoint(opts);assert.equal(delivered.length,1);assert.deepEqual(new Uint8Array(delivered[0][0]),bytes);
  // Tamper after valid native capture: bad native CRC/identity must refuse.
  const bad=bytes.slice();bad[bad.length-1]^=1;row={...good,state:bad.buffer};
  await assert.rejects(exportCompanionGameCheckpoint(opts),/Native Color checkpoint validation failed/);
  // Original mirror hash differs from normalized bank SHA; refusal required
  // for a fake label/digest. Native restore validates the selected input digest.
  if(mirrored){
   const wrong={...rom,rom:bank.buffer};row=good;
   await assert.rejects(exportCompanionGameCheckpoint({...opts,rom:wrong}),/Native Color checkpoint validation failed/);
  }
  row=good;let checks=0;
  await assert.rejects(exportCompanionGameCheckpoint({...opts,isCurrent:()=>++checks<3}),/slot changed/);
  assert.equal(delivered.length,1);
  console.log(model+(mirrored?' exact mirror':''), 'native restore/export exact, bad CRC rejected, stale slot rejected');
 }
 console.log('SYNTHETIC TEST ONLY: 5 model/profile cases passed with untouched shipped Color WASM. No stock firmware, no guest ticks or save writes.');
}finally{globalThis.fetch=originalFetch;}
