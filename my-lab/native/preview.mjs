import {createPlayObserver,adultPlayAllowed,bindSocialPrivacyEvents} from '../../social/play-observer.mjs';
import {createFramePreview} from '../../pearl-last-frame.mjs?v=crisp15';
import {LabAudio} from './lab-audio.mjs?v=audio-reopen-v1';
import {permittedKidRom,rememberAdultLabFile} from '../../kids/kid-store.mjs';
import {mountKidPlayer} from '../../kids/player.mjs';
const KID=window.TamaKidsRoute?.play;
const labSocial=adultPlayAllowed()?createPlayObserver({permitted:adultPlayAllowed}):null;
const unbindLabSocialPrivacy=bindSocialPrivacyEvents(labSocial);
function resetLabSocial(){labSocial?.reset();void labSocial?.flush();}
const pearlFramePreview=createFramePreview(!KID&&!window.TamaKidsRoute?.locked);
if(window.TamaKidsRoute?.redirect)throw Error('Kids Mode route redirected.');
const embeddedLab=window.parent!==window && new URL(location.href).searchParams.get('embedded')==='1';
if (embeddedLab)
  document.documentElement.classList.add('embedded-lab');

const $=s=>document.querySelector(s);
const canvas=$('canvas'),ctx=canvas.getContext('2d'), field=$('fieldset'), status=$('#status');
let exitRequestId=0;
let worker, generation=0, closeBarrier=Promise.resolve(false), leavingAfterSave=false, workerStarted=false;
const saveLeave=$('#save-leave'), compatibilityLink=$('#compatibility-link'), saveFeedback=$('#save-leave-feedback');
const uartPanel=$('#uart-diagnostic'),uartButton=$('#uart-read'),uartOutput=$('#uart-result'),uartStatus=$('#uart-status');
let uartRequest=0,uartTimer=0;
function resetUartDiagnostic(){
 clearTimeout(uartTimer);uartRequest++;uartButton.disabled=true;uartOutput.value='';uartOutput.hidden=true;uartStatus.textContent='';
}
if(!KID&&!window.TamaKidsRoute?.locked)uartPanel.hidden=false;
uartButton.onclick=()=>{
 if(KID||!worker||saveLeave.disabled||leavingAfterSave||document.hidden)return;
 const mine=worker,id=++uartRequest;clearTimeout(uartTimer);uartButton.disabled=true;uartOutput.hidden=true;uartOutput.value='';
 uartStatus.textContent='Reading native clock without sending link data…';
 uartTimer=setTimeout(()=>{if(worker===mine&&uartRequest===id){uartRequest++;uartButton.disabled=false;uartStatus.textContent='Link diagnostic timed out.';}},2500);
 mine.postMessage({type:'uartDiagnostics',id});
};
const volume=$('#sound-volume'),volumeLabel=$('#sound-volume-label');
const sound=$('#sound'),soundStatus=$('#sound-status'),audio=new LabAudio();
volume.addEventListener('input',()=>{
  audio.setVolume(volume.valueAsNumber/100);
  volumeLabel.textContent=`${volume.value}%`;
});
let enablingSound=false,kidSoundSync;
function muteAudio(reason='Game sound muted.'){
  audio.mute();worker?.postMessage({type:'audioControl',enabled:false});
  sound.setAttribute('aria-pressed','false');sound.textContent='Enable game sound';soundStatus.textContent=reason;kidSoundSync?.();
}
async function enableLabSound(){
  if(!worker||sound.disabled||(!KID&&enablingSound))return false;
  const mine=worker;
  enablingSound=true;
  const attempt=audio.enable();
  if(kidSoundSync)audio.ctx?.addEventListener('statechange',kidSoundSync);
  const active=await attempt;
  if(worker!==mine)return;
  enablingSound=false;
  if(document.hidden){muteAudio();return false;}
  if(!active){if(!KID)muteAudio('Could not enable sound. Tap to try again.');return false;}
  sound.setAttribute('aria-pressed','true');sound.textContent='Mute game sound';
  soundStatus.textContent='Game sound enabled.';mine.postMessage({type:'audioControl',enabled:true});
  return true;
}
sound.onclick=()=>{if(audio.on){muteAudio();return;}return enableLabSound();};

const held=new Map(), MIN_TAP=70;
const buttons=[...document.querySelectorAll('[data-mask]')];
const controls=()=>{
  const mask=[...held.values()].reduce((a,b)=>a|b.mask,0);
  worker?.postMessage({type:'input',mask});
  for(const button of buttons)button.dataset.held=String(Boolean(mask&Number(button.dataset.mask)));
};
const press=(id,mask)=>{
  const old=held.get(id);
  if(old&&!old.timer)return;
  if(old)clearTimeout(old.timer);
  held.set(id,{mask,downAt:performance.now(),timer:0});controls();
};
const release=(id,minimum=0)=>{
  const entry=held.get(id);if(!entry)return;
  clearTimeout(entry.timer);
  const left=minimum-(performance.now()-entry.downAt);
  if(left>0)entry.timer=setTimeout(()=>release(id),left);
  else{held.delete(id);controls();}
};
const allUp=()=>{for(const entry of held.values())clearTimeout(entry.timer);held.clear();controls();};
const labFullscreenButton=$('#lab-fullscreen'),labStage=$('.play'),labScreen=$('.screen-frame');
let labFullscreen=false,labFullscreenScroll=0;
function fitLabFullscreen(){
 if(!labFullscreen)return;
 const r=labScreen.getBoundingClientRect(),scale=Math.min(r.width/160,r.height/128);
 canvas.style.setProperty('--lab-lcd-w',Math.max(0,160*scale)+'px');canvas.style.setProperty('--lab-lcd-h',Math.max(0,128*scale)+'px');
}
const labFullscreenObserver=typeof ResizeObserver==='function'?new ResizeObserver(fitLabFullscreen):null;
function setLabFullscreen(value){
 if(KID)return;
 if(value===labFullscreen)return;
 allUp();
 if(value)labFullscreenScroll=window.scrollY;
 labFullscreen=value;document.documentElement.classList.toggle('lab-local-fullscreen',value);
 labFullscreenButton.setAttribute('aria-pressed',String(value));labFullscreenButton.setAttribute('aria-label',value?'Exit fullscreen':'Fullscreen');labFullscreenButton.title=value?'Exit fullscreen':'Fullscreen';labFullscreenButton.textContent=value?'×':'⛶';
 if(embeddedLab)window.parent.postMessage({type:'tama-lab-fullscreen',active:value},location.origin);
 if(value){labFullscreenObserver?.observe(labScreen);fitLabFullscreen();requestAnimationFrame(fitLabFullscreen);setTimeout(fitLabFullscreen,150);}
 else{labFullscreenObserver?.disconnect();canvas.style.removeProperty('--lab-lcd-w');canvas.style.removeProperty('--lab-lcd-h');window.scrollTo(0,labFullscreenScroll);}
}
labFullscreenButton.hidden=Boolean(KID);
labFullscreenButton.onclick=()=>setLabFullscreen(!labFullscreen);
window.addEventListener('resize',()=>{fitLabFullscreen();requestAnimationFrame(fitLabFullscreen);});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&labFullscreen){setLabFullscreen(false);e.preventDefault();}});


const stop=()=>{
  resetLabSocial();pearlFramePreview.leave();resetUartDiagnostic();
  ++generation;enablingSound=false;muteAudio();audio.close();sound.disabled=true;volume.disabled=true;
 const running=worker;worker=null;
 let settled=closeBarrier;
 if(running)settled=new Promise(resolve=>{
   const done=(durable=false)=>{clearTimeout(timer);running.terminate();resolve(durable===true);};
   const timer=setTimeout(done,1500);
   running.onmessage=({data})=>{if(data?.type==='closed')done(data.durable);};
   running.onerror=done;
   running.postMessage({type:'close'});
 });
  closeBarrier=settled;
  allUp();field.disabled=true;$('#stop').disabled=true;saveLeave.disabled=true;$('#file').disabled=false;
  ctx.clearRect(0,0,160,128);
  return settled;
};
compatibilityLink.addEventListener('click',event=>{
  if(leavingAfterSave)event.preventDefault();
});
const reportExit=ok=>window.parent.postMessage({type:"tama-lab-exit-result",ok},location.origin);
function prepareExit(running){
  const id=++exitRequestId;
  return new Promise(resolve=>{
    const done=durable=>{
      clearTimeout(timer);
      running.removeEventListener('message',onMessage);
      running.removeEventListener('error',onError);
      if(!durable)running.postMessage({type:'cancelExit',id});
      resolve(durable);
    };
    const onMessage=({data})=>{if(data?.type==='exitPrepared'&&data.id===id)done(data.durable===true);};
    const onError=()=>done(false);
    const timer=setTimeout(onError,2800);
    running.addEventListener('message',onMessage);
    running.addEventListener('error',onError);
    running.postMessage({type:'prepareExit',id});
  });
}
async function leaveLab(fromShell=false,closeOnly=false){
  if(leavingAfterSave)return;
  if(!worker){
    if(fromShell && embeddedLab) reportExit(await closeBarrier || !workerStarted);
    return;
  }
  leavingAfterSave=true;resetLabSocial();resetUartDiagnostic();
  const fileInput=$('#file'), stopButton=$('#stop'), running=worker;
  const locked=[fileInput,stopButton,saveLeave,field,sound,volume];
  const disabled=locked.map(control=>control.disabled);
  locked.forEach(control=>{control.disabled=true;});
  allUp();
  saveFeedback.textContent='Saving your latest progress before leaving…';
  const durable=await prepareExit(running);
  if(durable&&worker===running){
    pearlFramePreview.leave();
    // Only tear down after the worker has durably saved its frozen frame.
    ++generation;enablingSound=false;muteAudio();audio.close();
    worker=null;running.terminate();closeBarrier=Promise.resolve(true);
    ctx.clearRect(0,0,160,128);
    if(closeOnly){leavingAfterSave=false;fileInput.disabled=false;
      saveFeedback.textContent='Game closed. Your progress is saved.';
      status.textContent='Game closed.';return;}
    if(embeddedLab)reportExit(true);else location.assign(compatibilityLink.href);
    return;
  }
  if(embeddedLab)reportExit(false);
  leavingAfterSave=false;
  if(worker===running){locked.forEach((control,index)=>{control.disabled=disabled[index];});if(!KID&&!saveLeave.disabled)uartButton.disabled=false;}
  else fileInput.disabled=false;
  saveFeedback.textContent=worker===running
    ?'Could not confirm the latest save. Your game is still open. Try saving again before leaving.'
    :'Could not confirm the latest save. Choose the same local image to resume the last saved checkpoint.';
  saveFeedback.focus();
}
saveLeave.onclick=()=>void leaveLab();
$('#stop').onclick=()=>{
  if(saveLeave.disabled){stop();status.textContent='Game closed.';}
  else void leaveLab(false,true);
};
if(embeddedLab)window.addEventListener('message', event=>{
  if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='tama-lab-request-exit')return;
  void leaveLab(true);
});
async function openFile(file){
  saveFeedback.textContent='';
  const closed=stop(), serial=generation;
  $('#save-status').textContent='Progress stays in this browser. Use the same image to resume.';
  $('#file').value='';
  if(!file||(file.size??file.byteLength)!==16777216){status.textContent='Choose a 16 MiB My Lab 1.0.00 image.';return;}
  $('#stop').disabled=false;status.textContent='Reading the dump locally…';
  try{
    await closed;
    if(serial!==generation)return;
    const bytes=file instanceof ArrayBuffer?file.slice(0):await file.arrayBuffer();
    if(serial!==generation){new Uint8Array(bytes).fill(0);return;}
    worker=new Worker(new URL('./preview-worker.mjs?v=preserve-live-save-v3-appdata-identity',import.meta.url),{type:'module'});
    workerStarted=true;
    $('#stop').disabled=false;
    const mine=worker;
    let remembered=false;
    const fail=()=>{if(worker===mine){stop();status.textContent='Could not start this My Lab image.';}};
    mine.onerror=fail;
    mine.onmessage=({data})=>{
      if(worker!==mine)return;
      if(data.type==='uartDiagnosticsResult'){
        if(KID||data.id!==uartRequest||leavingAfterSave||document.hidden)return;
        clearTimeout(uartTimer);uartButton.disabled=false;
        if(data.error){uartStatus.textContent=data.error;return;}
        uartOutput.value=JSON.stringify(data.diagnostic,null,2);uartOutput.hidden=false;
        uartStatus.textContent='Guest clock observed. Native UART state is unavailable; no item or invitation was sent.';return;
      }
      if(data.type==='error'){fail();return;}
      if(data.type==='prepare'){status.textContent='Preparing native boot locally… '+data.percent+'%';return;}
      if(data.type==='audio'){if(!document.hidden)audio.frame(data);return;}
      if(data.type==='nativeSave'){
        $('#save-status').textContent=({saved:'Game progress saved on this browser.',unavailable:'Local saving is unavailable. Previous progress was not changed.',restored:'Game progress found. Choose Continue.',blocked:'Could not save new progress. Close another My Lab tab or check browser storage.'})[data.status]??'';
        return;
      }
      if(data.type==='ready'){field.disabled=false;sound.disabled=false;volume.disabled=false;status.textContent='Booting the native My Lab…';return;}
      if(data.type==='displayActive'){
        if(embeddedLab)window.parent.postMessage({type:'tama-lab-rom-loaded'},location.origin);
        $('#file').disabled=true;saveLeave.disabled=false;if(!KID&&!window.TamaKidsRoute?.locked)uartButton.disabled=false;status.textContent='Native My Lab running.';
        if(!KID&&!remembered&&file instanceof File){
          remembered=true;
          void rememberAdultLabFile(file,()=>worker===mine&&generation===serial).catch(()=>{
            if(worker===mine)$('#save-status').textContent='My Lab is running, but the browser could not keep this ROM for Kids Mode.';
          });
        }
        return;
      }
      if(data.type==='frame'){
        ctx.putImageData(new ImageData(new Uint8ClampedArray(data.rgba),160,128),0,0);
        if(saveLeave.disabled===false)pearlFramePreview.mark('mylab',canvas);
        try{labSocial?.step({session:mine,model:'mylab',slot:'mylab-workspace',slotLabel:'My Lab local workspace',edition:'My Lab 1.0.00',active:worker===mine&&!saveLeave.disabled&&!document.hidden&&!leavingAfterSave,canvas});}catch{/* Optional profile telemetry cannot interrupt the native worker. */}
        mine.postMessage({type:'frameShown'});
      }
    };
    mine.postMessage({type:'open',bytes,profile:KID?.profile},[bytes]);
    if(document.hidden)mine.postMessage({type:'lifecycle',suspended:true});
  }catch{if(serial===generation){stop();status.textContent='Could not read the local My Lab image.';}}
}
$('#file').onchange=()=>openFile($('#file').files?.[0]);
for(const button of buttons){
  const mask=Number(button.dataset.mask);
  button.onclick=e=>{if(e.detail!==0||field.disabled)return;const id=Symbol();press(id,mask);release(id,MIN_TAP);};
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
function pauseForBackground(){
  resetLabSocial();if(worker)worker.postMessage({type:'lifecycle',suspended:true});
  allUp();muteAudio('Game sound paused. Tap Enable game sound after returning.');
}
function returnToForeground(){
  worker?.postMessage({type:'lifecycle',suspended:false});
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){resetUartDiagnostic();pauseForBackground();}
  else {returnToForeground();if(!KID&&worker&&!saveLeave.disabled&&!leavingAfterSave)uartButton.disabled=false;}
});
window.addEventListener('pagehide',event=>{
  resetLabSocial();if(event.persisted){resetUartDiagnostic();pauseForBackground();return;}
  unbindLabSocialPrivacy();
  resetUartDiagnostic();const wasRunning=!!worker;
  ++generation;enablingSound=false;muteAudio();audio.close();sound.disabled=true;volume.disabled=true;
  const leaving=worker;worker=null;leaving?.postMessage({type:'close'});allUp();field.disabled=true;$('#stop').disabled=true;saveLeave.disabled=true;ctx.clearRect(0,0,160,128);
  if(wasRunning)status.textContent='My Lab closed. Choose the same local image to resume saved progress.';
});
window.addEventListener('pageshow',event=>{
  if(event.persisted&&!document.hidden){returnToForeground();if(!KID&&worker&&!saveLeave.disabled&&!leavingAfterSave)uartButton.disabled=false;}
});

if(KID){
 const home=new URL('kids/',window.TamaKidsRoute.base);
 if(KID.sound)audio.setVolume(.20);
 const shell=mountKidPlayer(KID,{host:$('main'),statusTarget:status,canvas,home,enableSound:enableLabSound,soundReady:()=>audio.on&&audio.ctx?.state==='running',getActive:()=>Boolean(worker),
   ready:()=>!saveLeave.disabled,save:async()=>{allUp();return worker&&await prepareExit(worker);}});
 kidSoundSync=shell.syncSound;
 shell.show('Opening My Lab…');
 void permittedKidRom(KID.profile,KID.id,KID.model).then(row=>{
  if(!row)throw Error('Ask a parent to add My Lab.');
  return openFile(row.rom);
 }).catch(error=>shell.show(error.message));
}
