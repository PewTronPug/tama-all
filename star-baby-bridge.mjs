export const STAR_FLASH_BYTES=8_388_608;
export const STAR_FRAME_BYTES=65_536;
const MAX_STATE=41_943_040;
const digestPattern=/^[0-9a-f]{64}$/;
export const digestHex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export function validateStarBabyPacket(packet){
 if(typeof packet?.romHash!=='string'||!digestPattern.test(packet.romHash)||
    typeof packet?.lcdHash!=='string'||!digestPattern.test(packet.lcdHash)||
    !(packet?.state instanceof ArrayBuffer)||packet.state.byteLength<=STAR_FLASH_BYTES||packet.state.byteLength>MAX_STATE||
    !Number.isInteger(packet.gen)||packet.gen<2||packet.gen>65535)throw Error('Invalid Star baby transfer.');
 return packet;
}
export function storeStarBabySlot(db,{rom,state,now=Date.now(),nonce=crypto.randomUUID()}){
 return new Promise((resolve,reject)=>{
  if(rom?.model!=='on'||!digestPattern.test(rom.hash)||!(rom.rom instanceof ArrayBuffer)||rom.rom.byteLength!==STAR_FLASH_BYTES||
     !(state instanceof ArrayBuffer)||state.byteLength<=STAR_FLASH_BYTES||state.byteLength>MAX_STATE)
   return reject(Error('Invalid validated Star baby slot.'));
  const id='on:'+rom.hash+':star:'+nonce;
  const cleanName=rom.name.replace(/\.[^.]+$/,'');
  const row={...rom,id,name:cleanName+' · Star baby',added:now};
  const save={id,romHash:rom.hash,model:'on',romName:row.name,state,updated:now,storageRevision:nonce,
   meta:{points:0,character:''}};
  const tx=db.transaction(['roms','saves'],'readwrite');
  tx.oncomplete=()=>resolve(row);
  tx.onabort=()=>reject(tx.error??Error('Could not create a new baby slot. The parent slot was not changed.'));
  try{
   // add(), not put(): this transaction cannot replace an existing row.
   tx.objectStore('roms').add(row);
   tx.objectStore('saves').add(save);
  }catch(e){tx.abort();reject(e);}
 });
}
