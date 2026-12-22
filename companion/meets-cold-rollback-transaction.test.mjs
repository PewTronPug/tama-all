// Generated storage boundary test ONLY; not a retail guest acceptance result.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {restoreMeetsCompanionCheckpoint as restore} from '../shared-checkpoint.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
const bytes=row=>[...new Uint8Array(row.state)];
for(const [edition,hash] of [['Fairy v057','a10b5d827123b5959e7af33b177f7324cd00685f6c955c7e6ad95557ca68fa10'],['Magic v058','0be297694ea52d39bd96452ce352c1e78ae7db7e9df2035717211f663c0539d2']]){
 test(edition+' generated closed-slot rollback: atomic safety, exact bytes, rejection and reopen',async()=>{
  const idb=new IDBFactory(); const name='generated-rollback';
  const open=()=>new Promise((y,n)=>{const r=idb.open(name,1);r.onupgradeneeded=()=>['roms','saves','meta'].forEach(k=>r.result.createObjectStore(k,{keyPath:'id'}));r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
  let db=await open();
  const put=(store,row)=>new Promise((y,n)=>{const t=db.transaction(store,'readwrite');t.objectStore(store).put(row);t.oncomplete=y;t.onabort=()=>n(t.error)});
  const get=(store,id)=>new Promise((y,n)=>{const r=db.transaction(store).objectStore(store).get(id);r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
  const remove=(store,id)=>new Promise((y,n)=>{const t=db.transaction(store,'readwrite');t.objectStore(store).delete(id);t.oncomplete=y;t.onabort=()=>n(t.error)});
  const rom={id:'disposable-generated',model:'on',hash};
  const row=(rev,values)=>({id:rom.id,model:'on',romHash:hash,storageRevision:rev,capturedAt:1000,meta:{character:'notes'},state:Uint8Array.from(values).buffer});
  const seen=row('current',[8,9,10]),backup=row('pre-edit',[1,2,3]);
  const opts={rom,seen,backup,state:new Uint8Array(backup.state),capturedAt:2000,isCurrent:()=>true};
  await put('roms',rom);await put('saves',seen);await put('saves',{...seen,id:'other',state:Uint8Array.of(42).buffer});
  const safety='meets-studio-rollback-safety:'+rom.id,shadow='meets-rtc-shadow-v1:'+rom.id;
  for(const bad of [{...opts,rom:{...rom,hash:'00'.repeat(32)}},{...opts,backup:{...backup,id:'other'}},{...opts,backup:{...backup,model:'fouru'}},{...opts,state:Uint8Array.of(4,2,3)}])await assert.rejects(restore(db,bad),/Invalid Meets/);
  assert.equal(await restore(db,{...opts,isCurrent:()=>false}),null);
  assert.equal(await restore(db,{...opts,seen:{...seen,storageRevision:'other'}}),null);
  assert.equal(await restore(db,{...opts,capturedAt:999}),null);
  await put('meta',{id:shadow,storageRevision:'pending'});assert.equal(await restore(db,opts),null);
  assert.deepEqual(await get('saves',rom.id),seen);assert.equal(await get('meta',safety),undefined);
  await remove('meta',shadow);const restored=await restore(db,opts);
  assert.deepEqual(bytes(restored),[1,2,3]);assert.equal(restored.capturedAt,2000);assert.notEqual(restored.storageRevision,seen.storageRevision);assert.deepEqual(restored.meta,seen.meta);
  assert.equal((await get('meta',safety)).latestKey,safety+':current');assert.deepEqual((await get('meta',safety+':current')).checkpoint,seen);assert.deepEqual(bytes(await get('saves','other')),[42]);
  db.close();db=await open();assert.deepEqual(bytes(await get('saves',rom.id)),[1,2,3]);assert.deepEqual(bytes((await get('meta',safety+':current')).checkpoint),[8,9,10]);const again=await restore(db,{...opts,seen:restored,capturedAt:3000});assert(again);assert.deepEqual(bytes((await get('meta',safety+':current')).checkpoint),[8,9,10]);assert.equal((await get('meta',safety)).latestKey,safety+':'+restored.storageRevision);assert.deepEqual(bytes((await get('meta',safety+':'+restored.storageRevision)).checkpoint),[1,2,3]);db.close();
 });
}
