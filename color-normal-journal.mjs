import {writeCheckpoint} from './shared-checkpoint.mjs';
const keyFor=rom=>'color-rtc-journal:'+rom.id;
const snapshot=row=>({rev:row.storageRevision,stamp:row.capturedAt,bytes:new Uint8Array(row.state.slice(0))});
const validStamp=n=>Number.isSafeInteger(n)&&n>=0;
export const mainColorReplayBase=snapshot;
export function mainColorReplayStore(db,{rom,saved,owns,signal}){
  rom=Object.freeze({id:rom.id,model:rom.model,hash:rom.hash,name:rom.name});
  saved=Object.freeze({id:saved.id,model:saved.model,romHash:saved.romHash,storageRevision:saved.storageRevision,
    capturedAt:saved.capturedAt,updated:saved.updated,
    state:!saved.storageRevision&&saved.state instanceof ArrayBuffer?saved.state.slice(0):undefined});
  const journal=keyFor(rom);
  const isBase=base=>base?.rev===saved.storageRevision&&base?.stamp===saved.capturedAt;
  const matches=row=>{
    if(!row||row.id!==saved.id||row.model!==rom.model||row.romHash!==rom.hash||row.capturedAt!==saved.capturedAt)return false;
    if(row.storageRevision||saved.storageRevision)return Boolean(row.storageRevision)&&row.storageRevision===saved.storageRevision;
    if(row.updated!==saved.updated||!(row.state instanceof ArrayBuffer)||!(saved.state instanceof ArrayBuffer)||
       row.state.byteLength!==saved.state.byteLength)return false;
    const approved=new Uint8Array(saved.state);
    return new Uint8Array(row.state).every((v,i)=>v===approved[i]);
  };
  function read(){
    const r=db.transaction('saves').objectStore('saves').get(journal);
    return new Promise((resolve,reject)=>{
      r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error);
    });
  }
  function mutate(change) {
    signal?.throwIfAborted();
    if(!owns())return Promise.resolve(null);
    return new Promise((resolve,reject)=>{
      let tx;
      try{tx=db.transaction(['saves','roms'],'readwrite',{durability:'strict'});}
      catch(e){if(!(e instanceof TypeError))throw e;tx=db.transaction(['saves','roms'],'readwrite');}
      const save=tx.objectStore('saves'),core=tx.objectStore('roms');
      let result=null,failure;
      const stop=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
      const clean=()=>signal?.removeEventListener('abort',stop);
      signal?.addEventListener('abort',stop,{once:true});
      tx.oncomplete=()=>{clean();resolve(result);};
      tx.onabort=()=>{clean();reject(failure??signal?.reason??tx.error??Error('Color journal write aborted'));};
      const a=save.get(rom.id),b=core.get(rom.id),p=save.get(journal);
      let wait=3;
      for(const x of [a,b,p])x.onsuccess=()=>{
        if(--wait)return;
        try{
          if(!owns()||signal?.aborted||!matches(a.result)||b.result?.model!==rom.model||b.result?.hash!==rom.hash)return;
          result=change(save,p.result);
        }catch(e){failure=e;stop();}
      };
    });
  }
  return {
    getProgress:read,
    async stage(_key,base,stamp,bytes,{replayStart}={}){
      if(!isBase(base)||!validStamp(stamp)||stamp<=(replayStart??saved.capturedAt)||
         replayStart!==undefined&&(!validStamp(replayStart)||replayStart<saved.capturedAt)||
         !(bytes instanceof Uint8Array)||!bytes.length)return null;
      const captured=new Uint8Array(bytes),rev=saved.storageRevision,start=saved.capturedAt;
      return mutate((store,p)=>{
        if(p?.base===rev&&(p.replayStart??start)===(replayStart??start)&&p.stamp>=stamp)return p;
        const next={id:journal,base:rev,rev:crypto.randomUUID(),stamp,bytes:captured,replayStart};
        store.put(next);return next;
      });
    },
    dropProgress(_key,base,rev){return isBase(base)?mutate((store,p)=>{
      if(!p||p.rev!==rev||p.base!==saved.storageRevision)return false;
      store.delete(journal);return true;
    }):Promise.resolve(false);},
    async put(_key,base,capturedAt,state,{signal:pauseSignal}={}){
      if(!isBase(base))return null;
      const row=await writeCheckpoint(db,{rom,seen:saved,state,capturedAt,signal:pauseSignal??signal,isCurrent:()=>!signal?.aborted&&owns()});
      return row&&{...snapshot(row),mainRow:row};
    }
  };
}
