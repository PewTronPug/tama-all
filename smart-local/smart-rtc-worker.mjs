import {readSmartCardBusDiagnostics} from '../companion/devices/smart-native-boundary.mjs';
import {anchor,reopen,remaining,commitReplay,sameSource,validate} from './journal.mjs';
import {readPair,compareAndCommit,readSmartState} from './rtc-store.mjs';
import {localReopen,makeDelta,withDelta} from './nor-delta.mjs';
const ROM_BYTES=16*1024*1024, ZERO=new Uint8Array();
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const fail=(x,m)=>{if(!x)throw Error(m);};
let deltaCache=null; // One per interpreter identity; owned byte copies only.
let x,source,romHash,nativeBytes,nativeBase,nativeGeneration,row,observedRev=null,persistedFlashRevision=null,busy=false;
async function instantiate(){
 let memory;
 const env={environ_sizes_get(n,len){const v=new DataView(memory.buffer);v.setUint32(n,0,true);v.setUint32(len,0,true);return 0;},environ_get(){return 0;},proc_exit(){throw Error('Interpreter exited');}};
 for(const k of ['fd_close','fd_prestat_get','fd_prestat_dir_name','fd_seek','fd_write'])env[k]=()=>8;
 const response=await fetch(new URL('./web-engine-rtc.wasm?v=smart-rtc-808247c6',import.meta.url));
 fail(response.ok,'Smart interpreter not available');
 const {instance}=await WebAssembly.instantiate(await response.arrayBuffer(),{wasi_snapshot_preview1:env});
 memory=instance.exports.memory;instance.exports._initialize();return instance.exports;
}
function mem(ptr,n){return new Uint8Array(x.memory.buffer,ptr,n);}
function imageOpen(bytes){
 const at=x.web_reserve();fail(at,'Cannot reserve firmware memory');mem(at,ROM_BYTES).set(bytes);fail(x.web_open(ROM_BYTES),'Invalid Smart firmware');
}
function view(frame=null){return {cycles:x.sm_cycles().toString(),budget:x.web_rtc_budget().toString(),rtc:x.web_rtc_seconds(),pendingMs:row?remaining(row):0,cursorMs:row?.cursorMs??null,revision:row?.rev??null,nativeDirty:(x.web_flash_phase()&1)===0&&persistedFlashRevision!==null&&x.web_flash_revision()!==persistedFlashRevision,frame};}
function executeUs(us,mask,{emitPcm=false,offline=false,checkpointBudgetMs=0,omitFrame=false}={}){
 fail(Number.isSafeInteger(us)&&us>0&&us<=(offline?64_000_000:30_000_000)&&Number.isInteger(mask)&&mask>=0&&mask<=31,'Invalid Smart step');
 x.web_keys(mask);const cpuBudget=x.web_rtc_budget();let frame=null,pcm=null,lastPicture=0;
 const wallStart=checkpointBudgetMs?performance.now():0, norStart=checkpointBudgetMs?x.web_flash_revision():0, phaseStart=checkpointBudgetMs?x.web_flash_phase():0;let left=us,norActivity=false;
 for(;left>0;){
  const chunk=Math.min(50_000,left);fail(x.web_run(chunk),'Smart guest stopped');
  // Keep the original snapshot handshake at every slice but the exported picture buffer is static.
  const p=offline&&omitFrame?(x.web_frame_ack(),0):x.web_frame();if(p){if(offline)lastPicture=p;else frame=new Uint16Array(x.memory.buffer,p,16384).slice();}
  const n=offline&&omitFrame&&x.web_discard_audio?(x.web_discard_audio(),0):x.web_drain();if(emitPcm&&n)pcm=new Int16Array(x.memory.buffer,x.web_pcm(),n).slice();left-=chunk;
  // This is a host checkpoint, not guest fast-forward: every original slice
  // runs, including all clock/I/O, frame handshake and audio drain work.
  // Check smoothly re-entry to normal load only at durable whole seconds.
  // An active flash program cannot be checkpointed; let the core complete it.
  if(checkpointBudgetMs){
   const phase=x.web_flash_phase();
   if((phase&1)!==0||phase!==phaseStart||(x.web_flash_revision()!==norStart))norActivity=true;
   if(left&&(us-left)%1_000_000===0&&(phase&1)===0
    &&(norActivity||performance.now()-wallStart>=checkpointBudgetMs))break;
  }
 }
 const executedUs=us-left,floor=cpuBudget+BigInt(executedUs)*120n;
 fail(x.web_rtc_budget()===floor&&x.sm_cycles()>=floor,'Smart cycle budget did not complete');
 if(lastPicture)frame=new Uint16Array(x.memory.buffer,lastPicture,16384).slice();
 return {frame,pcm,executedUs};
}
function capture(){
 fail((x.web_flash_phase()&1)===0,'Native save is still being programmed');
 const n=x.web_rtc_snapshot();fail(n>0&&n<=256*1024,'Smart checkpoint was not captured');
 const machine=mem(x.web_rtc_slot(),n).slice(), ptr=x.web_flash_snapshot();fail(ptr,'Missing native flash');
 const bitmap=x.web_flash_touched_pages?.(), reset=x.web_flash_reset_touched_pages;
 if(!bitmap||!reset)return {machine,delta:makeDelta(source,mem(ptr,ROM_BYTES))};
 const writes=mem(bitmap,4096);
 const previous=deltaCache?.engine===x?deltaCache:null;
 // Include all previously differing pages even if their latest write restored original bytes.
 const delta=previous&&!writes.some(Boolean)?previous.bytes:makeDelta(source,mem(ptr,ROM_BYTES),
  previous?Uint8Array.from(writes,(v,i)=>v|previous.pages[i]):null);
 if(!previous||delta!==previous.bytes){
  const pages=new Uint8Array(4096), view=new DataView(delta.buffer,delta.byteOffset,delta.byteLength);
  for(let i=0;i<delta.length;i+=5)pages[view.getUint32(i,true)>>>12]=1;
  deltaCache={engine:x,pages,bytes:delta};
 }
 reset();return {machine,delta};
}
async function commitCurrent(next,expectedRev,message,options={}){
 const committed=await compareAndCommit({hash:romHash,expectedNative:nativeBytes,
  expectedGeneration:nativeGeneration,expectedRev,next,...options});
 fail(committed,message);
 // Adopt only the token returned by our own completed transaction.
 nativeGeneration=committed.nativeGeneration;
}
async function open(m){
 fail(!source,'Only one Smart session per Worker');
 fail(m.image instanceof ArrayBuffer&&m.image.byteLength===ROM_BYTES,'Use your original Smart image');
 fail(Number.isSafeInteger(m.wallMs)&&m.wallMs>=0,'Missing wall checkpoint time');
 source=new Uint8Array(m.image);romHash=await digest(source);
 if(m.romHash!==undefined)fail(romHash===m.romHash,'Original firmware digest mismatch');
 x??=await instantiate();
 const pair=await readPair(romHash);nativeBytes=pair.native?.delta??ZERO;nativeGeneration=pair.nativeGeneration;nativeBase=await digest(nativeBytes);
 // Older local RTC candidates wrote native rows without a version.
 // Keep the normal image identity and delta validation in localReopen.
 const nativeRecord=pair.native&&pair.native.version===undefined?
   {...pair.native,version:1}:pair.native;
 let usedNativeFallback=false;
 if(sameSource(pair.rtc,{romHash,nativeBase})&&(pair.rtc.nativeGeneration??null)===nativeGeneration){
  const old=pair.rtc;
  try{
   imageOpen(withDelta(source,old.delta));
   mem(x.web_rtc_slot(),old.machine.length).set(old.machine);
   fail(x.web_rtc_install(old.machine.length),'Could not restore Smart RTC checkpoint');
  }catch{
   // A failed restore may have partly mutated the interpreter. Start a new
   // one from the last committed native save, without spending any RTC debt.
   x=await instantiate();
   imageOpen(localReopen(source,romHash,nativeRecord));
   usedNativeFallback=true;
  }
  if(!usedNativeFallback){
   const next=reopen(old,m.wallMs,{pause:m.pauseOffline===true});
   await commitCurrent(next,old.rev,'Smart save changed in another tab');
   row=next;
  }
 }else{
  imageOpen(localReopen(source,romHash,nativeRecord));
  usedNativeFallback=!!pair.rtc&&(!!pair.native||pair.nativeGeneration!==null);
 }
 observedRev=pair.rtc?.rev??null;persistedFlashRevision=x.web_flash_revision();
 return {...view(),restoredRTC:!!row,usedNativeFallback};
}
async function checkpoint(wallMs,{saveSlot=null}={}){
 fail(!row||remaining(row)===0,'Finish the current RTC replay before saving again');
 fail(Number.isSafeInteger(wallMs)&&wallMs>=0,'Invalid checkpoint wall clock');
 const pair=await readPair(romHash),actual=pair.native?.delta??ZERO;
 fail(pair.nativeGeneration===nativeGeneration&&await digest(actual)===nativeBase,'Smart native save changed in another tab');
 // Even fresh tabs with unchanged native bytes must not adopt the
 // revision another tab established after this Worker opened.
 const expectedRev=row?.rev??observedRev;
 fail((pair.rtc?.rev??null)===expectedRev,'Smart RTC save changed in another tab');
 const snapshot=capture(),newBase=await digest(snapshot.delta);
 const next=anchor({romHash,nativeBase:newBase,wallMs:Math.max(wallMs,row?.cursorMs??0,Number.isSafeInteger(pair.rtc?.cursorMs)?pair.rtc.cursorMs:0),rev:pair.rtc?pair.rtc.rev+1:0,...snapshot});
 await commitCurrent(next,expectedRev,'Smart save changed before checkpoint',{replaceNative:true,alsoSaveSlot:saveSlot});
 nativeBytes=snapshot.delta;nativeBase=newBase;row=next;observedRev=next.rev;persistedFlashRevision=x.web_flash_revision();return view();
}
async function slots(){
 const [manual,undo]=await Promise.all([readSmartState(romHash,'manual'),readSmartState(romHash,'before-load')]);
 return {manualSavedAt:manual?.cursorMs??null,undoSavedAt:undo?.cursorMs??null};
}
async function loadManual(slot,wallMs){
 fail(slot==='manual'||slot==='before-load','Invalid Smart save slot');
 fail(Number.isSafeInteger(wallMs)&&wallMs>=0,'Invalid checkpoint wall clock');
 const wanted=await readSmartState(romHash,slot);
 fail(wanted,'There is no saved state in that slot');
 validate(wanted);
 fail(wanted.romHash===romHash&&await digest(wanted.delta)===wanted.nativeBase&&remaining(wanted)===0,'That save state is not compatible with this firmware');
 // Make a staged core first: a rejected snapshot must leave the live game untouched.
 const live=x, candidate=await instantiate();
 try{
  x=candidate;
  imageOpen(withDelta(source,wanted.delta));
  mem(x.web_rtc_slot(),wanted.machine.length).set(wanted.machine);
  fail(x.web_rtc_install(wanted.machine.length),'Could not restore Smart save state');
 }finally{x=live;}
 await checkpoint(wallMs);
 const old=row,next=anchor({romHash,nativeBase:wanted.nativeBase,wallMs:Math.max(wallMs,old.cursorMs),rev:old.rev+1,machine:wanted.machine,delta:wanted.delta});
 await commitCurrent(next,old.rev,'Smart save changed before loading state',{replaceNative:true,preserveBeforeLoad:true});
 nativeBytes=wanted.delta;nativeBase=next.nativeBase;row=next;observedRev=next.rev;x=candidate;persistedFlashRevision=x.web_flash_revision();
 const f=x.web_frame(),frame=f?new Uint16Array(x.memory.buffer,f,16384).slice():null;
 return {...view(frame),sequence:seq++, ...await slots()};
}
async function replay(limit,omitFrame=false){
 fail(row,'There is no safe RTC checkpoint');
 let ms=Math.min(remaining(row),limit);
 if(ms===0)return view();
 const {frame:f,executedUs}=executeUs(ms*1000,0,{offline:true,omitFrame,checkpointBudgetMs:limit>8000?600:0});
 ms=executedUs/1000;const snapshot=capture();
 let next=commitReplay(row,{rev:row.rev,romHash,startMs:row.cursorMs,ranMs:ms,...snapshot},{maxChunkMs:64000});
 const final=remaining(next)===0;
 if(final)next={...next,nativeBase:await digest(snapshot.delta)};
 await commitCurrent(next,row.rev,'Smart save changed during RTC replay',{replaceNative:final});
 if(final){nativeBase=next.nativeBase;nativeBytes=snapshot.delta;persistedFlashRevision=x.web_flash_revision();}
 row=next;return {...view(f),executedMs:ms,complete:final};
}
async function beginAway(wallMs,pauseOffline){
 if(!row)return {...view(),restoredRTC:false};
 const old=row,next=reopen(old,wallMs,{pause:pauseOffline===true});
 await commitCurrent(next,old.rev,'Smart save changed while away');
 row=next;return {...view(),restoredRTC:true};
}
let seq=0;
self.onmessage=async({data:m})=>{
 if(!Number.isSafeInteger(m?.id))return;
 if(busy){self.postMessage({id:m.id,error:'Smart worker busy'});return;}
 busy=true;
 try{
  let r;
  if(m.op==='open')r=await open(m);
  else{
   fail(source&&x,'Open Smart first');
   if(m.op==='step'){
    fail(!row||remaining(row)===0,'Smart is catching up');
    const {frame,pcm}=executeUs(m.us,m.mask,{emitPcm:!m.muteTransfer});
    r={...view(frame),pcm,sequence:seq++,displayBusy:x.web_display_busy()===1};
   }
   else if(m.op==='checkpoint')r=await checkpoint(m.wallMs);
   else if(m.op==='slots')r=await slots();
   else if(m.op==='saveManual'){await checkpoint(m.wallMs,{saveSlot:'manual'});r={...view(), ...await slots()};}
   else if(m.op==='loadManual')r=await loadManual(m.slot,m.wallMs);
   else if(m.op==='replay'){fail(Number.isInteger(m.limit)&&m.limit>0&&m.limit<=64000,'Invalid Smart replay chunk');fail(m.omitFrame===undefined||typeof m.omitFrame==='boolean','Invalid replay display option');r=await replay(m.limit,m.omitFrame===true);}
   else if(m.op==='beginAway')r=await beginAway(m.wallMs,m.pauseOffline);
   else if(m.op==='cardDiagnostics'){fail(!row||remaining(row)===0,'Smart is catching up');r={cardDiagnostics:readSmartCardBusDiagnostics(x)};}
   else if(m.op==='status')r=view();
   else throw Error('Unsupported Smart RTC operation');
  }
  self.postMessage({id:m.id,...r},[r.frame?.buffer,r.pcm?.buffer].filter(Boolean));
 }catch(e){self.postMessage({id:m.id,error:e.message});}
 finally{busy=false;}
};
