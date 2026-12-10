const MODEL_INFO=Object.freeze({
  paradise:'Paradise can catch up for up to six minutes by running the emulated device through the time you were away.',
  fouru:'Full clock checkpoints can catch up for up to 24 hours. Older saves may not include a running clock.',
  on:'Meets / On can catch up for up to 90 seconds. Star Trial is separate and does not use RTC.',
  p1:'Original P1 can catch up for up to 35 minutes.',
  p2:'P2 / Gen 2 can catch up for up to 35 minutes.',
});
const supported=model=>Object.prototype.hasOwnProperty.call(MODEL_INFO,model);
const key=(model,romId)=>'tama-all:pause-offline-rtc:v1:'+model+':'+romId;
const valid=(model,romId)=>supported(model)&&typeof romId==='string'&&romId.length>0&&romId.length<=256;
export function rtcInfo(model){
  if(supported(model))return {available:true,text:MODEL_INFO[model]};
  return {available:false,text:model==='smart'
    ? 'This emulator cannot run yet. Offline clock catch-up is unavailable.'
    : model==='pix'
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
