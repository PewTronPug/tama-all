// GPL-3.0-only. Native emulation stays in this worker; only APPDATA may persist.
import init,{BrowserCore} from './pocketpet_wasm.js';
import {identifyMyLabFirmware} from './mylab-profile.mjs';
import {nativeBootKey} from './native-key-prepare.mjs';
import {pwmSignal} from './lab-audio.mjs';
import {readParadiseUartDiagnostics} from '../../companion/devices/paradise-native-boundary.mjs';
import {openLabStorage} from './mylab-appdata-storage.mjs?v=appdata-native-identity-1';
let adultDiagnosticAllowed=false;
let core,input,closing=false,opening=false, outstanding=false, then=0, active=false, suspended=false;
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
let pendingExit=null;
let storage, saveSerial=0, lastSave, pendingSave, saveDisabled=false;
function flushSave(){
 if(!core||!storage||saveDisabled)return Promise.resolve(false);
 if(pendingSave)return pendingSave;
 const data=core.mylab_appdata_save();
 if(!data.length)return Promise.resolve(false);
 if(lastSave?.length===data.length&&data.every((b,i)=>b===lastSave[i]))return Promise.resolve(true);
 pendingSave=storage.write(data,saveSerial)
   .then(serial=>{saveSerial=serial;lastSave=data;reply('nativeSave',{status:'saved'});return true;})
   .catch(()=>{reply('nativeSave',{status:'blocked'});return false;})
   .finally(()=>{pendingSave=null;});
 return pendingSave;
}
function cleanup(){
 cancel.abort();storage?.close();storage=null;input?.fill(0);input=null;core?.free();core=null;
}
function fail(){cleanup();if(!closing)postMessage({type:'error'});}
globalThis.onmessage=async({data:m})=>{
 try{
  if(m?.type==='uartDiagnostics'&&Number.isSafeInteger(m.id)){
   // Do not call fail() for an unavailable diagnostic; this is not a guest fault.
   if(!adultDiagnosticAllowed||!core||!active||opening||closing||suspended||pendingExit!==null)
    {reply('uartDiagnosticsResult',{id:m.id,error:'Open the native adult My Lab game first.'});return;}
   try{reply('uartDiagnosticsResult',{id:m.id,diagnostic:{...readParadiseUartDiagnostics(core,{model:'mylab'}),stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',transferLocksGranted:0}});}
   catch{reply('uartDiagnosticsResult',{id:m.id,error:'Could not read the native link diagnostic.'});}return;
  }
  if(m?.type==='close'){
   closing=true;suspended=true;
   if(opening)cancel.abort();
   await pendingSave;const durable=await flushSave();cleanup();postMessage({type:'closed',durable});return;
  }
  if(m?.type==='cancelExit'&&pendingExit===m.id){
   pendingExit=null;then=performance.now();return;
  }
  if(m?.type==='prepareExit'&&Number.isSafeInteger(m.id)){
   if(!core||opening||closing||pendingExit!==null){reply('exitPrepared',{id:m.id,durable:false});return;}
   pendingExit=m.id;
   core.input(0,0);
   // An in-flight autosave may describe an earlier frame. Flush the frozen
   // frame again after it settles, before reporting that teardown is safe.
   await pendingSave;
   if(pendingExit!==m.id||closing)return;
   const durable=await flushSave();
   if(pendingExit!==m.id||closing)return;
   if(!durable){pendingExit=null;then=performance.now();}
   reply('exitPrepared',{id:m.id,durable});
   return;
  }
  if(m?.type==='lifecycle'&&typeof m.suspended==='boolean'){
   suspended=m.suspended;then=performance.now();
   if(suspended){audioEnabled=false;audioLast='';core?.input(0,0);void flushSave();}
   return;
  }
  if(m?.type==='open'&&!core&&!opening&&m.bytes instanceof ArrayBuffer){
   opening=true;adultDiagnosticAllowed=m.profile==null;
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
   try{
    const freshStorage=await openLabStorage(before,globalThis.indexedDB,m.profile);
    if(cancel.signal.aborted){freshStorage.close();cancel.signal.throwIfAborted();}
    storage=freshStorage;
    const record=await storage.read();
    cancel.signal.throwIfAborted();
    if(record){
     if(!core.mylab_appdata_restore(record.bytes))throw Error('Native save validation failed');
     saveSerial=record.serial;lastSave=record.bytes;
     reply('nativeSave',{status:'restored'});
    }
   }catch(e){
    if(cancel.signal.aborted)throw e;
    saveDisabled=true;storage?.close();storage=null;reply('nativeSave',{status:'unavailable'});
   }
   if(before!==await digest(raw)||core.width()!==160||core.height()!==128)throw Error();
   cancel.signal.throwIfAborted();
   input?.fill(0);input=null;
   then=performance.now();
   opening=false;
   postMessage({type:'ready'});
  }else if(m?.type==='audioControl'&&core&&typeof m.enabled==='boolean'){audioEnabled=m.enabled;audioLast='';if(audioEnabled)audioSample();}
  else if(m?.type==='frameShown'){outstanding=false;}
  else if(m?.type==='input'&&pendingExit===null&&core&&Number.isInteger(m.mask)&&m.mask>=0&&m.mask<=7)core.input(m.mask,0);
 }catch{fail();}
};
setInterval(()=>{
 if(!core||opening||suspended||pendingExit!==null)return;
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

setInterval(()=>{if(core&&!opening&&!closing&&!suspended&&pendingExit===null)void flushSave();},1800);
