const MODEL_INFO=Object.freeze({
  pix:'Pix replays time away when you reopen a compatible save. You can pause catch-up without affecting play or autosaves.',
  pixparty:'Pix Party replays time away when you reopen a compatible save. You can pause catch-up without affecting play or autosaves.',
  smart:"Smart catches up after you close a game with a full clock checkpoint. Older native saves keep your pet, but cannot replay time before the first full checkpoint.",
  paradise:'Paradise replays the time you were away. Longer gaps may take longer; pause catch-up to keep your last playable save.',
  fouru:'Full clock checkpoints catch up by running 4U through your time away. Long gaps take longer. Older saves may not include a running clock.',
  on:'Meets / On replays the time away before opening. Long gaps can take a while. Star Trail is separate and does not use RTC.',
  p1:'Original P1 runs through your time away. Long gaps take longer.',
  p2:'P2 / Gen 2 runs through your time away. Long gaps take longer.',
  id:'The regular game uses native clock replay for full saves. Older flash-only saves keep their pet data but cannot recover elapsed time that was never saved.',
  idl:'The regular game uses native clock replay for full saves. Older flash-only saves keep their pet data but cannot recover elapsed time that was never saved.',
  ps:'The regular game uses native clock replay for full saves. Older flash-only saves keep their pet data but cannot recover elapsed time that was never saved.',
  fouruplus:'The regular game uses native clock replay for full saves. Older flash-only saves keep their pet data but cannot recover elapsed time that was never saved.',
  tamago:'Your Tama-Go catches up when you reopen a full checkpoint. Older battery saves keep your pet but have no clock history. Use Save now once to start tracking time away.',
  friends:'Your Tamagotchi Friends catches up when you reopen a full checkpoint. Older battery saves keep your pet but have no clock history. Use Save now once to start tracking time away.',
  pluscolor:'The regular game uses native clock replay for full saves. Older flash-only saves keep their pet data but cannot recover elapsed time that was never saved.',
});
const supported=model=>Object.prototype.hasOwnProperty.call(MODEL_INFO,model);
const key=(model,romId)=>'tama-all:pause-offline-rtc:v1:'+model+':'+romId;
const valid=(model,romId)=>supported(model)&&typeof romId==='string'&&romId.length>0&&romId.length<=256;
export function rtcInfo(model){
  if(supported(model))return {available:true,text:MODEL_INFO[model]};
  return {available:false,text:model==='pix'
      ? 'Open the separate Pix workspace for its clock options.'
      : 'Offline clock catch-up is not enabled for this device in this build.'};
}
export function isOfflineRtcPaused(model,romId){
  if(!valid(model,romId))return false;
  try{return globalThis.localStorage.getItem(key(model,romId))==='1';}catch{return false;}
}
export function setOfflineRtcPaused(model,romId,value){
  if(!valid(model,romId))return false;
  try{
    globalThis.localStorage.setItem(key(model,romId),value===true?'1':'0');
    return true;
  }catch{return false;}
}
