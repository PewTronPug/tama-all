import {LabAudio} from './lab-audio.mjs';
const $=s=>document.querySelector(s);
const canvas=$('canvas'),ctx=canvas.getContext('2d'), field=$('fieldset'), status=$('#status');
let worker, generation=0;
const sound=$('#sound'),soundStatus=$('#sound-status'),audio=new LabAudio();
function muteAudio(reason='Game sound muted.'){
  audio.mute();worker?.postMessage({type:'audioControl',enabled:false});
  sound.setAttribute('aria-pressed','false');sound.textContent='Enable game sound';soundStatus.textContent=reason;
}
sound.onclick=async()=>{
  if(!worker||sound.disabled)return;
  if(audio.on){muteAudio();return;}
  const mine=worker;
  const active=await audio.enable();
  if(worker!==mine||document.hidden){muteAudio();return;}
  if(!active){muteAudio('Could not enable sound. Tap to try again.');return;}
  sound.setAttribute('aria-pressed','true');sound.textContent='Mute game sound';
  soundStatus.textContent='Game sound enabled.';mine.postMessage({type:'audioControl',enabled:true});
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)muteAudio();});
let held=new Map();
const buttons=[...document.querySelectorAll('[data-mask]')];
const controls=()=>{
  const mask=[...held.values()].reduce((a,b)=>a|b,0);
  worker?.postMessage({type:'input',mask});
  for(const button of buttons)button.dataset.held=String(Boolean(mask&Number(button.dataset.mask)));
};
const allUp=()=>{held.clear();controls();};
const stop=()=>{
  ++generation;muteAudio();audio.close();sound.disabled=true;
 const running=worker;worker=null;
 if(running){
   const timer=setTimeout(()=>running.terminate(),400);
   running.onmessage=({data})=>{if(data?.type==='closed'){clearTimeout(timer);running.terminate();}};
   running.postMessage({type:'close'});
 }
  held.clear();controls();field.disabled=true;$('#stop').disabled=true;
  ctx.clearRect(0,0,160,128);
};
$('#stop').onclick=()=>{stop();status.textContent='Native test closed.';};
$('#file').onchange=async()=>{
  stop();const serial=generation;
  const file=$('#file').files?.[0];$('#file').value='';
  if(!file||file.size!==16777216){status.textContent='Choose a 16 MiB My Lab 1.0.00 image.';return;}
  $('#stop').disabled=false;status.textContent='Reading the dump locally…';
  try{
    const bytes=await file.arrayBuffer();
    if(serial!==generation){new Uint8Array(bytes).fill(0);return;}
    worker=new Worker(new URL('./preview-worker.mjs',import.meta.url),{type:'module'});
    $('#stop').disabled=false;
    const mine=worker;
    const fail=()=>{if(worker===mine){stop();status.textContent='Could not start this My Lab image.';}};
    mine.onerror=fail;
    mine.onmessage=({data})=>{
      if(worker!==mine)return;
      if(data.type==='error'){fail();return;}
      if(data.type==='prepare'){status.textContent='Preparing native boot locally… '+data.percent+'%';return;}
      if(data.type==='audio'){if(!document.hidden)audio.frame(data);return;}
      if(data.type==='ready'){field.disabled=false;sound.disabled=false;status.textContent='Booting the native My Lab…';return;}
      if(data.type==='displayActive'){status.textContent='Native My Lab running.';return;}
      if(data.type==='frame'){
        ctx.putImageData(new ImageData(new Uint8ClampedArray(data.rgba),160,128),0,0);
        mine.postMessage({type:'frameShown'});
      }
    };
    mine.postMessage({type:'open',bytes},[bytes]);
  }catch{if(serial===generation){stop();status.textContent='Could not read the local My Lab image.';}}
};
for(const button of buttons){
  button.onclick=e=>{if(e.detail!==0||field.disabled)return;const k=Symbol();held.set(k,Number(button.dataset.mask));controls();setTimeout(()=>{held.delete(k);controls();},140);};
  button.onpointerdown=e=>{if(field.disabled)return;try{button.setPointerCapture(e.pointerId);}catch{}held.set(e.pointerId,Number(button.dataset.mask));controls();};
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{held.delete(e.pointerId);controls();};
}
const key={a:1,s:2,d:4};
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!field.disabled&&key[k]&&!e.repeat){held.set(k,key[k]);controls();}});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(key[k]){held.delete(k);controls();}});
window.addEventListener('blur',allUp);
document.addEventListener('visibilitychange',()=>{if(document.hidden)allUp();});
window.addEventListener('pagehide',()=>{
 ++generation;muteAudio();audio.close();sound.disabled=true;worker?.terminate();worker=null;held.clear();ctx.clearRect(0,0,160,128);
});
