// PN512 host UART capture replay. Not an RF/NFC air-interface emulator.
// Separate native models, exact checkpoint families and capture schemas.
import {nativeByteLength} from './native-byte-length.mjs';
import {openDisposableNfcPane} from './nfc-pane-browser.mjs';
import {openGeneratedNfcEndpoint} from './nfc-pane-interactive.mjs';
const identity=Object.freeze({fouru:Object.freeze({format:'4UQ1',schema:'tama-fouru-pn512-host'}),fouruplus:Object.freeze({format:'CCP1',schema:'tama-fouruplus-pn512-host'})});
const isHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const n=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const copy=(v,cap)=>{if(!n(nativeByteLength(v),1,cap))throw Error('Invalid bounded host-capture file.');return new Uint8Array(v);};
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const active=s=>{if(s?.aborted)throw Error('Canceled PN512 host replay; discard.');};
const opaque=x=>Array.isArray(x)&&n(x.length,1,64)&&x.every(v=>n(v,0,255));
function traceFrom(bytes,model,mode){
 const p=identity[model],t=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!p||!exact(t,['schema','model','format','firmwareSha256','baselineSha256','steps'])||t.schema!==p.schema+'-'+mode+'-v1'||t.model!==model||t.format!==p.format||!isHash(t.firmwareSha256)||!isHash(t.baselineSha256)||!Array.isArray(t.steps)||!n(t.steps.length,1,8192))throw Error('Exact distinct 4U or 4U+ capture schema and checkpoint family required.');
 let at=0,turn=0,outstanding=false,total=0,rx=0,tx=0;
 for(const s of t.steps){
  if(!s||!n(s.at,0,100_000_000)||s.at!==at)throw Error('Noncontiguous observed native cycle boundary.');
  if(s.op==='tick'){const unit=mode==='generated'?'amountCycles':'amountUs';
   if(!exact(s,['op','at',unit,'after'])||!n(s[unit],1,mode==='generated'?4096:8000)||!n(s.after,s.at+1,100_000_000))throw Error('Invalid exact host tick units.');
   total+=s[unit];if(total>30_000_000)throw Error('Host capture duration exceeds diagnostic limit.');at=s.after;
  }else if(s.op==='tx'||s.op==='rx'){
   if(!exact(s,['op','at','turn','bytes'])||!n(s.turn,1,0xffffffff)||!opaque(s.bytes))throw Error('One bounded exact host FIFO turn required.');
   if(s.op==='tx'){if(outstanding||s.turn!==turn+1)throw Error('Duplicate or unordered original host TX turn.');turn=s.turn;outstanding=true;tx+=s.bytes.length;}
   else{if(!outstanding||s.turn!==turn)throw Error('Unexpected original host reply turn.');outstanding=false;rx+=s.bytes.length;}
  }else if(s.op==='guest-write'||s.op==='guest-read'){
   if(mode!=='generated'||!exact(s,['op','at','byte'])||!n(s.byte,0,255))throw Error('Generated register control not valid in stock host capture.');
  }else if(s.op==='guest-start'){
   if(mode!=='generated'||!exact(s,['op','at']))throw Error('Generated register control not valid in stock host capture.');
  }else throw Error('Unknown host capture operation.');
 }
 if(!rx||!tx||outstanding||rx>262144||tx>262144)throw Error('Original capture requires complete bounded bidirectional host turns.');
 return t;
}
async function replay(t,driver,signal){
 const base=driver.cycles(),at=()=>driver.cycles()-base;let rx=0,tx=0,turns=0,steps=0;
 for(const s of t.steps){
  active(signal);if(at()!==BigInt(s.at))throw Error('Native host cycle mismatch.');
  if(s.op==='tick'){if(driver.advance(s.amountCycles??s.amountUs)===false||at()!==BigInt(s.after))throw Error('Native host timing differs from measured trace.');}
  else if(s.op==='tx'){const v=driver.take();if(!v||v.turn!==s.turn||!same(v.bytes,s.bytes))throw Error('Native host FIFO transmit differs.');tx+=v.bytes.length;turns++;}
  else if(s.op==='rx'){if(!driver.offer(s.turn,Uint8Array.from(s.bytes)))throw Error('Native pane refused exact captured reply turn.');rx+=s.bytes.length;}
  else if(s.op==='guest-write'){if(!driver.writeGuest(s.byte))throw Error('Generated register write refused.');}
  else if(s.op==='guest-start'){if(!driver.startGuest())throw Error('Generated start refused.');}
  else if(s.op==='guest-read'){if(driver.readGuest()!==s.byte)throw Error('Generated register read differs.');}
  if(driver.state()==='discard-required')throw Error('Native host pane quarantined.');
  if(++steps%16===0){await new Promise(resolve=>setTimeout(resolve,0));active(signal);}
 }
 active(signal);if(driver.take())throw Error('Uncaptured trailing native FIFO.');
 return {steps,turns,rx,tx,cycles:at().toString()};
}
export async function generatedNfcHostTrace({binary,capture,model,signal}={}){
 if(!Object.hasOwn(identity,model))throw Error('Exact generated 4U family required.');
 const owned=copy(binary,128*1024),wire=copy(capture,1024*1024),t=traceFrom(wire,model,'generated');
 if(t.firmwareSha256!=='0'.repeat(64)||t.baselineSha256!=='0'.repeat(64))throw Error('Generated trace cannot claim stock identity.');
 active(signal);const guest=await openGeneratedNfcEndpoint({model,binary:owned});
 try{active(signal);if(!guest.connect())throw Error('Native generated host pane failed to attach.');
  const result=await replay(t,guest,signal);active(signal);if(!guest.finish())throw Error('Generated host pane not quiet; discard.');
  return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,format:t.format,...result,rfVerified:false,guestVerified:false,unlocks:false});
 }finally{guest.free();}
}
export async function inspectAuthorizedNfcHostTrace({binary,capture,firmware,baseline,review,authorized,signal}={}){
 const r=review&&{...review};
 if(authorized!==true||!exact(r,['model','format','revision','firmwareSha256','baselineSha256','captureSha256'])||!Object.hasOwn(identity,r.model)||identity[r.model].format!==r.format||typeof r.revision!=='string'||!r.revision.trim()||r.revision.length>120||![r.firmwareSha256,r.baselineSha256,r.captureSha256].every(isHash))throw Error('Distinct authorized model, checkpoint family and reviewed fixture digests required.');
 const rom=copy(firmware,8*1024*1024),base=copy(baseline,16*1024*1024),wire=copy(capture,1024*1024),wasm=copy(binary,1024*1024);
 const t=traceFrom(wire,r.model,'stock-diagnostic');
 if(rom.length!==8*1024*1024||String.fromCharCode(...base.subarray(0,4))!==r.format||t.firmwareSha256!==r.firmwareSha256||t.baselineSha256!==r.baselineSha256)throw Error('Refuse cross-variant checkpoint or trace fingerprint.');
 active(signal);const hashes=await Promise.all([hash(rom),hash(base),hash(wire)]);active(signal);if(!same(hashes,[r.firmwareSha256,r.baselineSha256,r.captureSha256]))throw Error('Reviewed fixture digest mismatch.');
 const guests=new Set();
 async function boot(checkpoint){
  active(signal);const g=await openDisposableNfcPane({binary:wasm,firmware:rom,review:{model:r.model,format:r.format,firmwareSha256:r.firmwareSha256,traceSha256:r.captureSha256},disposableConsent:true});guests.add(g);active(signal);g.restore(checkpoint);if(!same(g.capture(),checkpoint))throw Error('Exact same-family native checkpoint restore differs.');return g;
 }
 try{
  const g=await boot(base),beforeFrame=g.frame();if(!g.begin())throw Error('Native host pane attach refused.');
  const result=await replay(t,{...g,advance:us=>g.tick(us)},signal);active(signal);
  if(!g.finish()||g.state()!=='detached')throw Error('Native host pane remains busy; discard.');
  active(signal);const displaced=g.capture(),afterFrame=g.frame(),cold=await boot(displaced),rollback=await boot(base),postHash=await hash(displaced);active(signal);
  return {receipt:Object.freeze({stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:r.model,format:r.format,revision:r.revision,...result,baselineSha256:r.baselineSha256,displacedSha256:postHash,checkpointChanged:postHash!==r.baselineSha256,coldCheckpointExact:true,rollbackCheckpointExact:true,rfVerified:false,nativeMenuObserved:false,guestVerified:false,unlocks:false}),displaced:displaced.slice(),beforeFrame,afterFrame,coldFrame:cold.frame(),rollbackFrame:rollback.frame()};
 }finally{for(const g of guests)g.free();}
}
