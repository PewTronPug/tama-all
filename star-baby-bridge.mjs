import {supportedOnEdition} from './star-trail/studio/supported.mjs';
export const STAR_FLASH_BYTES=8_388_608;
export const STAR_FRAME_BYTES=65_536;
const MAX_STATE=41_943_040;
const digestPattern=/^[0-9a-f]{64}$/;
export const digestHex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const supported=hex=>typeof hex==='string'&&digestPattern.test(hex)&&
 supportedOnEdition(Uint8Array.from(hex.match(/../g),x=>Number.parseInt(x,16)));
const stateBytes=b=>b instanceof ArrayBuffer&&b.byteLength>STAR_FLASH_BYTES&&b.byteLength<=MAX_STATE;
const own=(bytes,transfer)=>transfer?structuredClone(bytes,{transfer:[bytes]}):bytes.slice(0);
const unsupported=()=>Error('Only the exact Fairy v057 or Magic v058 firmware revisions can keep a Star baby.');
const closed=()=>Error('The Star Trail was closed or the game selection changed. Nothing was imported.');
export function validateStarBabyPacket(packet,{takeOwnership=false}={}){
 const {romHash,lcdHash,state,gen}=packet??{};
 if(typeof romHash!=='string'||!digestPattern.test(romHash)||typeof lcdHash!=='string'||!digestPattern.test(lcdHash)||
    !stateBytes(state)||!Number.isInteger(gen)||gen<2||gen>65535)throw Error('Invalid Star baby transfer.');
 if(!supported(romHash))throw unsupported();
 // Received postMessage data is already separate from the sender; transferring
 // within this realm detaches any local alias without another large copy.
 return Object.freeze({romHash,lcdHash,gen,state:own(state,takeOwnership)});
}
export async function storeStarBabySlot(db,{rom,state,now=Date.now(),nonce=crypto.randomUUID(),takeOwnership=false,isCurrent=()=>false}){
 if(typeof isCurrent!=='function'||!isCurrent())throw closed();
 if(rom?.model!=='on'||typeof rom.id!=='string'||!rom.id||typeof rom.name!=='string'||
    !(rom.rom instanceof ArrayBuffer)||rom.rom.byteLength!==STAR_FLASH_BYTES||!stateBytes(state)||
    !Number.isSafeInteger(now)||now<0||typeof nonce!=='string'||!nonce.length||nonce.length>160)
  throw Error('Invalid validated Star baby slot.');
 const {rom:firmware,...source}=rom;
 if(!supported(source.hash))throw unsupported();
 const meta=structuredClone(source),id='on:'+meta.hash+':star:'+nonce;
 const cleanName=meta.name.replace(/\.[^.]+$/,'');
 const row={...meta,rom:own(firmware,takeOwnership),id,name:cleanName+' · Star baby',added:now};
 const save={id,romHash:meta.hash,model:'on',romName:row.name,state:own(state,takeOwnership),updated:now,storageRevision:nonce,
  meta:{points:0,character:''}};
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['roms','saves'],'readwrite'),roms=tx.objectStore('roms');
  let problem;
  const fail=e=>{problem=e;tx.abort();};
  const current=()=>{if(!isCurrent())throw closed();};
  const checkPending=()=>{try{current();}catch(e){fail(e);}};
  tx.oncomplete=()=>resolve(row);
  tx.onabort=()=>reject(problem??tx.error??Error('Could not create a new baby slot. The parent slot was not changed.'));
  // The verified source must still be registered in this same transaction.
  // A removed/retargeted source cannot later become a new imported game.
  const read=roms.get(meta.id);
  read.onsuccess=()=>{
   try{
    current();
    const selected=read.result;
    if(selected?.id!==meta.id||selected.model!=='on'||selected.hash!==meta.hash||
       !(selected.rom instanceof ArrayBuffer)||selected.rom.byteLength!==STAR_FLASH_BYTES)
     throw Error('The source firmware changed or was removed. Nothing was imported.');
    const registered=new Uint8Array(selected.rom);
    if(!new Uint8Array(row.rom).every((byte,i)=>byte===registered[i]))
     throw Error('The source firmware changed. Nothing was imported.');
    // add(), not put(): this transaction cannot replace an existing row.
    roms.add(row).onsuccess=checkPending;
    tx.objectStore('saves').add(save).onsuccess=checkPending;
   }catch(e){fail(e);}
  };
 });
}
