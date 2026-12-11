import {writeCheckpoint} from './shared-checkpoint.mjs';
const keyFor=rom=>'color-rtc-journal:'+rom.id;
const snapshot=row=>({rev:row.storageRevision,stamp:row.capturedAt,bytes:new Uint8Array(row.state)});
export const mainColorReplayBase=snapshot;
export function mainColorReplayStore(db,{rom,saved,owns,signal}){
  const journal=keyFor(rom);
  function read(){
    const r=db.transaction('saves').objectStore('saves').get(journal);
    return new Promise((resolve,reject)=>{
      r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error);
    });
  }
  function mutate(change) {
    signal?.throwIfAborted();
    return new Promise((resolve,reject)=>{
      let tx;
      try{tx=db.transaction(['saves','roms'],'readwrite',{durability:'strict'});}
      catch(e){if(!(e instanceof TypeError))throw e;tx=db.transaction(['saves','roms'],'readwrite');}
      const save=tx.objectStore('saves'),core=tx.objectStore('roms');
      let result=null;
      const stop=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
      const clean=()=>signal?.removeEventListener('abort',stop);
      signal?.addEventListener('abort',stop,{once:true});
      tx.oncomplete=()=>{clean();resolve(result);};
      tx.onabort=()=>{clean();reject(signal?.reason??tx.error??Error('Color journal write aborted'));};
      const a=save.get(rom.id),b=core.get(rom.id),p=save.get(journal);
      let wait=3;
      for(const x of [a,b,p])x.onsuccess=()=>{
        if(--wait)return;
        if(!owns()||signal?.aborted||a.result?.storageRevision!==saved.storageRevision||
           a.result?.romHash!==rom.hash||b.result?.model!==rom.model||b.result?.hash!==rom.hash)return;
        result=change(save,p.result);
      };
    });
  }
  return {
    getProgress:read,
    stage(_key,base,stamp,bytes,{replayStart}={}){
      return mutate((store,p)=>{
        if(p?.base===base.rev&&(p.replayStart??base.stamp)===(replayStart??base.stamp)&&p.stamp>=stamp)return p;
        const next={id:journal,base:base.rev,rev:crypto.randomUUID(),stamp,bytes,replayStart};
        store.put(next);return next;
      });
    },
    dropProgress(_key,_base,rev){return mutate((store,p)=>{if(p?.rev!==rev)return false;store.delete(journal);return true;});},
    async put(_key,_base,capturedAt,state,{signal:pauseSignal}={}){
      const row=await writeCheckpoint(db,{rom,seen:saved,state,capturedAt,signal:pauseSignal??signal,isCurrent:owns});
      return row&&{...snapshot(row),mainRow:row};
    }
  };
}
