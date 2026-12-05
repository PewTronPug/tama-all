import init, { BrowserCore, pixCameraExports } from './pkg/pocketpet_wasm.js?v=pix-care-double-litter-v57';
import { createPixVirtualCamera } from './pix-virtual-camera.mjs?v=pix-album-v52';
import { takePixRtcWake, takePixStandbyShutter, restoreRetainedPixBoot } from './pix-rtc-wake.mjs?v=pix-home-clock-v51';
import { createPixPacer } from './pix-pacer.mjs';
import { createPixTouchLatch } from './pix-touch-latch.mjs';
let core=null, camera=null, bytes=null, running=false, speed=1, wakes=0, lastFrame=0;
const buttons=createPixTouchLatch();
const notes=[];
let lastSignals=0, signals='';
function clean() {
  const c=new BrowserCore();
  try{c.load(14,bytes,0,false);return c;}catch(error){c.free();throw error;}
}
function pushFrame(force=false){
  const now=performance.now();
  if(!force && now-lastFrame<33.33)return;
  lastFrame=now;
  const live=camera.source==='live';
  const frame=core.frame({composeCameraText:live,composeCameraGuide:true});
  const audio=notes.splice(0);
  if (now-lastSignals>1000) { lastSignals=now; signals=core.care_signals?.()||''; }
  self.postMessage({kind:'frame',frame,audio,source:camera.source,wakes,
    pc:core.program_counter(),cycles:core.execution_cycles(),signals},[frame.buffer]);
}
function makeCamera(raw) {
  return createPixVirtualCamera(raw,{photoCodec:true,onPhotoError:message=>self.postMessage({kind:'warning',message})});
}
function adoptPixWake(next) {
  camera.close();
  core.free();core=next;
  camera=makeCamera(pixCameraExports());
  core.input(buttons.mask,0);
  wakes++;notes.length=0;
  pushFrame(true);
}
const pacer=createPixPacer({active:()=>Boolean(running&&core),speed:()=>speed,batch:8,budget:44,advance:(slice)=>{
  try{
    camera.tick(core,slice,p=>notes.push(p));
    const released=buttons.advance(slice);
    if(released!==null)core.input(released,0);
    let next;
    try{next=takePixRtcWake(pixCameraExports(),core,clean);}catch(error){
      self.postMessage({kind:'warning',message:String(error?.message||error)});
    }
    if(next) adoptPixWake(next);
    else pushFrame();
  }catch(error){
    running=false;pacer.stop();self.postMessage({kind:'fatal',message:String(error?.message||error)});
  }
}});
function stateChange(next,nextSpeed) {
  speed=nextSpeed;
  if(running===next)return;
  running=next;
  if(running)pacer.start();
  else {pacer.stop();notes.length=0;const released=buttons.clear();if(released!==null)core.input(released,0);}
}
self.onmessage=async ({data})=>{
  const {id,kind}=data;
  try{
    let out;
    if(kind==='init'){
      await init({ module_or_path: new URL('./pkg/pix_fast_bg.wasm?build=pix-album-v52', import.meta.url) });
      bytes=data.rom; core=clean();
      const raw=pixCameraExports();
      raw.pix_take_rtc_wake_edge?.();
      camera=makeCamera(raw);
      out={width:core.width(),height:core.height(),photoAlbumAvailable:camera.photoAvailable};
      pushFrame(true);
    }else if(kind==='state')stateChange(data.active,data.speed);
    else if(kind==='input'){
      buttons.set(data.buttons,data.touchMask);
      // A checkpoint may contain a stale input register; reassert the host's
      // effective mask even when it is logically unchanged, especially on launch.
      core.input(buttons.mask,data.wheel);
    }
    else if(kind==='camera')camera.setFrame(data.frame);
    else if(kind==='shutter'){
      const next=data.down&&running?takePixStandbyShutter(core,clean):null;
      if(next)adoptPixWake(next);
      else camera.shutter(data.down);
    }
    else if(kind==='save')out=core.save();
    else if(kind==='recover'){
      if(running)throw Error('Recover into a new Pix session.');
      restoreRetainedPixBoot(core,data.state);
      pixCameraExports().pix_take_rtc_wake_edge?.();
      pushFrame(true);
    }
    else if(kind==='restore'){
      core.restore(data.state);
      pixCameraExports().pix_take_rtc_wake_edge?.();
      pushFrame(true);
    }
    if(id)self.postMessage({kind:'reply',id,out},out instanceof Uint8Array ? [out.buffer] : []);
  }catch(error){
    const payload={message:String(error?.message||error)};
    self.postMessage(id?{kind:'reply',id,error:payload.message}:{kind:'fatal',...payload});
  }
};
