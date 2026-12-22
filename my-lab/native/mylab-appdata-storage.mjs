// Per-ROM APPDATA only. No keys, ROMs, CPU snapshots, or exported save files.
// Layout and integrity match the archived v1.0.00 mylab_appdata.rs
// (SHA-256 4cc6c954411e0b09989b127c0273e035db16791d6721ba166150b83004123623).
const HEADER=41,PAGE=4096,ENTRY=1+PAGE,PAGES=5,CAP=HEADER+PAGES*ENTRY;
const MAGIC=[77,76,65,80,80,48,48,49];
const DATABASE='tama-all-mylab-appdata-v1', STORE='committed';
const romDigest=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id)?
  Uint8Array.from(id.match(/../g),x=>Number.parseInt(x,16)):null;
const crcTable=Uint16Array.from({length:256},(_,crc)=>{
  for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0);
  return crc;
});
function matches(bytes,digest){
  if(!digest||!(bytes instanceof Uint8Array)||bytes.length<HEADER+ENTRY||bytes.length>CAP||
    !MAGIC.every((b,i)=>bytes[i]===b)||!digest.every((b,i)=>bytes[8+i]===b))return false;
  const count=bytes[40];
  if(!count||count>PAGES||bytes.length!==HEADER+count*ENTRY)return false;
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let seen=0;
  for(let at=HEADER;at<bytes.length;at+=ENTRY){
    const slot=bytes[at],page=at+1;
    if(slot>=PAGES||(seen&(1<<slot)))return false;
    seen|=1<<slot;
    const checksum=data.getUint16(page,true);
    if((checksum^data.getUint16(page+2,true))!==0xffff||data.getUint32(page+4,true)===0xffffffff)return false;
    let crc=0;
    for(let i=page+4;i<page+PAGE;i++)crc=(crc>>>8)^crcTable[(crc^bytes[i])&0xff];
    if(crc!==checksum)return false;
  }
  return true;
}
export function validateSave(bytes,romId){return matches(bytes,romDigest(romId));}
export async function openLabStorage(romId, idb=globalThis.indexedDB,profile){
  if(profile!==undefined&&(typeof profile!=='string'||!/^[a-f0-9]{24}$/.test(profile)))throw Error('Invalid Kids Mode profile');
  const digest=romDigest(romId);
  if(!idb||!digest)throw Error('Local My Lab storage unavailable');
  const db=await new Promise((resolve,reject)=>{
    const req=idb.open(profile?DATABASE+':kids:'+profile:DATABASE,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error('Another My Lab tab blocked storage'));
  });
  let closed=false;
  const active=new Set();
  const close=()=>{
    if(closed)return;
    closed=true;
    for(const tx of active){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}
    db.close();
  };
  db.onversionchange=close;
  const access=(mode,mutate)=>new Promise((resolve,reject)=>{
    if(closed){reject(Error('My Lab storage closed'));return;}
    let out,error;
    const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE), req=store.get(romId);
    active.add(tx);
    req.onsuccess=()=>{
      try{
        const x=req.result;
        if(x!==undefined&&(!x||!Number.isSafeInteger(x.serial)||x.serial<1||!matches(x.bytes,digest)))throw Error('Invalid previous My Lab save');
        out=mutate(store,x??null);
      }catch(e){error=e;tx.abort();}
    };
    tx.oncomplete=()=>{active.delete(tx);resolve(out);};
    tx.onabort=()=>{active.delete(tx);reject(error??tx.error??Error('My Lab save cancelled'));};
    tx.onerror=()=>{};
  });
  return {
    read(){return access('readonly',(_,value)=>value);},
    write(bytes,expectedSerial){
      if(!(bytes instanceof Uint8Array)||bytes.length<HEADER+ENTRY||bytes.length>CAP||
        !Number.isSafeInteger(expectedSerial)||expectedSerial<0)return Promise.reject(Error('Invalid My Lab save'));
      const copy=new Uint8Array(bytes);
      if(!matches(copy,digest))return Promise.reject(Error('Invalid My Lab save'));
      return access('readwrite',(store,value)=>{
        if((value?.serial??0)!==expectedSerial)throw Error('Another session saved newer My Lab progress');
        const serial=expectedSerial+1;
        if(!Number.isSafeInteger(serial))throw Error('My Lab save generation overflow');
        store.put({serial,bytes:copy},romId);return serial;
      });
    },
    close
  };
}
