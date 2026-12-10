import {loadCore} from './core.mjs';
import {restoreAndReplay} from './catchup.mjs';
import {openStore} from './store.mjs';

const el=id=>document.getElementById(id);
const start=el('start'), model=el('model'),file=el('rom'),pauseCatchup=el('pauseCatchup');
const modelRoute = {id:'11',idl:'12',ps:'13',fouruplus:'14',pluscolor:'15'};
const requested = new URLSearchParams(location.search).get('model');
if (Object.hasOwn(modelRoute, requested)) model.value = modelRoute[requested];
const canvas=el('screen'),ctx=canvas.getContext('2d'),image=ctx.createImageData(128,128);
const message=text=>el('status').textContent=text;
let store, core, row=null, cursor=0, rAF=0, running=false, resuming=false, pending=null, mask=0, savedCheck=0;
let displayed=0, catchupCtl=null, rtcMode=null;
const rtcToggle=el('rtcToggle');
function renderRtcMode(){
  const paused=rtcMode?.paused===true;
  rtcToggle.textContent=paused?'Resume RTC':'Pause RTC';
  el('rtcModeStatus').textContent=paused?'Offline time paused. The game clock still runs while open.':'Closed-app clock catch-up on.';
}
rtcToggle.addEventListener('click',async()=>{
  if(!core||!running||resuming||rtcToggle.disabled)return;
  const owner=core,previous=rtcMode,paused=previous?.paused!==true;
  rtcToggle.disabled=true;
  try{
    // No save write here. A later resume accounts for skipped time atomically.
    const changed=await store.setRtcMode(core.key,paused,paused?null:Date.now(),previous);
    if(!changed)throw Error('RTC preference changed in another tab. Reopen the test.');
    if(core===owner){rtcMode=changed;renderRtcMode();}
  }catch(e){if(core===owner)message(e.message);}
  finally{rtcToggle.disabled=false;}
});
pauseCatchup.addEventListener('click',()=>{
  if(!catchupCtl||catchupCtl.signal.aborted)return;
  pauseCatchup.disabled=true;
  message('Pausing at the latest safe checkpoint…');
  catchupCtl.abort(new DOMException('Catch-up paused','AbortError'));
});
const timeLabel=stamp=>new Date(stamp).toLocaleTimeString([], {hour:'numeric',minute:'2-digit',second:'2-digit'});
function render(){
  core.draw(image.data);ctx.putImageData(image,0,0);
  const t=core.clock();
  if(t!==displayed){displayed=t;el('clock').textContent=t?new Date(t*1000).toISOString().slice(11,19):'Not set';}
}
function reportError(e){
  running=false;cancelAnimationFrame(rAF);
  message(e instanceof Error ? e.message : 'The test stopped; the prior save is unchanged.');
}
function save(manual=false){
  if(!core||resuming||pending)return pending;
  const bytes=core.capture();
  if(!bytes){if(manual)message('Set the in-game clock or release the buttons, then try saving again.');return null;}
  const stamp=cursor;
  pending=store.put(core.key,row,stamp,bytes).then(next=>{
    if(!next)throw Error('Another tab changed this test save. Close the extra tab and reopen the test.');
    row=next;el('saved').textContent=timeLabel(stamp);
    if(manual)message('Test checkpoint saved locally.');
  }).catch(reportError).finally(()=>pending=null);
  return pending;
}
async function resume(open,initial){
  let pristine=initial;
  const nextCore=()=>{if(!pristine)return open();const c=pristine;pristine=null;return c;};
  const baseStamp=row.stamp;
  const ctl=new AbortController();catchupCtl=ctl;
  resuming=true;el('save').disabled=true;
  if(!rtcMode?.paused&&Date.now()>Math.max(baseStamp,rtcMode?.ignoreThrough??0)){
    pauseCatchup.hidden=false;pauseCatchup.disabled=false;pauseCatchup.focus({preventScroll:true});
  }
  try{
    const target=Date.now();
    if(rtcMode?.paused){
      if(target<row.stamp)throw Error('The phone clock moved backwards. The test save is unchanged.');
      initial.restore(row.bytes);
      if(target>row.stamp){
        const updated=await store.put(core.key,row,target,row.bytes,{modeRev:rtcMode.rev,signal:ctl.signal});
        if(!updated)throw Error('Another tab changed this test save or RTC preference. Reopen the test.');
        row=updated;
      }
      core=initial;cursor=target;el('saved').textContent=timeLabel(cursor);
      message('Offline time skipped. Your game clock runs while open.');
      return;
    }
    let lastReport=-Infinity;
    const resumed=await restoreAndReplay({open:nextCore,store,base:row,key:core.key,end:target,
      live:()=>!document.hidden,pauseSignal:ctl.signal,latestTarget:()=>Date.now(),ignoreThrough:rtcMode?.ignoreThrough,modeRev:rtcMode?.rev??null,
      progress:(n,all)=>{
        const now=performance.now();
        if(now-lastReport<750)return;
        lastReport=now;
        const fmt=ms=>ms>=3600000?(ms/3600000).toFixed(2)+' h':Math.floor(ms/1000)+' s';
        message('Catching up '+fmt(n)+' of '+fmt(all)+'…');
      }});
    ({core,cursor,row}=resumed);
    el('saved').textContent=timeLabel(cursor);
    const elapsed=cursor-Math.max(baseStamp,Math.min(target,rtcMode?.ignoreThrough??baseStamp));
    message(elapsed ? 'Caught up '+(elapsed/1000).toFixed(1)+' seconds.' : 'Test game running.');
  }finally{catchupCtl=null;pauseCatchup.hidden=true;pauseCatchup.disabled=true;resuming=false;el('save').disabled=false;}
}
function loop(){
  if(!running||document.hidden)return;
  try{
    const target=Date.now();
    if(target<cursor-1000||target-cursor>30000){running=false;message('Time jumped while this tab was open. Reopen this test with the same ROM.');return;}
    const deadline=performance.now()+9;
    while(cursor<target&&performance.now()<deadline){
      const ms=Math.min(8,target-cursor);core.tick(ms*1000);cursor+=ms;
    }
    render();
    if(target-savedCheck>=2500){savedCheck=target;save();}
    rAF=requestAnimationFrame(loop);
  }catch(e){reportError(e);}
}
start.addEventListener('click',async()=>{
  const selected=file.files?.[0];
  if(!selected){message('Choose the ROM for the selected model first.');return;}
  start.disabled=true;model.disabled=true;file.disabled=true;
  el('game').hidden=true;row=null;cursor=0;displayed=0;mask=0;el('clock').textContent='Not set';el('saved').textContent='Not yet';
  message('Opening firmware locally…');
  try{
    store??=await openStore();
    if(pending)await pending;
    const id=Number(model.value), rom=new Uint8Array(await selected.arrayBuffer());
    const open=()=>loadCore(id,rom);
    core=await open();
    [row,rtcMode]=await Promise.all([store.get(core.key),store.getRtcMode(core.key)]);
    renderRtcMode();el('rtcInfo').open=false;
    if(row){
      el('saved').textContent=timeLabel(row.stamp);
      await resume(open,core);
    }else{cursor=Date.now();message('Fresh test slot. Set the in-game clock and wait for an autosave.');}
    if(document.hidden)throw Error('Safari hid this page during launch. Reopen the test to continue.');
    el('game').hidden=false;running=true;loop();
    if(row)el('save').focus({preventScroll:true});
  }catch(e){
    const paused=e?.name==='AbortError'&&e.message==='Catch-up paused';
    if(paused)message('Catch-up paused. Your last playable save is unchanged. Launch again with the same selected file to continue.');
    else reportError(e);
    core=null;start.disabled=false;model.disabled=false;file.disabled=false;
    if(paused)start.focus({preventScroll:true});
  }
});
el('save').addEventListener('click',()=>{if(running)save(true);});
function input(bit,on){if(!core||!running)return;mask=on?mask|bit:mask&~bit;core.input(mask);}
for(const b of document.querySelectorAll('[data-key]')){
  const key=Number(b.dataset.key);
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input(key,true);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>input(key,false));
  b.addEventListener('click',e=>{if(e.detail===0){input(key,true);setTimeout(()=>input(key,false),100);}});
}
const keyMap={a:1,b:2,c:4};
for(const event of ['keydown','keyup'])window.addEventListener(event,e=>{
  const key=keyMap[e.key.toLowerCase()];if(!key||e.target.closest?.('input,select,button')||!running)return;
  e.preventDefault();input(key,event==='keydown');
});
function suspend(){
  if(!running)return;
  core.input(0);mask=0;
  save();running=false;cancelAnimationFrame(rAF);
  message('Test paused. Reopen the page and pick the same ROM to check catch-up.');
  start.disabled=false;model.disabled=false;file.disabled=false;
}
const hide=()=>{catchupCtl?.abort(new DOMException('Clock test interrupted. Reopen to continue.','AbortError'));suspend();};
addEventListener('pagehide',hide);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();});
