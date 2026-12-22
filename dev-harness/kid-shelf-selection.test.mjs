import {test} from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {openPocket,kidDbName,setKidShelf,readKidShelf} from '../kids/kid-store.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
test('parent-approved Kids selection is owned before opening profiles; adult saves and unselected games stay outside',async()=>{
 const before=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();
 const profile='a'.repeat(24),a='pix:'+'1'.repeat(64),b='pixparty:'+'2'.repeat(64);
 const adult=await openPocket();
 try{
  await new Promise((y,n)=>{const t=adult.transaction(['roms','keys','saves'],'readwrite');
   for(const [id,model,hash] of [[a,'pix','1'.repeat(64)],[b,'pixparty','2'.repeat(64)]]){
    t.objectStore('roms').put({id,model,hash,rom:Uint8Array.of(4).buffer});
    t.objectStore('keys').put({id:hash,romHash:hash,hex:'generated'});
    t.objectStore('saves').put({id,model,romHash:hash,state:Uint8Array.of(9).buffer});
   }t.oncomplete=y;t.onabort=()=>n(t.error);
  });
  const ids=[a],pending=setKidShelf(profile,ids);ids[0]=b;ids.push(b);
  const cards=await pending;assert.deepEqual(cards.map(c=>c.id),[a]);
  assert.deepEqual((await readKidShelf(profile,{withPreviews:false})).map(c=>c.id),[a]);
  const kid=await openPocket(kidDbName(profile));
  const read=(db,s,id)=>new Promise((y,n)=>{const q=db.transaction(s).objectStore(s).get(id);q.onsuccess=()=>y(q.result);q.onerror=n;});
  try{assert.equal((await read(kid,'roms',a)).model,'pix');assert.equal(await read(kid,'roms',b),undefined);assert.equal(await read(kid,'keys','2'.repeat(64)),undefined);assert.equal(await read(kid,'saves',a),undefined);assert.deepEqual(new Uint8Array((await read(adult,'saves',a)).state),Uint8Array.of(9));}
  finally{kid.close();}
 }finally{adult.close();if(before===undefined)delete globalThis.indexedDB;else globalThis.indexedDB=before;}
});
