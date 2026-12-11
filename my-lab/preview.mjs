import {LabAudio} from './lab-audio.mjs';
const $=s=>document.querySelector(s);
const canvas=$('canvas'),ctx=canvas.getContext('2d'), field=$('fieldset'), status=$('#status');
let worker, generation=0, canSave=false, canUseStorage=false, requestPending=false, slots=[], storageStatus='', pendingDeletion=null;
const save=$('#save'),load=$('#load'),choices=$('#slots'),saveStatus=$('#save-status'),remove=$('#remove'),confirmPanel=$('#confirm-remove-panel');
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
const redraw=()=>{
  const previous=choices.value;
  choices.replaceChildren(...(slots.length?slots.map((x,i)=>new Option('Checkpoint '+(slots.length-i)+' · '+new Date(x.date).toLocaleString(),x.id)):[new Option('No local checkpoints','')]));
  if(slots.some(x=>x.id===previous))choices.value=previous;
  const enabled=canSave&&canUseStorage&&!requestPending&&!pendingDeletion;
  confirmPanel.hidden=!pendingDeletion;
  save.disabled=!enabled||slots.length>=3;
  choices.disabled=!enabled||!slots.length;
  load.disabled=choices.disabled;
  remove.disabled=choices.disabled;
  saveStatus.textContent=storageStatus||(slots.length>=3?'Three checkpoints are kept for this exact dump. Existing checkpoints are never replaced.':'');
};
function request(type,id=choices.value){
 if(!worker)return;
 allUp();requestPending=true;storageStatus={save:'Saving checkpoint locally…',restore:'Loading checkpoint…',deleteSave:'Removing selected checkpoint…'}[type];
 redraw();worker.postMessage({type,id});
}
save.onclick=()=>request('save');
load.onclick=()=>request('restore');
remove.onclick=()=>{
  if(remove.disabled||!choices.value)return;
  pendingDeletion=choices.value;
  $('#confirm-remove-text').textContent='Permanently remove '+choices.selectedOptions[0].textContent+'? Your running game and other checkpoints will stay as they are.';
  redraw();
  $('#cancel-remove').focus();
};
$('#cancel-remove').onclick=()=>{pendingDeletion=null;redraw();remove.focus();};
$('#confirm-remove').onclick=()=>{
  const id=pendingDeletion;
  if(!id||!slots.some(s=>s.id===id))return;
  pendingDeletion=null;
  request('deleteSave',id);
};
const held=new Map(), MIN_TAP=70;
const buttons=[...document.querySelectorAll('[data-mask]')];
const controls=()=>{
  const mask=[...held.values()].reduce((a,b)=>a|b.mask,0);
  for(const button of buttons)button.dataset.held=String(Boolean(mask&Number(button.dataset.mask)));
  worker?.postMessage({type:'input',mask});
};
function press(id,mask){
  if(held.has(id))return;
  held.set(id,{mask,since:performance.now(),timer:0});controls();
}
function release(id,min=0){
  const entry=held.get(id);
  if(!entry)return;
  clearTimeout(entry.timer);
  const wait=min-(performance.now()-entry.since);
  if(wait>0)entry.timer=setTimeout(()=>release(id),wait);
  else{held.delete(id);controls();}
}
const allUp=()=>{for(const entry of held.values())clearTimeout(entry.timer);held.clear();controls();};
const stop=()=>{
  ++generation;muteAudio();audio.close();sound.disabled=true;worker?.terminate();worker=null;
  allUp();canSave=false;canUseStorage=false;requestPending=false;slots=[];storageStatus='';pendingDeletion=null;redraw();field.disabled=true;$('#stop').disabled=true;
  ctx.clearRect(0,0,128,128);
};
$('#stop').onclick=()=>{stop();status.textContent='Game closed.';};
$('#file').onchange=async()=>{
  stop();const serial=generation;
  const file=$('#file').files?.[0];$('#file').value='';
  if(!file||file.size!==16777216){status.textContent='Choose a 16 MiB My Lab 1.0.00 image.';return;}
  try{
    const bytes=await file.arrayBuffer();if(serial!==generation)return;
    worker=new Worker(new URL('./preview-worker.mjs',import.meta.url),{type:'module'});
    $('#stop').disabled=false;
    const mine=worker;
    const fail=()=>{if(worker===mine){stop();status.textContent='Could not start this My Lab compatibility image.';}};
    mine.onerror=fail;
    mine.onmessage=({data})=>{
      if(worker!==mine)return;
      if(data.type==='error'){fail();return;}
      if(data.type==='prepare'){status.textContent='Preparing a compatibility copy locally… '+data.percent+'%';return;}
      if(data.type==='audio'){if(!document.hidden&&!requestPending)audio.frame(data);return;}
      if(data.type==='ready'){sound.disabled=false;field.disabled=false;status.textContent='Booting the local My Lab compatibility copy…';return;}
      if(data.type==='displayActive'){canSave=true;redraw();status.textContent='Local My Lab compatibility copy running.';return;}
      if(data.type==='saves'){canUseStorage=true;slots=data.slots;requestPending=false;redraw();return;}
      if(data.type==='storageUnavailable'){canUseStorage=false;requestPending=false;storageStatus='Local checkpoint storage is unavailable in this browser.';redraw();return;}
      if(data.type==='saved'){storageStatus='Checkpoint saved in this browser.';redraw();return;}
      if(data.type==='saveDeleted'){storageStatus='Selected checkpoint removed.';redraw();return;}
      if(data.type==='restored'){storageStatus='Checkpoint loaded.';redraw();return;}
      if(data.type==='saveError'){
        storageStatus={full:'Local checkpoint limit reached. Nothing was replaced.',size:'This checkpoint is too large to save locally.',invalid:'That checkpoint could not be loaded. Your current session was not replaced.',delete:'Could not remove that checkpoint. Nothing was removed.',storage:'Could not save in this browser. Nothing was replaced.'}[data.why];
        redraw();return;
      }
      if(data.type==='frame'){
        ctx.putImageData(new ImageData(new Uint8ClampedArray(data.rgba),128,128),0,0);
        mine.postMessage({type:'frameShown'});
      }
    };
    mine.postMessage({type:'open',bytes},[bytes]);
  }catch{if(serial===generation){stop();status.textContent='Could not read the local compatibility image.';}}
};
for(const button of buttons){
  const mask=Number(button.dataset.mask);
  button.onclick=e=>{if(e.detail!==0||field.disabled)return;const id=Symbol();press(id,mask);release(id,140);};
  button.onpointerdown=e=>{
    if(field.disabled||e.button!==0)return;
    try{button.setPointerCapture(e.pointerId);}catch{}
    press(e.pointerId,mask);
  };
  button.onpointerup=e=>release(e.pointerId,MIN_TAP);
  button.onpointercancel=e=>release(e.pointerId);
  button.onlostpointercapture=e=>{if(!held.get(e.pointerId)?.timer)release(e.pointerId);};
}
const key={a:1,s:2,d:4};
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(field.disabled||!key[k]||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.('input,select,textarea,[contenteditable]'))return;
  e.preventDefault();press(k,key[k]);
});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(key[k])release(k,MIN_TAP);});
window.addEventListener('blur',allUp);
document.addEventListener('visibilitychange',()=>{if(document.hidden)allUp();});
window.addEventListener('pagehide',stop);
