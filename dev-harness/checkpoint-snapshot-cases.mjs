// SYNTHETIC TEST ONLY: storage ownership in disposable IndexedDB, no guest/ROM.
import {writeCheckpoint,restoreMeetsCompanionCheckpoint,openMeetsShadowReplay,openT7ShadowReplay,updateCheckpointMeta,rebaseCheckpointClock} from '../shared-checkpoint.mjs';
const FAIRY='a10b5d827123b5959e7af33b177f7324cd00685f6c955c7e6ad95557ca68fa10';
const check=(ok,why)=>{if(!ok)throw Error(why);};
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const t7=n=>{const b=new Uint8Array(6532).fill(n);b.set([84,55,80,49]);return b;};
const open=(idb,name)=>new Promise((y,n)=>{const q=idb.open(name,1);q.onupgradeneeded=()=>['roms','saves','meta'].forEach(k=>q.result.createObjectStore(k,{keyPath:'id'}));q.onsuccess=()=>y(q.result);q.onerror=()=>n(q.error);});
const put=(db,s,row)=>new Promise((y,n)=>{const t=db.transaction(s,'readwrite');t.objectStore(s).put(row);t.oncomplete=y;t.onabort=()=>n(t.error);});
const get=(db,s,id)=>new Promise((y,n)=>{const q=db.transaction(s).objectStore(s).get(id);q.onsuccess=()=>y(q.result);q.onerror=()=>n(q.error);});
const del=(idb,name)=>new Promise((y,n)=>{const q=idb.deleteDatabase(name),timer=setTimeout(()=>n(Error('cleanup remained blocked')),5000);q.onsuccess=()=>{clearTimeout(timer);y();};q.onerror=()=>{clearTimeout(timer);n(q.error);};});
const bytes=r=>new Uint8Array(r.state);
const view=b=>{const whole=new Uint8Array(b.length+6).fill(0xba);whole.set(b,3);return whole.subarray(3,-3);};
export async function runCheckpointSnapshotCases(idb=globalThis.indexedDB){
 const name='generated-checkpoint-snapshot-only:'+crypto.randomUUID(),results=[];
 let db=await open(idb,name);
 try{
  for(const model of ['on','friends']){
   const rom={model,id:'generated-'+model,hash:model==='on'?FAIRY:'12'.repeat(32)};
   const initial=model==='on'?Uint8Array.of(8,9,10):t7(0x19);
   const seen={id:rom.id,model,romHash:rom.hash,storageRevision:model+'-original',capturedAt:1000,meta:{notes:'untouched'},state:initial.buffer};
   await put(db,'roms',rom);await put(db,'saves',seen);
   let state=model==='on'?Uint8Array.of(1,2,3):t7(0x21),input=view(state);
   let operation;
   if(model==='on'){
     const backup={...seen,storageRevision:'generated-backup',state:state.buffer};
     operation=restoreMeetsCompanionCheckpoint(db,{rom,seen,backup,state:input,capturedAt:2000,isCurrent:()=>true});
   }else operation=writeCheckpoint(db,{rom,seen,state:input,capturedAt:2000});
   input.fill(0x99);
   const active=await operation;
   check(active&&eq(bytes(active),state),'ordinary/rollback caller mutation persisted '+model);
   check(eq(bytes(await get(db,'saves',rom.id)),state),'storage readback mismatch');
   if(model==='on'){
     const safe=await get(db,'meta','meets-studio-rollback-safety:'+rom.id+':'+seen.storageRevision);
     check(eq(bytes(safe.checkpoint),initial),'displaced original lost');
   }
   results.push(model+' direct snapshot');
   const shadow=await (model==='on'?openMeetsShadowReplay:openT7ShadowReplay)(db,{rom,seen:active,target:4000});
   let head=shadow.head;
   for(const at of [3000,4000]){
     const next=model==='on'?Uint8Array.of(5,6,at===3000?7:8):t7(at===3000?0x31:0x41);
     const candidate=view(next),pending=shadow.commit(candidate,at,head);candidate.fill(0x99);head=await pending;
     check(head&&eq(bytes(head),next),'shadow mutation persisted '+model);
     if(at===3000){
       check(eq(bytes(await get(db,'saves',rom.id)),state),'shadow replaced active early');
       const key=model==='on'?'meets-rtc-shadow-payload-v2:':'t7-rtc-shadow-v1:';
       check(eq(bytes(await get(db,'meta',key+rom.id)),next),'intermediate payload mismatch');
     }else{
       check(eq(bytes(await get(db,'saves',rom.id)),next),'final payload mismatch');
       check(!(await get(db,'meta',(model==='on'?'meets-rtc-shadow-v1:':'t7-rtc-shadow-v1:')+rom.id)),'record left behind');
       if(model==='on')check(!(await get(db,'meta','meets-rtc-shadow-payload-v2:'+rom.id)),'payload left behind');
       db.close();db=await open(idb,name);
       check(eq(bytes(await get(db,'saves',rom.id)),next),'reopen mismatch');
     }
     results.push(model+' shadow '+at);
   }
   if(model==='friends'){
     let rejected=false;
     try{await writeCheckpoint(db,{rom,seen:head,state:new Uint8Array(6532),capturedAt:5000});}catch(e){rejected=/full T7/.test(String(e));}
     check(rejected,'invalid T7 magic accepted');
     check(eq(bytes(await get(db,'saves',rom.id)),bytes(head)),'invalid T7 changed active');
   }
  }
  // Separate generated same-edition slots: rebinding mutable caller metadata
  // must neither overwrite the other slot nor turn a stale revision into CAS.
  const rom={id:'slot-a',model:'on',hash:FAIRY,name:'generated'};
  const bRom={...rom,id:'slot-b'};
  const a={id:rom.id,model:'on',romHash:rom.hash,storageRevision:'a-original',state:Uint8Array.of(1).buffer,capturedAt:1000};
  const b={...a,id:bRom.id,storageRevision:'b-original',state:Uint8Array.of(2).buffer};
  await put(db,'roms',rom);await put(db,'roms',bRom);await put(db,'saves',a);await put(db,'saves',b);
  const target={...rom},write=writeCheckpoint(db,{rom:target,seen:a,state:Uint8Array.of(9),capturedAt:2000});
  target.id=bRom.id;
  const current=await write;
  check(current?.id===rom.id&&eq(bytes(await get(db,'saves',rom.id)),Uint8Array.of(9)),'write redirected');
  check(eq(bytes(await get(db,'saves',bRom.id)),Uint8Array.of(2)),'other slot overwritten');
  results.push('slot identity snapshot');
  const stale={...a},reject=writeCheckpoint(db,{rom,seen:stale,state:Uint8Array.of(8),capturedAt:3000});
  stale.storageRevision=current.storageRevision;
  check(await reject===null,'mutated stale revision accepted');
  check(eq(bytes(await get(db,'saves',rom.id)),Uint8Array.of(9)),'stale write changed checkpoint');
  results.push('stale CAS snapshot');
  const scope={...rom},patch={notes:'initial'},meta=updateCheckpointMeta(db,scope,patch);
  scope.id=bRom.id;patch.notes='mutated';
  check((await meta).meta.notes==='initial','notes mutated after approval');
  check((await get(db,'saves',bRom.id)).meta===undefined,'notes redirected');
  results.push('metadata snapshot');
  const rebScope={...rom},clock=rebaseCheckpointClock(db,{rom:rebScope,seen:await get(db,'saves',rom.id),capturedAt:2500});
  rebScope.id=bRom.id;
  const rebased=await clock;
  check(rebased.id===rom.id&&rebased.capturedAt===2500,'clock rebase redirected');
  check((await get(db,'saves',bRom.id)).capturedAt===1000,'other slot clock changed');
  results.push('clock scope snapshot');
  const replayScope={...rom},opening=openMeetsShadowReplay(db,{rom:replayScope,seen:rebased,target:5000});
  replayScope.id=bRom.id;
  const replay=await opening;
  const mid=await replay.commit(Uint8Array.of(7),3500,replay.head);
  mid.capturedAt=1; // returned object is a caller view, not the private boundary.
  let backward=false;
  try{await replay.commit(Uint8Array.of(6),3200,mid);}catch(e){backward=/Invalid Meets/.test(String(e));}
  check(backward,'mutable head allowed backward replay');
  const competing={...mid,id:'meets-rtc-shadow-v1:'+rom.id,capturedAt:3500,storageRevision:'other-tab'};
  await put(db,'meta',competing);
  mid.storageRevision='other-tab';
  check(await replay.commit(Uint8Array.of(7),5000,mid)===null,'mutable head matched competing revision');
  check(eq(bytes(await get(db,'saves',rom.id)),Uint8Array.of(9)),'stale replay changed active');
  check(eq(bytes(await get(db,'saves',bRom.id)),Uint8Array.of(2)),'replay redirected');
  results.push('replay head anchor snapshot');
  return {stamp:'SYNTHETIC TEST ONLY',cases:results,unlocks:false,verifiedInGame:false};
 }finally{db.close();await del(idb,name);}
}
