// Local Smart RTC integration candidate. Not intended for distribution without stock/browser verification.
import {smartCanvas,smartPcm} from './browser-av.mjs';
import {smartDisplayWait} from './display-wait.mjs';
export function localSmartPlayer({canvas,context,destination,onFrame,onError,onDisplayWait=()=>{},onSaveStatus=()=>{},onRTC=()=>{},owns=()=>true,offlinePaused=()=>false}){
  const worker=new Worker(new URL('./smart-rtc-worker.mjs?v=smart-rtc-808247c6',import.meta.url),{type:'module'});
  const output=smartCanvas(canvas);
  const display=smartDisplayWait(onDisplayWait);
  const audio=context&&destination?smartPcm(context,destination):null;
  let pending,id=0,gen=0,scheduled=0,disposed=false,playing=false,mask=0,prev=0,debt=0,epoch=0,lastInput=0,speed=1;
  const changes=[];
  let lastCheckpoint=0, awaySave=null, manualTask=null, transitioning=false, returning=false, skipOffline=false;
  function send(m,transfer=[]){
    if(disposed||pending)return Promise.reject(Error('Smart worker unavailable'));
    return new Promise((resolve,reject)=>{
      const key=id++;
      const t=setTimeout(()=>{pending=null;reject(Error('Smart worker timed out'));},20000);
      pending={key,resolve,reject,t};
      worker.postMessage({id:key,...m},transfer);
    });
  }
  function settle(m){
    const p=pending;if(!p||p.key!==m.id)return;
    pending=null;clearTimeout(p.t);
    if(m.error)p.reject(Error(m.error));else p.resolve(m);
  }
  worker.onmessage=({data})=>settle(data);
  worker.onerror=()=>{if(pending)settle({id:pending.key,error:'Smart worker stopped'});};
  async function tick(now){
    scheduled=0;if(!playing||disposed||document.hidden||transitioning)return;
    const current=epoch;
    // Keep a bounded backlog at 2× rather than discarding it when a
    // Worker round trip takes more than 25 ms. Each request still runs
    // no more than 50 ms of real guest instructions.
    if(prev)debt=Math.min(speed===2?150_000:50_000,debt+Math.floor((now-prev)*1000*speed));
    prev=now;
    try{
      if(debt>=1_000){
        const us=Math.min(debt,50_000);debt-=us;
        if(changes.length)mask=changes.shift();
        const m=await send({op:'step',generation:gen,us,mask,muteTransfer:speed!==1});
        if(!disposed&&playing&&!document.hidden&&epoch===current){
          if(m.norSaveError)onSaveStatus(false);
          else if(m.savedNor)onSaveStatus(true);
          if(m.frame){output.present(m.sequence,m.frame);display.frame(m.frame,m.displayBusy);onFrame(m.cycles);}
          if(audio&&speed===1&&m.pcm?.length)audio.push(m.pcm);
          if(now-lastCheckpoint>=4000||(m.nativeDirty&&now-lastCheckpoint>=500)){
            lastCheckpoint=now;
            try{await send({op:'checkpoint',wallMs:Date.now()});onSaveStatus(true);}
            catch(e){onSaveStatus(false,e);}
          }
        }
      }
    }catch(e){if(!disposed)onError(e);return;}
    if(!disposed&&playing&&!document.hidden&&!scheduled)schedule();
  }
  function schedule(){
    if(scheduled||pending||transitioning)return;
    if(debt>=1000||(prev&&performance.now()-prev>=17.5)){
      const turn=epoch;
      scheduled=-1;
      queueMicrotask(()=>{
        if(scheduled!==-1)return;
        if(turn!==epoch){scheduled=0;if(!disposed&&playing&&!document.hidden)schedule();return;}
        tick(performance.now());
      });
    }else scheduled=requestAnimationFrame(tick);
  }
  function clearInput(){changes.length=0;mask=lastInput=0;}
  function pause(){clearInput();display.reset();playing=false;epoch++;cancelAnimationFrame(scheduled);scheduled=0;prev=debt=mask=0;audio?.clear();}
  async function finishAway(r){
    const total=r.pendingMs;
    let batchMs=1000, cheapStreak=0;
    while(r.pendingMs>0){
      if(!owns()||disposed)throw Error('Smart catch-up interrupted; last checkpoint kept');
      if(skipOffline){
        r=await send({op:'beginAway',wallMs:Date.now(),pauseOffline:true});
        break;
      }
      onRTC({done:total-r.pendingMs,total});
      const limit=Math.min(batchMs,r.pendingMs), started=performance.now();
      r=await send({op:'replay',limit,omitFrame:true});
      const elapsed=performance.now()-started, actual=r.executedMs;
      // This predicts host checkpoint cost, not guest sleep or activity.
      if(limit>=8000&&actual===limit&&elapsed<=150)cheapStreak++;else cheapStreak=0;
      const wallBudget=cheapStreak>=2?600:650, cap=cheapStreak>=2?64000:8000;
      const next=Math.floor(actual*((wallBudget/Math.max(1,elapsed))*.8)/1000)*1000;
      batchMs=Math.max(1000,Math.min(cap,batchMs*2,next));
    }
    skipOffline=false;onRTC(null);
  }
  function waitIdle(){
    return new Promise((resolve,reject)=>{
      const deadline=performance.now()+21000;
      const check=()=>{if(disposed){resolve(false);return;}if(!pending){resolve(true);return;}if(performance.now()>deadline){reject(Error('Smart save timed out'));return;}setTimeout(check,25);};
      check();
    });
  }
  function localCommand(op,slot){
    if(disposed||transitioning||manualTask)return Promise.reject(Error('Wait for Smart to finish the current save'));
    const resumeAfter=playing;pause();
    manualTask=(async()=>{
      try{
        if(!await waitIdle())throw Error('Smart session closed');
        const r=await send({op,slot,wallMs:Date.now()});
        if(op!=='slots'){lastCheckpoint=performance.now();onSaveStatus(true);}
        if(r.frame){output.present(r.sequence,r.frame);onFrame(r.cycles);}
        return r;
      }catch(e){if(op!=='slots')onSaveStatus(false,e);throw e;}
      finally{
        manualTask=null;
        if(resumeAfter&&!disposed&&!transitioning&&!document.hidden){playing=true;schedule();}
      }
    })();
    return manualTask;
  }
  return {
    async open(image,romHash){
      const r=await send({op:'open',image,romHash,wallMs:Date.now(),pauseOffline:offlinePaused()},[image]);
      await finishAway(r);gen=1;lastCheckpoint=performance.now();
      return {usedNativeFallback:r.usedNativeFallback===true};
    },
    skipAway(){skipOffline=true;},
    slots:()=>localCommand('slots'),
    saveGame:()=>localCommand('checkpoint'),
    saveState:()=>localCommand('saveManual'),
    loadState:(slot)=>localCommand('loadManual',slot),
    suspendForAway(){
      if(transitioning&&awaySave)return awaySave;
      pause();transitioning=true;
      awaySave=(async()=>{try{if(manualTask)await manualTask.catch(()=>{});if(!(await waitIdle()))return false;await send({op:'checkpoint',wallMs:Date.now()});onSaveStatus(true);return true;}
      catch(e){onSaveStatus(false,e);return false;}})();
      return awaySave;
    },
    async returnFromAway(resumeAfter=true){
      if(disposed||!gen||returning||!awaySave)return;
      returning=true;
      try{
        if(await awaySave){await finishAway(await send({op:'beginAway',wallMs:Date.now(),pauseOffline:offlinePaused()}));}
        transitioning=false;playing=resumeAfter;awaySave=null;if(playing)schedule();
      }catch(e){transitioning=false;onError(e);}
      finally{returning=false;}
    },
    resume(){if(!disposed&&gen&&!transitioning){playing=true;schedule();}},
    pause,
    setSpeed(value){
      if(value!==1&&value!==2)throw RangeError('Unsupported Smart speed');
      if(value===speed)return;
      speed=value;epoch++;prev=debt=0;display.reset();audio?.clear();
    },
    input(value){
      const next=value&31;
      if(!playing||next===lastInput)return;
      lastInput=next;display.input(next);
      if(changes.length>=16)changes.splice(0,changes.length);
      changes.push(next);
    },
    clearInput,
    close(){if(disposed)return;pause();disposed=true;if(pending)settle({id:pending.key,error:'Smart session closed'});worker.terminate();}
  };
}
