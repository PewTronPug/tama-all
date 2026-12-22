import { planPixReplay, replayPixAbsence } from './pix-absence.mjs?v=pix-rtc-normal-1';
import { createPixSwipe } from './pix-swipe.mjs';
import { PixFrameGate } from './pix-frame-gate.mjs';
import * as ordinaryRuntime from './pkg/pocketpet_wasm.js?v=pix-coffee-v72';
const baseWasm='./pkg/pix_fast_bg.wasm?build=pix-album-v52';
let runtime=ordinaryRuntime;
const pixCameraExports=()=>runtime.pixCameraExports();
import { createPixVirtualCamera, readPixOpticalDiagnostics } from './pix-virtual-camera.mjs?v=pix-album-v52-optical-read-1';
import { takePixRtcWake, takePixStandbyShutter, restoreRetainedPixBoot } from './pix-rtc-wake.mjs?v=pix-home-clock-v51';
import { createPixPacer } from './pix-pacer.mjs';
import { createPixTouchLatch } from './pix-touch-latch.mjs';
let core=null, camera=null, bytes=null, running=false, speed=1, wakes=0, lastLegacyFrame=0, useFrameAck=false;
let stoppedAt=null, modelId=14;
let replayPhase='ordinary', replayController=null, replayThrough=null;
const frameGate=new PixFrameGate();
const buttons=createPixTouchLatch();
const swipe=createPixSwipe();
const applyButtons=(wheel=0)=>core.input(swipe.mask || buttons.mask,wheel);
const notes=[];
let lastSignals=0, signals='';
function clean() {
  const c=new runtime.BrowserCore();
  try{c.load(modelId,bytes,0,false);return c;}catch(error){c.free();throw error;}
}
function pushFrame(force=false){
  const now=performance.now(), interval=speed>1?80:33.33;
  let frameId;
  if(useFrameAck){
    frameId=frameGate.offer(now,force,interval); if(!frameId)return;
  }else{
    if(!force&&now-lastLegacyFrame<interval)return;
    lastLegacyFrame=now;
  }
  const source=camera?.source??'test',live=source==='live';
  const frame=core.frame({composeCameraText:live,composeCameraGuide:modelId===14});
  const audio=notes.splice(0);
  if (now-lastSignals>1000) { lastSignals=now; signals=core.care_signals?.()||''; }
  self.postMessage({kind:'frame',frameId,frame,audio,source,wakes,
    pc:core.program_counter(),cycles:core.execution_cycles(),signals},[frame.buffer]);
}
function makeCamera(raw) {
  return createPixVirtualCamera(raw,{photoCodec:true,onPhotoError:message=>self.postMessage({kind:'warning',message})});
}
function adoptPixWake(next) {
  camera.close();
  core.free();core=next;
  camera=makeCamera(pixCameraExports());
  if(replayPhase==='ordinary')applyButtons();
  wakes++;notes.length=0;
  if(replayPhase==='ordinary')pushFrame(true);
}
const pacer=createPixPacer({active:()=>Boolean(running&&core),speed:()=>speed,batch:8,budget:44,advance:(slice)=>{
  try{
    if(modelId===15)core.tick(slice);
    else camera.tick(core,slice,speed>1?undefined:p=>{
      // Cap stale audio when the UI is suspended. Guest state is unaffected.
      notes.push(p); if(useFrameAck&&notes.length>400)notes.splice(0,notes.length-400);
    });
    const released=buttons.advance(slice);
    const previous=swipe.mask;swipe.advance(slice);
    if(released!==null||previous!==swipe.mask)applyButtons();
    let next;
    try{if(modelId===14)next=takePixRtcWake(pixCameraExports(),core,clean);}catch(error){
      self.postMessage({kind:'warning',message:String(error?.message||error)});
    }
    if(next) adoptPixWake(next);
    else pushFrame();
  }catch(error){
    running=false;pacer.stop();self.postMessage({kind:'fatal',message:String(error?.message||error)});
  }
}});
function stateChange(next,nextSpeed) {
  if(speed!==nextSpeed){
    notes.length=0; frameGate.request();lastLegacyFrame=-Infinity;
    speed=nextSpeed;
  }
  if(running===next)return;
  running=next;
  if(running)pacer.start();
  else {stoppedAt=Date.now();pacer.stop();notes.length=0;buttons.clear();swipe.cancel();applyButtons();}
}
self.onmessage=async ({data})=>{
  const {id,kind}=data;
  if(kind==='cancelReplay'){
    replayController?.abort(new Error('Pix replay canceled'));
    return;
  }
  try{
    let out;
    const staging=replayPhase!=='ordinary';
    if(staging && kind!=='replay' && kind!=='adoptReplay' && kind!=='opticalDiagnostics'){
      if(id)throw Error('Pix replay candidate is not active');
      return;
    }
    if(kind==='init'){
      if(data.modelId!==14&&data.modelId!==15)throw Error('Unsupported Pix device model');
      modelId=data.modelId;
      if(modelId===14&&data.replayCandidate===true&&data.rtcFastReplay===true){
        // The optional replay binary must never become the foreground engine.
        try{
          const replayRuntime=await import('./pkg/pocketpet_wasm.js?v=pix-rtc-replay-15b90e5d');
          await replayRuntime.default({module_or_path:new URL('./pkg/pix_fast_direct_15b90e5d.wasm',import.meta.url)});
          runtime=replayRuntime;
        }catch{runtime=ordinaryRuntime;}
      }
      if(runtime===ordinaryRuntime)await runtime.default({module_or_path:new URL(modelId===15?'./pkg/pocketpet_wasm_bg.wasm':baseWasm,import.meta.url)});
      replayPhase=data.replayCandidate===true?'fresh':'ordinary';
      bytes=data.rom; useFrameAck=data.frameAck===true; core=clean();
      const raw=pixCameraExports();
      if(modelId===14){raw.pix_take_rtc_wake_edge?.();camera=makeCamera(raw);}
      out={width:core.width(),height:core.height(),photoAlbumAvailable:camera?.photoAvailable??false};
      if(replayPhase==='ordinary')pushFrame(true);
    }else if(kind==='replay'){
      const continuation=replayPhase==='ready';
      if(!core||running||(!continuation&&replayPhase!=='fresh'))throw Error('Replay requires a hidden Pix worker');
      if(continuation&&(data.from!==replayThrough||data.state!==undefined))throw Error('Pix continuation does not match its live state');
      if(!continuation&&!(data.state instanceof Uint8Array))throw Error('Missing Pix replay state');
      const plan=planPixReplay(data.from,data.through);
      if(!plan)throw RangeError('Invalid or unsupported Pix clock gap');
      replayPhase='busy'; replayController=new AbortController();
      try{
        if(!continuation){core.restore(data.state);if(modelId===14)pixCameraExports().pix_take_rtc_wake_edge?.();}
        out=await replayPixAbsence(plan,{
          tick:us=>modelId===15?core.tick(us):camera.tick(core,us),
          wake:()=>{
            if(modelId===15)return false;
            const next=takePixRtcWake(pixCameraExports(),core,clean);
            if(!next)return false;
            adoptPixWake(next);
            return true;
          },
          snapshot:()=>core.save(),
          signal:replayController.signal,
          onProgress:elapsedMs=>self.postMessage({kind:"replayProgress",elapsedMs}),
          onHeartbeat:()=>self.postMessage({kind:"replayHeartbeat"}),
        });
        replayThrough=out.through;replayPhase='ready';
      }catch(error){
        replayPhase='failed';
        throw error;
      }finally{replayController=null;}
    }else if(kind==='adoptReplay'){
      if(replayPhase!=='ready')throw Error('Replay has no completed candidate');
      if(runtime!==ordinaryRuntime){
        // Reopen the exact completed checkpoint on the public foreground core;
        // no different native scheduler receives button, camera, or live ticks.
        const state=core.save();
        let fresh;
        try{
          await ordinaryRuntime.default({module_or_path:new URL(baseWasm,import.meta.url)});
          fresh=new ordinaryRuntime.BrowserCore();
          fresh.load(modelId,bytes,0,false);
          fresh.restore(state);
          const check=fresh.save();
          try{
            if(check.length!==state.length||!check.every((b,i)=>b===state[i]))
              throw Error('Pix replay checkpoint could not be adopted exactly; reopen to restore your last save.');
          }finally{check.fill(0);}
          const activeCamera=makeCamera(ordinaryRuntime.pixCameraExports());
          camera.close();core.free();
          runtime=ordinaryRuntime;core=fresh;fresh=null;camera=activeCamera;
          pixCameraExports().pix_take_rtc_wake_edge?.();
        }finally{fresh?.free();state.fill(0);}
      }
      replayPhase='ordinary';
      pushFrame(true);
    }else if(kind==='frameShown'){
      if(useFrameAck&&frameGate.show(data.frameId))pushFrame();
    }else if(kind==='state')stateChange(data.active,data.speed);
    else if(kind==='swipe'){
      if(running && !buttons.mask && swipe.enqueue(data.dir)) applyButtons();
    } else if(kind==='clearInput'){
      buttons.clear();swipe.cancel();applyButtons();
    } else if(kind==='cancelSwipe'){
      swipe.cancel();applyButtons();
    } else if(kind==='input'){
      if(data.buttons)swipe.cancel();
      buttons.set(data.buttons,data.touchMask);
      // A checkpoint may contain a stale input register; reassert the host's
      // effective mask even when it is logically unchanged, especially on launch.
      applyButtons(data.wheel);
    }
    else if(kind==='camera')camera?.setFrame(data.frame);
    else if(kind==='shutter'){
      if(modelId===15)return;
      const next=data.down&&running?takePixStandbyShutter(core,clean):null;
      if(next)adoptPixWake(next);
      else camera.shutter(data.down);
    }
    else if(kind==='opticalDiagnostics')out=readPixOpticalDiagnostics({modelId,core,camera,running,replayPhase});
    else if(kind==='save')out=core.save();
    else if(kind==='saveCheckpoint'){ const capturedAt=running?Date.now():stoppedAt??Date.now(); out={capturedAt,state:core.save()}; }
    else if(kind==='recover'){
      if(modelId===15||running)throw Error('Recovery is only available in a new original Pix session.');
      restoreRetainedPixBoot(core,data.state);
      if(modelId===14)pixCameraExports().pix_take_rtc_wake_edge?.();
      pushFrame(true);
    }
    else if(kind==='restore'){
      core.restore(data.state);
      if(modelId===14)pixCameraExports().pix_take_rtc_wake_edge?.();
      pushFrame(true);
    }
    if(id)self.postMessage({kind:'reply',id,out},out instanceof Uint8Array ? [out.buffer] : (kind==='replay'||kind==='saveCheckpoint' ? [out.state.buffer] : []));
  }catch(error){
    const payload={message:String(error?.message||error)};
    self.postMessage(id?{kind:'reply',id,error:payload.message}:{kind:'fatal',...payload});
  }
};
