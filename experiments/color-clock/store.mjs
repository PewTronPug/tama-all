export async function openStore(){
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('TamaAllSeparateColorClockV1',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('clock');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    r.onblocked=()=>reject(Error('Another test tab is blocking the save database.'));
  });
  const journal=key=>'replay:'+key;
  const preference=key=>'rtc-mode:'+key;
  const read=key=>new Promise((resolve,reject)=>{
    const r=db.transaction('clock').objectStore('clock').get(key);
    r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error);
  });
  const cas=(key,previous,mutate,signal,modeRev)=>new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(signal.reason);return;}
    const tx=db.transaction('clock','readwrite'),s=tx.objectStore('clock'),r=s.get(key);
    let saved=null;
    r.onsuccess=()=>{
      if((r.result?.rev??null)!==(previous?.rev??null))return;
      const p=s.get(journal(key));
      p.onsuccess=()=>{
        if(modeRev===undefined){saved=mutate(s,r.result,p.result);return;}
        const mode=s.get(preference(key));
        mode.onsuccess=()=>{if((mode.result?.rev??null)===modeRev)saved=mutate(s,r.result,p.result);};
      };
    };
    const abort=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
    const cleanup=()=>signal?.removeEventListener('abort',abort);
    signal?.addEventListener('abort',abort,{once:true});
    tx.oncomplete=()=>{cleanup();resolve(saved);};
    tx.onabort=()=>{cleanup();reject(signal?.aborted?signal.reason:tx.error??Error('Could not save the test checkpoint.'));};
    if(signal?.aborted)abort();
  });
  return {
    get:read,
    getRtcMode:key=>read(preference(key)),
    setRtcMode(key,paused,ignoreThrough,previous){
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('clock','readwrite'),s=tx.objectStore('clock'),r=s.get(preference(key));
        let next=null;
        r.onsuccess=()=>{
          if((r.result?.rev??null)!==(previous?.rev??null))return;
          next={paused,ignoreThrough,rev:crypto.randomUUID()};s.put(next,preference(key));
        };
        tx.oncomplete=()=>resolve(next);tx.onabort=()=>reject(tx.error??Error('Could not save the RTC preference.'));
      });
    },
    getProgress:key=>read(journal(key)),
    put(key,previous,stamp,bytes,{signal,modeRev}={}){
      return cas(key,previous,(s,old)=>{
        if(!Number.isSafeInteger(stamp)||stamp<(old?.stamp??0))return null;
        const saved={stamp,bytes,rev:crypto.randomUUID()};
        s.put(saved,key);s.delete(journal(key));return saved;
      },signal,modeRev);
    },
    stage(key,previous,stamp,bytes,{modeRev,replayStart}={}){
      return cas(key,previous,(s,old,p)=>{
        if(!old||!Number.isSafeInteger(stamp)||stamp<=old.stamp)return null;
        // A second tab doing the same replay may already be further ahead.
        if(p?.base===old.rev&&(p.replayStart??old.stamp)===(replayStart??old.stamp)&&p.stamp>=stamp)return p;
        const saved={base:old.rev,stamp,bytes,rev:crypto.randomUUID(),replayStart};
        s.put(saved,journal(key));return saved;
      },undefined,modeRev);
    },
    dropProgress(key,previous,rev,{modeRev}={}){
      return cas(key,previous,(s,old,p)=>{
        if(!old||p?.rev!==rev)return null;
        s.delete(journal(key));return true;
      },undefined,modeRev);
    }
  };
}
