const limit=120_000;
const EMPTY=()=>({designs:[],log:[],coins:0,slot:null,notes:''});
function boundedText(v,n){return typeof v==='string'&&v.length<=n;}
function clone(x){return JSON.parse(JSON.stringify(x));}
function assertState(v,deviceId){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||
    Object.keys(v).sort().join()!=='coins,designs,log,notes,slot'||
    !Array.isArray(v.designs)||v.designs.length>100||!Array.isArray(v.log)||v.log.length>100||
    !Number.isSafeInteger(v.coins)||v.coins<0||v.coins>999999||!boundedText(v.notes,1000)||
    (v.slot!==null&&!boundedText(v.slot,48))||JSON.stringify(v).length>limit)
   throw Error('Invalid Companion data');
 if(v.log.some(x=>!x||x.deviceId!==deviceId||x.mode!=='simulated'||x.acceptedByGuest!==false||x.persistedAfterReload!==false||
    !boundedText(x.recordKind,30)||!boundedText(x.payloadHash,64)||!boundedText(x.timestamp,32)))
   throw Error('Invalid Companion receipt');
 return v;
}
const conflict=()=>Error('Companion changed in another tab. Reopen the workspace to review it.');
function requireLive(isCurrent){
 if(typeof isCurrent!=='function'||!isCurrent())throw Error('Companion workspace closed or its game slot changed.');
}
export function snapshotCompanionExpected(expected,deviceId,scope){
 const {deviceId:fromDevice,scope:fromScope,revision,state}=expected??{};
 if(fromDevice!==deviceId||(scope!==undefined&&fromScope!==scope)||!boundedText(fromScope,160)||!fromScope||
    !Number.isSafeInteger(revision)||revision<0||!state)throw conflict();
 return {deviceId,scope:fromScope,revision,state:assertState(clone(state),deviceId)};
}
// Validate the same envelope used by restore before showing a review dialog.
export function reviewCompanionBackup(envelope,{deviceId,scope}){
 const {version,deviceId:fromDevice,scope:fromScope,data}=envelope??{};
 if(version!==1||fromDevice!==deviceId||fromScope!==scope)
  throw Error('Backup does not match this Companion device and save slot.');
 if(!data)throw Error('Invalid Companion data');
 return assertState(clone(data),deviceId);
}
export function createCompanionStore({idb=globalThis.indexedDB,deviceId,scope}){
 if(!/^[a-z0-9]{1,18}$/.test(deviceId)||!boundedText(scope,160)||!scope)
   throw Error('Invalid Companion scope');
 const key=JSON.stringify([deviceId,scope]);let db;
 function open(){
  if(!idb)return Promise.reject(Error('Companion storage is unavailable in this browser session.'));
  return db??=new Promise((resolve,reject)=>{
   const r=idb.open('tama-all-companion-v1',1);
   r.onupgradeneeded=()=>r.result.createObjectStore('companion');
   r.onerror=()=>reject(r.error);
   r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();db=undefined;};resolve(r.result);};
  }).catch(e=>{db=undefined;throw e;});
 }
 const journalKey=JSON.stringify(['undo',deviceId,scope]);
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function ledgerOf(row){
  if(row===undefined)return {revision:0,undo:null};
  if(!row||!Number.isSafeInteger(row.revision)||row.revision<0)throw Error('Invalid Companion undo record.');
  if(row.undo){
   if(!['action','restore'].includes(row.undo.kind))throw Error('Invalid Companion undo record.');
   assertState(row.undo.before,deviceId);assertState(row.undo.after,deviceId);
  }
  return row;
 }
 const diff=(before,after)=>({
  designs:!equal(before.designs,after.designs),log:!equal(before.log,after.log),
  points:after.coins-before.coins,slot:before.slot!==after.slot,notes:before.notes!==after.notes
 });
 const view=(state,ledger)=>({deviceId,scope,state,revision:ledger.revision,undoKind:ledger.undo?.kind??null,
  changes:ledger.undo?diff(ledger.undo.before,ledger.undo.after):null});
 const advance=(ledger,undo)=>{
  if(ledger.revision===Number.MAX_SAFE_INTEGER)throw Error('Companion revision limit reached. Export your Companion backup.');
  return {revision:ledger.revision+1,undo};
 };
 async function operation(mode,fn,isCurrent=()=>true){
  requireLive(isCurrent);
  const d=await open();
  requireLive(isCurrent);
  return new Promise((resolve,reject)=>{
   const tx=d.transaction('companion',mode),store=tx.objectStore('companion');
   const stateRequest=store.get(key),ledgerRequest=store.get(journalKey);let value,problem;
   // Requests are queued together; commit state and undo in the same transaction.
   ledgerRequest.onsuccess=()=>{
    try{
     requireLive(isCurrent);
     const current=assertState(stateRequest.result??EMPTY(),deviceId),ledger=ledgerOf(ledgerRequest.result);
     const result=fn(clone(current),clone(ledger));
     if(mode==='readwrite'&&result.write!==false){
      requireLive(isCurrent);
      const checkPending=()=>{try{requireLive(isCurrent);}catch(e){problem=e;tx.abort();}};
      store.put(assertState(result.state,deviceId),key).onsuccess=checkPending;
      store.put(result.ledger,journalKey).onsuccess=checkPending;
     }
     value=view(result.state,result.ledger);
    }catch(e){problem=e;tx.abort();}
   };
   tx.oncomplete=()=>resolve(clone(value));
   tx.onerror=tx.onabort=()=>reject(problem??tx.error??Error('Companion storage transaction stopped.'));
  });
 }
 const imported=envelope=>reviewCompanionBackup(envelope,{deviceId,scope});
 const readView=()=>operation('readonly',(state,ledger)=>({state,ledger:
  ledger.undo&&!equal(ledger.undo.after,state)?{...ledger,undo:null}:ledger}));
 function owns(current,ledger,expected){
  if(expected.revision!==ledger.revision||!equal(expected.state,current))throw conflict();
 }
 async function commit(fn,expected,kind,isCurrent){
  const approved=snapshotCompanionExpected(expected,deviceId,scope);
  requireLive(isCurrent);
  // Evaluate synchronous reducers against the reviewed state before awaiting
  // storage. Persist only our detached value after transaction-time CAS.
  const proposed=assertState(clone(fn(clone(approved.state))),deviceId);
  return operation('readwrite',(current,ledger)=>{
   owns(current,ledger,approved);
   if(equal(proposed,current)){
    const safe=ledger.undo&&!equal(ledger.undo.after,current)?{...ledger,undo:null}:ledger;
    return {state:current,ledger:safe,write:false};
   }
   return {state:proposed,ledger:advance(ledger,kind?{kind,before:current,after:proposed}:null)};
  },isCurrent);
 }
 const always=()=>true;
 return Object.freeze({
  read:async()=> (await readView()).state,
  readView,
  update:async (fn,expected,{isCurrent=always}={})=>(await commit(fn,expected,null,isCurrent)).state,
  snapshot:async()=>({version:1,deviceId,scope,data:(await readView()).state}),
  restore:async (envelope,expected,{isCurrent=always}={})=>{
   const next=imported(envelope);
   return (await commit(()=>next,expected,null,isCurrent)).state;
  },
  updateWithUndo:(fn,expected,{isCurrent=always}={})=>commit(fn,expected,'action',isCurrent),
  restoreWithUndo:async (envelope,expected,{isCurrent=always}={})=>{
   const next=imported(envelope);
   return commit(()=>next,expected,'restore',isCurrent);
  },
  undo:async (expected,{isCurrent=always}={})=>{
   const approved=snapshotCompanionExpected(expected,deviceId,scope);
   return operation('readwrite',(state,ledger)=>{
    owns(state,ledger,approved);
    if(!ledger.undo||!equal(ledger.undo.after,state))throw conflict();
    return {state:ledger.undo.before,ledger:advance(ledger,null)};
   },isCurrent);
  }
 });
}
