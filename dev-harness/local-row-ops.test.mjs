import {test} from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {createLocalRowOps} from '../local-db-row-ops.mjs';
const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
async function fixture(){
 const idb=new IDBFactory(),db=await new Promise((y,n)=>{const q=idb.open('generated-row-ops',1);q.onupgradeneeded=()=>['saves','meta','roms','keys'].forEach(k=>q.result.createObjectStore(k,{keyPath:'id'}));q.onsuccess=()=>y(q.result);q.onerror=()=>n(q.error);});return db;
}
test('common local writer owns id, nested data and buffer while connection is pending',async()=>{
 const db=await fixture();let connect;const ops=createLocalRowOps(new Promise(y=>connect=y));
 const row={id:'A',meta:{note:'approved'},state:Uint8Array.of(7).buffer};
 const writing=ops.put('saves',row);
 row.id='B';row.meta.note='changed';new Uint8Array(row.state)[0]=99;connect(db);await writing;
 assert.deepEqual(await ops.get('saves','A'),{id:'A',meta:{note:'approved'},state:Uint8Array.of(7).buffer});
 assert.equal(await ops.get('saves','B'),undefined);db.close();
});
test('connection rejection, invalid store and stale live guard reject rather than hang or write',async()=>{
 const no=createLocalRowOps(Promise.reject(Error('connection failed')));
 await assert.rejects(no.put('meta',{id:'x'}),/connection failed/);
 const db=await fixture(),ops=createLocalRowOps(Promise.resolve(db));
 await assert.rejects(ops.put('bad',{id:'x'}));
 let current=true;const p=ops.put('meta',{id:'x'},{isCurrent:()=>current});current=false;
 await assert.rejects(p,/workspace changed/);
 assert.equal(await ops.get('meta','x'),undefined);db.close();
});
test('save lookup owns selected identity, returns single transaction fallback, rejects explicit wrong labels',async()=>{
 const db=await fixture(),ops=createLocalRowOps(Promise.resolve(db)),rom={id:'slot',hash:'hash',model:'pix'};
 await ops.put('saves',{id:'hash',romHash:'hash',model:'pix',state:Uint8Array.of(1).buffer});
 await ops.put('saves',{id:'other',model:'pixparty',romHash:'other',state:Uint8Array.of(2).buffer});
 const selected={...rom},p=ops.getSave(selected);selected.id='other';selected.model='pixparty';assert.equal((await p).id,'hash');
 await ops.put('saves',{id:'slot',model:'pixparty',romHash:'hash',state:Uint8Array.of(3).buffer});
 await assert.rejects(ops.getSave(rom),/different game/);
 assert.equal((await ops.get('saves','slot')).model,'pixparty');
 for(const malformed of [{model:''},{model:false},{romHash:0},{romHash:null}]){
  await ops.put('saves',{id:'slot',model:'pix',romHash:'hash',state:Uint8Array.of(4).buffer,...malformed});
  await assert.rejects(ops.getSave(rom),/different game/);
 }
 await ops.put('saves',{id:'slot',state:Uint8Array.of(5).buffer});
 assert.equal((await ops.getSave(rom)).id,'slot');db.close();
});
test('reviewed firmware deletion rejects changed rows and aborts at pending request completion',async()=>{
 const db=await fixture(),ops=createLocalRowOps(Promise.resolve(db));
 await ops.put('roms',{id:'generated',added:2});
 assert.equal(await ops.delReviewed('roms','generated',row=>row?.added===1),false);
 let checks=0;
 await assert.rejects(ops.delReviewed('roms','generated',row=>row?.added===2,{isCurrent:()=>++checks<5}),/workspace changed/);
 assert.equal((await ops.get('roms','generated')).added,2);
 assert.equal(await ops.delReviewed('roms','generated',row=>row?.added===2),true);
 assert.equal(await ops.get('roms','generated'),undefined);db.close();
});
test('reviewed ROM comparison honors typed-view bounds and exact bytes',async()=>{
 const {sameLocalRomRow}=await import('../local-db-row-ops.mjs');
 const row={id:'generated',model:'pix',hash:'synthetic',name:'A',added:1,bytes:2,rom:Uint8Array.of(3,4).buffer};
 const bounded=new Uint8Array(Uint8Array.of(99,3,4,98).buffer,1,2);
 assert.equal(sameLocalRomRow({...row,rom:bounded},row,'pix'),true);
 assert.equal(sameLocalRomRow({...row,rom:Uint8Array.of(3,9)},row,'pix'),false);
 assert.equal(sameLocalRomRow({...row,rom:bounded},row,'pixparty'),false);
 assert.equal(sameLocalRomRow({...row,rom:null},row,'pix'),false);
});
