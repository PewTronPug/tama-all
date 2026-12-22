import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {validateStarBabyPacket,storeStarBabySlot,STAR_FLASH_BYTES} from '../star-baby-bridge.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
// Allowlist labels are metadata for generated transaction tests only. These
// zero-filled buffers are not firmware or a native/guest verification result.
const fairy='a10b5d827123b5959e7af33b177f7324cd00685f6c955c7e6ad95557ca68fa10';
const magic='0be297694ea52d39bd96452ce352c1e78ae7db7e9df2035717211f663c0539d2';
const foreign='9'.repeat(64),lcdHash='7'.repeat(64);
const artificial=()=>new ArrayBuffer(STAR_FLASH_BYTES+64);
const packet=romHash=>({romHash,lcdHash,gen:2,state:artificial()});
const romFor=hash=>({id:'on:'+hash,model:'on',hash,rom:new ArrayBuffer(STAR_FLASH_BYTES),name:'Generated.bin',labels:{reviewed:true}});
async function dbWith(rom){
 const db=await new Promise((resolve,reject)=>{
  const req=new IDBFactory().open('isolated-generated-star',1);
  req.onupgradeneeded=()=>['roms','saves'].forEach(s=>req.result.createObjectStore(s,{keyPath:'id'}));
  req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
 });
 async function alter(fn){
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(['roms','saves'],'readwrite');fn(tx);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
 }
 if(rom)await alter(tx=>tx.objectStore('roms').add(rom));
 const rows=store=>new Promise((resolve,reject)=>{
  const req=db.transaction(store).objectStore(store).getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return {db,alter,rows};
}
test('validated packet owns metadata and its staged bytes before ROM lookup',async()=>{
 const p=packet(fairy);new Uint8Array(p.state)[0]=11;
 const approved=validateStarBabyPacket(p);
 p.romHash=foreign;p.lcdHash=foreign;p.gen=294;new Uint8Array(p.state)[0]=99;
 assert.equal(approved.romHash,fairy);assert.equal(approved.lcdHash,lcdHash);assert.equal(approved.gen,2);
 assert.equal(new Uint8Array(approved.state)[0],11);
});
test('unknown revisions fail the packet and newly allocated slot boundary',async()=>{
 assert.throws(()=>validateStarBabyPacket(packet(foreign)),/revision|Fairy|Magic/);
 for(const allowed of [fairy,magic])assert.equal(validateStarBabyPacket(packet(allowed)).romHash,allowed);
 const rom=romFor(foreign),{db,rows}=await dbWith(rom);
 try{
  await assert.rejects(storeStarBabySlot(db,{rom,state:artificial(),isCurrent:()=>true}),/revision|Fairy|Magic|Invalid/);
  assert.equal((await rows('roms')).length,1);assert.deepEqual(await rows('saves'),[]);
 }finally{db.close();}
});
test('slot write checks exact frozen source and closes atomically before database commit',async()=>{
 const rom=romFor(fairy),{db,rows}=await dbWith(rom);let live=true;
 try{
  const pending=storeStarBabySlot(db,{rom,state:artificial(),isCurrent:()=>live,nonce:'closed'});
  live=false;
  await assert.rejects(pending,/closed/);
  assert.equal((await rows('roms')).length,1);assert.deepEqual(await rows('saves'),[]);
  let probes=0;
  await assert.rejects(storeStarBabySlot(db,{rom,state:artificial(),isCurrent:()=>++probes<4,nonce:'mid-commit'}),/closed/);
  assert.equal((await rows('roms')).length,1);assert.deepEqual(await rows('saves'),[]);
 }finally{db.close();}
});
test('slot defers to in-transaction registered source and owns generated input without rewriting parent',async()=>{
 const rom=romFor(magic),{db,alter,rows}=await dbWith(rom);
 try{
  const state=artificial();new Uint8Array(state)[0]=17;
  const pending=storeStarBabySlot(db,{rom,state,isCurrent:()=>true,nonce:'created'});
  rom.hash=foreign;rom.name='unreviewed';rom.labels.reviewed=false;
  new Uint8Array(state)[0]=99;
  const created=await pending;
  assert.equal(created.hash,magic);assert.equal(created.name,'Generated · Star baby');assert.equal(created.labels.reviewed,true);
  assert.equal(new Uint8Array((await rows('saves'))[0].state)[0],17);
  const stored=(await rows('roms')).find(x=>x.id==='on:'+magic);
  await assert.rejects(storeStarBabySlot(db,{rom:stored,state,isCurrent:()=>true,nonce:'created'}),/constraint|slot/i);
  await alter(tx=>tx.objectStore('roms').delete(stored.id));
  await assert.rejects(storeStarBabySlot(db,{rom:stored,state,isCurrent:()=>true,nonce:'deleted'}),/source|firmware/i);
  assert.equal((await rows('saves')).length,1);assert.equal((await rows('roms')).length,1);
 }finally{db.close();}
});

test('transferred inputs detach without duplicate ownership, and equal labels cannot authorize replaced source bytes',async()=>{
 const p=packet(fairy);new Uint8Array(p.state)[0]=31;
 const prepared=validateStarBabyPacket(p,{takeOwnership:true});
 assert.equal(p.state.byteLength,0);assert.equal(new Uint8Array(prepared.state)[0],31);
 const approved=romFor(fairy),{db,alter,rows}=await dbWith(approved);
 try{
  const counterfeit=romFor(fairy);new Uint8Array(counterfeit.rom)[0]=255;
  await alter(tx=>tx.objectStore('roms').put(counterfeit));
  await assert.rejects(storeStarBabySlot(db,{rom:approved,state:prepared.state,isCurrent:()=>true,takeOwnership:true,nonce:'replaced'}),/source firmware changed/);
  assert.equal(approved.rom.byteLength,0);assert.equal(prepared.state.byteLength,0);
  assert.deepEqual(await rows('saves'),[]);
 }finally{db.close();}
});
