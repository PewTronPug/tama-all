// Per-ROM APPDATA only. No keys, ROMs, CPU snapshots, or exported save files.
const CAP=8+32+1+5*(1+4096);
const DATABASE='tama-all-mylab-appdata-v1', STORE='committed';
export function validateSave(bytes){
  return bytes instanceof Uint8Array && bytes.length>=4138 && bytes.length<=CAP &&
    [77,76,65,80,80,48,48,49].every((b,i)=>bytes[i]===b) &&
    bytes[40]>=1 && bytes.length===41+bytes[40]*4097;
}
export async function openLabStorage(romId, idb=globalThis.indexedDB,profile){
  if(profile!==undefined&&!/^[a-f0-9]{24}$/.test(profile))throw Error('Invalid Kids Mode profile');
  if(!idb||!(/^[a-f0-9]{64}$/).test(romId))throw Error('Local My Lab storage unavailable');
  const db=await new Promise((resolve,reject)=>{
    const req=idb.open(profile?DATABASE+':kids:'+profile:DATABASE,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error('Another My Lab tab blocked storage'));
  });
  db.onversionchange=()=>db.close();
  const access=(mode,mutate)=>new Promise((resolve,reject)=>{
    let out,error;
    const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE), req=store.get(romId);
    req.onsuccess=()=>{
      try{
        const x=req.result;
        if(x&&(!Number.isSafeInteger(x.serial)||x.serial<1||!validateSave(x.bytes)))throw Error('Invalid previous My Lab save');
        out=mutate(store,x??null);
      }catch(e){error=e;tx.abort();}
    };
    tx.oncomplete=()=>resolve(out);
    tx.onabort=()=>reject(error??tx.error??Error('My Lab save cancelled'));
    tx.onerror=()=>{};
  });
  return {
    read(){return access('readonly',(_,value)=>value);},
    write(bytes,expectedSerial){
      if(!validateSave(bytes)||!Number.isSafeInteger(expectedSerial)||expectedSerial<0)
        return Promise.reject(Error('Invalid My Lab save'));
      const copy=bytes.slice();
      return access('readwrite',(store,value)=>{
        if((value?.serial??0)!==expectedSerial)throw Error('Another session saved newer My Lab progress');
        const serial=expectedSerial+1;
        if(!Number.isSafeInteger(serial))throw Error('My Lab save generation overflow');
        store.put({serial,bytes:copy},romId);return serial;
      });
    },
    close(){db.close();}
  };
}
