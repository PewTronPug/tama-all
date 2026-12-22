import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {exportCompanionGameCheckpoint} from '../companion/game-checkpoint-export.mjs';
const h=x=>createHash('sha256').update(x).digest();
const hex=x=>h(x).toString('hex');
const make=async p=>{const source=readFileSync(p); const {exports:x}=(await WebAssembly.instantiate(source,{})).instance;x._initialize();return {x,hash:hex(source)};};
const mem=x=>new Uint8Array(x.memory.buffer);
const root=resolve(process.argv[2]);
const rom=new Uint8Array(0x800000);new DataView(rom.buffer).setUint32(0x400000,0x02000200,true);
const cases=[
 ['fouru', './fouru-clock-local.wasm', '4UQ1', 8, x=>[x.fouru_rom_input(),x.fouru_sha_input(),x.fouru_open,x.fouru_snap_io,x.fouru_save,x.fouru_restore,x.fouru_clock,x.fouru_cycles]],
 ['plus', './normal-color/fouruplus-core.wasm', 'CCP1', 16, x=>[x.color_rom(),x.color_digest(),()=>x.color_open(14,rom.length),x.color_blob,x.color_save,x.color_restore,x.color_clock,x.color_cycles]],
];
const pinned = new Map(cases.map(([,path],i)=>[pathToFileURL(resolve(path)).href, [
 '52317981c42ba777536e6d0cbc8bcd2bfb3119fadb7b3a875c0777ac7891a813',
 'f9e77e74c63feec40f363ee639d614aaaf60d994c9b8c6b15278c5f442ffd5d8',
][i]]));
globalThis.fetch=async url=>{
 const expected=pinned.get(String(url));
 if(!expected)throw Error('Unexpected test URL: '+url);
 const bytes=readFileSync(new URL(url));
 assert.equal(hex(bytes),expected,'untouched shipped WASM');
 return new Response(bytes,{headers:{'Content-Type':'application/wasm'}});
};
const fixtures=[];
for(const [name,shipped,magic,offset,get] of cases){
 const {x:a}=await make(resolve(root,name+'.wasm')),{x:b,hash}=await make(shipped);
 const init=x=>{const [rp,hp,open]=get(x);mem(x).set(rom,rp);mem(x).set(h(rom),hp);assert.equal(open(),1);};
 init(a);init(b);a.fixture_prepare();
 const [,,,pa,saveA]=get(a),[,,,pb,saveB,restoreB,clockB,cyclesB]=get(b);
 const n=saveA();assert(n>0);
 const bytes=mem(a).slice(pa(),pa()+n);
 assert.equal(Buffer.from(bytes.slice(0,4)).toString(),magic);
 mem(b).set(bytes,pb());assert.equal(restoreB(n),1,name+' restore');
 assert.equal(clockB(),1700000000);
 assert.equal(cyclesB(),0n);
 assert.equal(saveB(),n);
 assert.deepEqual(mem(b).slice(pb(),pb()+n),bytes);
 const body=new DataView(bytes.buffer).getUint32(offset,true);
 assert.equal(n,name==='fouru'?98152:98128);
 assert.equal(body,name==='fouru'?98032:98064);
 fixtures.push({which:name==='fouru'?'fouru':'fouruplus', bytes, magic, body, n});
 assert.equal(hash,pinned.get(pathToFileURL(resolve(shipped)).href));
}
for(const [index,{which,bytes,magic,body,n}] of fixtures.entries()){
 const selected={id:'generated-'+which,model:which,hash:hex(rom),rom,name:which};
 let deliveries=0;
 const same=(state=bytes,overrides={})=>exportCompanionGameCheckpoint({
  rom:selected,which,isCurrent:()=>true,
  load:async id=>({id,model:which,romHash:selected.hash,state}),
  isFull: value=>value instanceof Uint8Array,
  deliver:(result,name)=>{deliveries++;assert.equal(name,which+'.ppsave');assert.deepEqual(new Uint8Array(result),bytes);},
  ...overrides,
 });
 await same();
 assert.equal(deliveries,1);
 await assert.rejects(same(fixtures[1-index].bytes),/does not match/);
 const wrongDigest=bytes.slice();
 wrongDigest[which==='fouru'?32+body+16:28]^=1;
 await assert.rejects(same(wrongDigest),/does not match/);
 const crc=bytes.slice();crc[crc.length-1]^=1;
 await assert.rejects(same(crc),/Native .* checkpoint validation failed/);
 await assert.rejects(same(bytes,{load:async()=>({id:'different-slot',model:which,romHash:selected.hash,state:bytes})}),/No full checkpoint/);
 let checks=0;
 await assert.rejects(same(bytes,{isCurrent:()=>++checks<3}),/game slot changed/);
 assert.equal(checks,3,'post-native-validation stale slot must refuse delivery');
 assert.equal(deliveries,1,'negative cases must not deliver');
 console.log('SYNTHETIC TEST ONLY',which,magic,n,body,'exact export; cross-format, wrong embedded hash, CRC and two stale-slot paths rejected; zero guest cycles');

}
