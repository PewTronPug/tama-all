import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openLabStorage,validateSave} from '../my-lab/native/mylab-appdata-storage.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
const id='0c'.repeat(32),other='0d'.repeat(32),pageBytes=4096,header=41,entry=1+pageBytes;
function generated(hash,{slots=[4],sequence=5}={}){
 const out=Buffer.alloc(header+entry*slots.length);
 out.write('MLAPP001');Buffer.from(hash,'hex').copy(out,8);out[40]=slots.length;
 for(const [i,slot] of slots.entries()){
  const at=header+i*entry;out[at]=slot;out.writeUInt32LE(sequence,at+5);out[at+1+0x80]=42;
  let crc=0;
  for(const byte of out.subarray(at+5,at+entry)){
   crc^=byte;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0);
  }
  out.writeUInt16LE(crc,at+1);out.writeUInt16LE(crc^0xffff,at+3);
 }
 return out;
}
test('foreign APPDATA cannot replace a valid exact firmware checkpoint',async()=>{
 const storage=await openLabStorage(id,new IDBFactory());
 try{
  const good=generated(id);assert.equal(await storage.write(good,0),1);
  assert.equal(validateSave(generated(other),id),false);
  await assert.rejects(storage.write(generated(other),1),/Invalid My Lab save/);
  assert.deepEqual((await storage.read()).bytes,new Uint8Array(good));
 }finally{storage.close();}
});
test('My Lab preflight rejects native-invalid page input before CAS',async()=>{
 const storage=await openLabStorage(id,new IDBFactory());
 try{
  const good=generated(id,{slots:[0,4]});assert.equal(await storage.write(good,0),1);
  const crc=Buffer.from(good);crc[header+50]^=1;
  const inverse=Buffer.from(good);inverse[header+3]^=1;
  for(const bad of [crc,inverse,generated(id,{slots:[4,4]}),generated(id,{slots:[5]}),generated(id,{sequence:0xffffffff})])
   await assert.rejects(storage.write(bad,1),/Invalid My Lab save/);
  assert.deepEqual(await storage.read(),{serial:1,bytes:new Uint8Array(good)});
 }finally{storage.close();}
});
test('My Lab writes own Buffer views and retain serialized competing writer CAS',async()=>{
 const idb=new IDBFactory(),a=await openLabStorage(id,idb),b=await openLabStorage(id,idb);
 try{
  const caller=generated(id),expected=new Uint8Array(caller);
  const first=a.write(caller,0);caller[header+0x50]^=1;
  assert.equal(await first,1);
  assert.deepEqual(await a.read(),{serial:1,bytes:expected});
  await assert.rejects(b.write(generated(id),0),/newer My Lab progress/);
 }finally{a.close();b.close();}
});
test('closing My Lab storage cancels pending generated commit',async()=>{
 const db=new IDBFactory(),a=await openLabStorage(id,db);
 const pending=a.write(generated(id),0);a.close();
 await assert.rejects(pending,/closed|cancelled/);
 const reopen=await openLabStorage(id,db);
 try{assert.equal(await reopen.read(),null);}finally{reopen.close();}
});
test('existing damaged APPDATA stays intact, separate adult/Kids scopes do not cross',async()=>{
 const idb=new IDBFactory();
 const adult=await openLabStorage(id,idb),kid=await openLabStorage(id,idb,'f'.repeat(24));
 const wrong=generated(other);
 const raw=await new Promise((resolve,reject)=>{
  const req=idb.open('tama-all-mylab-appdata-v1',1);
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 try{
  await new Promise((resolve,reject)=>{
   const tx=raw.transaction('committed','readwrite');tx.objectStore('committed').put({serial:3,bytes:wrong},id);
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  await assert.rejects(adult.read(),/Invalid previous My Lab save/);
  await assert.rejects(adult.write(generated(id),3),/Invalid previous My Lab save/);
  assert.equal(await kid.read(),null);assert.equal(await kid.write(generated(id),0),1);
  const still=await new Promise((resolve,reject)=>{
   const req=raw.transaction('committed').objectStore('committed').get(id);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  assert.deepEqual(still,{serial:3,bytes:new Uint8Array(wrong)});
 }finally{raw.close();adult.close();kid.close();}
});
