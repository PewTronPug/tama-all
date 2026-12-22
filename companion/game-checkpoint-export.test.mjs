import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isT7Full} from '../t7-normal-core.mjs';
import {exportCompanionGameCheckpoint} from './game-checkpoint-export.mjs';
test('T7 Companion backup exports only the exact slot’s full checkpoint without touching it',async()=>{
 for(const which of ['tamago','friends']){
  const state=new ArrayBuffer(36+4098+2398),bytes=new Uint8Array(state),slice=36+4098;
  bytes.set([84,55,80,49]);bytes.set([84,55,76,52],slice);
  bytes[slice+8]=which==='tamago'?0:1;
  bytes.fill(42,slice+12,slice+44);
  bytes.set(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.subarray(36))),4);
  const rom={id:which+':one',model:which,hash:'2a'.repeat(32),name:which};
  const good={id:rom.id,model:which,romHash:rom.hash,state};
  let row=good,current=true;const receipts=[];
  const opts={rom,which,isCurrent:()=>current,load:async id=>{assert.equal(id,rom.id);return row;},isFull:isT7Full,deliver:(...x)=>receipts.push(x)};
  await exportCompanionGameCheckpoint(opts);
  assert.deepEqual(receipts,[[state,which+'.ppsave']]);
  for(const bad of [null,{...good,id:'other-slot'},{...good,model:which==='friends'?'tamago':'friends'},{...good,romHash:'other-rom'},{...good,state:new ArrayBuffer(12)}]){
   row=bad;await assert.rejects(exportCompanionGameCheckpoint(opts),/No full checkpoint/);
  }
  await assert.rejects(exportCompanionGameCheckpoint({...opts,load:async()=>{current=false;return good;}}),/slot changed/);
  await assert.rejects(exportCompanionGameCheckpoint(opts),/Select a supported/);
  assert.equal(receipts.length,1);
  assert.deepEqual([...new Uint8Array(state).subarray(0,4)],[84,55,80,49]);
 }
});

test('Color export rejects correctly labeled rows with wrong embedded profile, hash or truncated checkpoint',async()=>{
 const {isNormalColorCheckpoint}=await import('../color-normal-runtime.mjs');
 const {createRequire}=await import('node:module');
 const {IDBFactory}=createRequire(import.meta.url)('fake-indexeddb');
 const idb=new IDBFactory();
 const db=await new Promise((yes,no)=>{const r=idb.open('generated',1);r.onupgradeneeded=()=>r.result.createObjectStore('saves',{keyPath:'id'});r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);});
 const put=row=>new Promise((yes,no)=>{const t=db.transaction('saves','readwrite');t.objectStore('saves').put(row);t.oncomplete=yes;t.onerror=()=>no(t.error);});
 const load=id=>new Promise((yes,no)=>{const r=db.transaction('saves').objectStore('saves').get(id);r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);});
 try{
  for(const [model,other,tag] of [['ps','pluscolor',13],['pluscolor','ps',15],['id','idl',11],['idl','id',12],['fouruplus','fouru',14]]){
   const rom={id:model+':slot',model,hash:'2a'.repeat(32),name:model};
   const state=new Uint8Array(98128);state.set(new TextEncoder().encode('CCP1'));
   const v=new DataView(state.buffer);v.setUint32(4,1,true);v.setUint32(8,tag,true);v.setUint32(12,model==='pluscolor'?0x400000:0x800000,true);v.setUint32(16,98064,true);state.fill(42,28,60);
   const good={id:rom.id,model,romHash:rom.hash,state:state.buffer};
   const opts={rom,which:model,isCurrent:()=>true,load,isFull:isNormalColorCheckpoint,deliver:()=>assert.fail('invalid checkpoint delivered')};
   const wrongProfile=state.slice();new DataView(wrongProfile.buffer).setUint32(8,tag===14?13:14,true);
   const wrongHash=state.slice();wrongHash[28]^=255;
   for(const data of [wrongProfile.buffer,wrongHash.buffer,state.slice(0,65).buffer]){
    const row={...good,state:data};await put(row);
    await assert.rejects(exportCompanionGameCheckpoint(opts),/does not match/);assert.deepEqual(await load(rom.id),row);
   }
   for(const row of [{...good,model:other},{...good,state:new TextEncoder().encode('4UQ1').buffer}]){
    await put(row);await assert.rejects(exportCompanionGameCheckpoint(opts),/No full checkpoint/);assert.deepEqual(await load(rom.id),row);
   }
  }
 }finally{db.close();}
});

test('4U export rejects a mismatched nested flash identity and cross-format CCP1',async()=>{
 const {isFouruClockCheckpoint}=await import('../fouru-clock-core.mjs');
 const rom={id:'fouru:slot',model:'fouru',hash:'2a'.repeat(32),name:'fouru'};
 const bytes=new Uint8Array(98152),v=new DataView(bytes.buffer);bytes.set(new TextEncoder().encode('4UQ1'));
 v.setUint32(4,0x26093502,true);v.setUint32(8,98032,true);v.setUint32(12,84,true);v.setUint32(16,3,true);
 bytes.set(new TextEncoder().encode('4UF4'),32+98032);bytes.fill(0x31,32+98032+16,32+98032+48);
 let row={id:rom.id,model:'fouru',romHash:rom.hash,state:bytes.buffer};
 const opts={rom,which:'fouru',isCurrent:()=>true,load:async()=>row,isFull:isFouruClockCheckpoint,deliver:()=>assert.fail('wrong 4U checkpoint delivered')};
 await assert.rejects(exportCompanionGameCheckpoint(opts),/does not match/);
 row={...row,state:new TextEncoder().encode('CCP1').buffer};await assert.rejects(exportCompanionGameCheckpoint(opts),/No full checkpoint/);
});

test('game checkpoint export refuses a changed selected identity rather than delivering under a different slot/name',async()=>{
 const model='friends',state=new Uint8Array(6532),slice=36+4098;
 state.set([84,55,80,49]);state.set([84,55,76,52],slice);state[slice+8]=1;state.fill(42,slice+12,slice+44);
 state.set(new Uint8Array(await crypto.subtle.digest('SHA-256',state.subarray(36))),4);
 const rom={id:'original',model,hash:'2a'.repeat(32),name:'Original'};
 const row={id:rom.id,model,romHash:rom.hash,state:state.buffer};
 const pending=exportCompanionGameCheckpoint({rom,which:model,isCurrent:()=>true,load:async()=>row,isFull:isT7Full,deliver:()=>assert.fail('changed identity delivered')});
 rom.name='Other game';
 await assert.rejects(pending,/slot changed/);
});

test('export copies exactly the selected typed view before async pair verification',async()=>{
 const backing=Buffer.alloc(6532+8,0x42),state=backing.subarray(4,-4),slice=36+4098;
 state.set([84,55,80,49]);state.set([84,55,76,52],slice);state[slice+8]=1;state.fill(42,slice+12,slice+44);
 state.set(new Uint8Array(await crypto.subtle.digest('SHA-256',state.subarray(36))),4);
 const original=new Uint8Array(state),rom={id:'original',model:'friends',hash:'2a'.repeat(32),name:'Original'};
 const results=[],p=exportCompanionGameCheckpoint({rom,which:'friends',isCurrent:()=>true,load:async()=>({id:rom.id,model:rom.model,romHash:rom.hash,state}),isFull:isT7Full,deliver:s=>results.push(new Uint8Array(s))});
 await Promise.resolve();state[0]=0x99;
 await p;assert.equal(results.length,1);assert.deepEqual(results[0],original);
});
