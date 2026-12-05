// GPL-3.0-only. Native emulation stays in this worker; no persistence.
import init,{BrowserCore} from './pocketpet_wasm.js';
import {identifyMyLabFirmware} from './mylab-profile.mjs';
import {nativeBootKey} from './native-key-prepare.mjs';
import {pwmSignal} from './lab-audio.mjs';
let core,input,closing=false,opening=false, outstanding=false, then=0, active=false;
const hexes=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const cancel=new AbortController();
const reply=(type,fields={})=>postMessage({type,...fields});
let audioEnabled=false,audioLast='',audioLastAt=0;
const stamp=()=>performance.timeOrigin+performance.now();
function audioSample(){
  const sig=pwmSignal(core.mylab_pwm_snapshot());
  const signature=sig?sig.hz+':'+sig.duty:'quiet', now=stamp();
  if(signature===audioLast&&(!sig||now-audioLastAt<30))return;
  audioLast=signature;audioLastAt=now;
  reply('audio',{stamp:now,...sig});
}
const digest=async b=>hexes(await crypto.subtle.digest('SHA-256',b));
function cleanup(){
 cancel.abort();input?.fill(0);input=null;core?.free();core=null;
}
function fail(){cleanup();if(!closing)postMessage({type:'error'});}
globalThis.onmessage=async({data:m})=>{
 try{
  if(m?.type==='close'){
   closing=true;cleanup();postMessage({type:'closed'});return;
  }
  if(m?.type==='open'&&!core&&!opening&&m.bytes instanceof ArrayBuffer){
   opening=true;
   const raw=input=new Uint8Array(m.bytes),profile=identifyMyLabFirmware(raw);
   if(profile?.version!=='v1.0.00'||profile.compatibility)throw Error();
   const before=await digest(raw);
   cancel.signal.throwIfAborted();
   postMessage({type:'prepare',percent:0});
   let k=await nativeBootKey(raw,percent=>postMessage({type:'prepare',percent}),cancel.signal);
   await init();cancel.signal.throwIfAborted();
   core=new BrowserCore();
   core.load_mylab_native(raw,k);
   k=0;
   if(before!==await digest(raw)||core.width()!==160||core.height()!==128)throw Error();
   cancel.signal.throwIfAborted();
   input?.fill(0);input=null;
   then=performance.now();
   opening=false;
   postMessage({type:'ready'});
  }else if(m?.type==='audioControl'&&core&&typeof m.enabled==='boolean'){audioEnabled=m.enabled;audioLast='';if(audioEnabled)audioSample();}
  else if(m?.type==='frameShown'){outstanding=false;}
  else if(m?.type==='input'&&core&&Number.isInteger(m.mask)&&m.mask>=0&&m.mask<=7)core.input(m.mask,0);
 }catch{fail();}
};
setInterval(()=>{
 if(!core||opening)return;
 try{
  const now=performance.now(),us=Math.floor(Math.max(0,Math.min(16,now-then))*1000);then=now;
  if(us){
    if(!audioEnabled)core.tick(us);
    else for(let left=us;left>0;){const n=Math.min(left,8000);core.tick(n);left-=n;audioSample();}
  }
  if(!outstanding){
   const frame=core.frame();
   if(frame.length!==81920)throw Error();
   if(!active&&frame.some((b,i)=>i%4!==3&&b!==frame[i%4])){
    active=true;postMessage({type:'displayActive'});
   }
   outstanding=true;
   postMessage({type:'frame',rgba:frame.buffer},[frame.buffer]);
  }
 }catch{fail();}
},16);
