// Shadow state only; never uses or changes the normal saves store.
export async function openParadiseJournal(slot,profile){
  if(typeof slot!=='string'||!/^paradise:[0-9a-f]{64}$/.test(slot))throw new TypeError('Invalid Paradise save slot.');
  if(profile!==undefined&&!/^[a-f0-9]{24}$/.test(profile))throw new TypeError('Invalid Kids Mode profile.');
  const db=await new Promise((res,rej)=>{
    const r=indexedDB.open(profile?'tama-all-kids-paradise-v1:'+profile:'tama-all-paradise-catchup-v1',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('partial');
    r.onblocked=()=>rej(Error('Close other Paradise tabs and reopen this game.'));
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
  });
  const key=base=>{
    if(typeof base!=='string'||!base.length||base.length>160)throw new TypeError('Invalid Paradise checkpoint revision.');
    return JSON.stringify([slot,base]);
  };
  function change(fn,signal){
    if(signal?.aborted)return Promise.reject(signal.reason);
    return new Promise((res,rej)=>{
      const tx=db.transaction('partial','readwrite'),s=tx.objectStore('partial');
      const abort=()=>{try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}};
      const cleanup=()=>signal?.removeEventListener('abort',abort);
      signal?.addEventListener('abort',abort,{once:true});
      tx.oncomplete=()=>{cleanup();res();};
      tx.onabort=()=>{cleanup();rej(signal?.reason??tx.error??Error('Paradise journal write aborted'));};
      fn(s);
      if(signal?.aborted)abort();
    });
  }
  return {
    read(base){return new Promise((res,rej)=>{
      const r=db.transaction('partial').objectStore('partial').get(key(base));
      r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
    });},
    async stage(base,at,state,signal){
      const k=key(base);
      if(!Number.isSafeInteger(at)||at<0||!(state instanceof Uint8Array)||!state.length)
        throw new TypeError('Invalid Paradise shadow checkpoint.');
      const snapshot=new Uint8Array(state);
      return change(s=>{
        const old=s.get(k);
        old.onsuccess=()=>{if(!signal?.aborted&&(!old.result||old.result.at<at))s.put({base,at,state:snapshot},k);};
      },signal);
    },
    clear:base=>change(s=>s.delete(key(base))),
    close:()=>db.close(),
  };
}
