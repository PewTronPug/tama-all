// Local Smart RTC integration candidate. Not intended for distribution without stock/browser verification.
import {smartCanvas,smartPcm} from './browser-av.mjs';
import {smartDisplayWait} from './display-wait.mjs';
export function localSmartPlayer({canvas,context,destination,onFrame,onError,onActivityBoundary=()=>{},onDisplayWait=()=>{},onSaveStatus=()=>{},onRTC=()=>{},owns=()=>true,offlinePaused=()=>false}){
  const worker=new Worker(new URL('./smart-rtc-worker.mjs?v=smart-rtc-808247c6-card-read-1-native-generation',import.meta.url),{type:'module'});
  const output=smartCanvas(canvas);
  const display=smartDisplayWait(onDisplayWait);
  const audio=context&&destination?smartPcm(context,destination):null;
  let pending,id=0,gen=0,scheduled=0,disposed=false,playing=false,mask=0,prev=0,debt=0,epoch=0,lastInput=0,speed=1;
  const changes=[];
  let lastCheckpoint=0, awaySave=null, manualTask=null, resumeAfterManual=false, transitioning=false, returning=false, skipOffline=false;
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
    scheduled=0;if(!playing||disposed||document.hidden||transitioning||!owns())return;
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
        if(!disposed&&playing&&!document.hidden&&epoch===current&&owns()){
          if(m.norSaveError)onSaveStatus(false);
          else if(m.savedNor)onSaveStatus(true);
          if(m.frame){const painted=output.present(m.sequence,m.frame);display.frame(m.frame,m.displayBusy);onFrame(m.cycles,painted?'live-step':'duplicate');}
          if(audio&&speed===1&&m.pcm?.length)audio.push(m.pcm);
          if(owns()&&(now-lastCheckpoint>=4000||(m.nativeDirty&&now-lastCheckpoint>=500))){
            lastCheckpoint=now;
            try{await send({op:'checkpoint',wallMs:Date.now()});if(!disposed&&owns())onSaveStatus(true);}
            catch(e){if(!disposed&&owns())onSaveStatus(false,e);}
          }
        }
      }
    }catch(e){if(!disposed&&owns())onError(e);return;}
    if(!disposed&&playing&&!document.hidden&&!scheduled&&owns())schedule();
  }
  function schedule(){
    if(scheduled||pending||transitioning||!owns())return;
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
  function pause(){try{onActivityBoundary();}catch{/* Profile telemetry cannot interrupt native play. */}resumeAfterManual=false;clearInput();display.reset();playing=false;epoch++;cancelAnimationFrame(scheduled);scheduled=0;prev=debt=mask=0;audio?.clear();}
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
    if(disposed||transitioning||manualTask||!owns())return Promise.reject(Error('Wait for Smart to finish the current save'));
    const diagnostic=op==='cardDiagnostics';
    if(diagnostic&&playing)return Promise.reject(Error('Pause this Smart game before reading diagnostics'));
    const wasPlaying=playing;if(!diagnostic)pause();resumeAfterManual=wasPlaying;
    manualTask=(async()=>{
      try{
        if(!await waitIdle()||disposed||!owns())throw Error('Smart session closed or changed');
        if(diagnostic&&(playing||disposed||transitioning||resumeAfterManual))throw Error('Smart diagnostic canceled because session changed');
        const r=await send({op,slot,wallMs:Date.now()});
        if(disposed||!owns())return r; // Native result may already be durable; never paint or notify a replacement owner.
        if(op!=='slots'&&op!=='cardDiagnostics'){lastCheckpoint=performance.now();onSaveStatus(true);}
        if(r.frame){const painted=output.present(r.sequence,r.frame);onFrame(r.cycles,painted?'manual':'manual-duplicate');}
        return r;
      }catch(e){if(!disposed&&owns()&&op!=='slots'&&op!=='cardDiagnostics')onSaveStatus(false,e);throw e;}
      finally{
        manualTask=null;
        const resumeAfter=resumeAfterManual;resumeAfterManual=false;
        if(resumeAfter&&!disposed&&!transitioning&&!document.hidden&&owns()){playing=true;schedule();}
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
    cardDiagnostics:async()=>{if(playing||disposed||transitioning||manualTask)throw Error('Pause this Smart game and wait for any save to finish.');const r=await localCommand('cardDiagnostics');return r.cardDiagnostics;},
    saveGame:()=>localCommand('checkpoint'),
    saveState:()=>localCommand('saveManual'),
    loadState:(slot)=>localCommand('loadManual',slot),
    suspendForAway(){
      if(transitioning&&awaySave)return awaySave;
      if(disposed||!owns())return Promise.resolve(false);
      pause();transitioning=true;
      awaySave=(async()=>{try{if(manualTask)await manualTask.catch(()=>{});if(disposed||!owns()||!(await waitIdle())||disposed||!owns())return false;await send({op:'checkpoint',wallMs:Date.now()});if(!disposed&&owns())onSaveStatus(true);return true;}
      catch(e){if(!disposed&&owns())onSaveStatus(false,e);return false;}})();
      return awaySave;
    },
    async returnFromAway(resumeAfter=true){
      if(disposed||!gen||returning||!awaySave||!owns())return;
      returning=true;
      try{
        const saved=await awaySave;if(disposed||!owns())return;
        if(saved){const r=await send({op:'beginAway',wallMs:Date.now(),pauseOffline:offlinePaused()});if(disposed||!owns())return;await finishAway(r);}
        if(disposed||!owns())return;transitioning=false;playing=resumeAfter;awaySave=null;if(playing)schedule();
      }catch(e){transitioning=false;if(!disposed&&owns())onError(e);}
      finally{returning=false;}
    },
    resume(){
      if(disposed||!gen||transitioning)return;
      if(manualTask){resumeAfterManual=true;return;}
      playing=true;schedule();
    },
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
