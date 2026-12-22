// Private disposable, capture-driven native receiver diagnostics. No inferred
// IrDA packets, host clock pacing, ROM distribution, production saves or gate.
import {nativeByteLength} from './native-byte-length.mjs';
import {openColorIrDisposable} from './color-ir-browser-runtime.mjs';
import {openGeneratedColorIrEndpoint} from './color-ir-interactive.mjs';
const modes=new Set(['ps','idl']),isHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const num=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const span=x=>Array.isArray(x)&&x.length>0&&x.length<=256&&x.every(n=>num(n,0,255));
const copy=(v,cap)=>{const size=nativeByteLength(v);if(size<1||size>cap)throw Error('Invalid bounded local fixture bytes.');return new Uint8Array(v);};
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
const active=signal=>{if(signal?.aborted)throw Error('Canceled native diagnostic: discard disposable guest.');};
function parseTrace(bytes,mode){
 const t=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!exact(t,['schema','model','firmwareSha256','baselineSha256','attach','steps'])||t.schema!==('tama-color-ir-'+mode+'-v1')||!modes.has(t.model)||!isHash(t.firmwareSha256)||!isHash(t.baselineSha256)||!Array.isArray(t.steps)||t.steps.length<1||t.steps.length>4096)throw Error('Wrong model-specific capture schema.');
 if(!exact(t.attach,['modeFlag','contextPointer'])||!num(t.attach.modeFlag,0,0xffffffff)||!num(t.attach.contextPointer,0,0xffffffff)||(t.model==='ps'?(!t.attach.modeFlag||t.attach.contextPointer!==0):(!t.attach.contextPointer||t.attach.modeFlag!==0)))throw Error('Require independent model-specific attach reference.');
 if(mode==='generated'&&(t.model==='ps'?t.attach.modeFlag!==256:t.attach.contextPointer!==256))throw Error('Generated native attach reference is fixed.');
 let last=0,rx=0,tx=0,elapsed=0;
 for(const s of t.steps){
  if(!s||!num(s.at,0,50_000_000)||s.at<last)throw Error('Invalid or retrograde native cycle boundary.');
  if(s.op==='tick'){
   const unit=mode==='generated'?'amountCycles':'amountUs';
   if(!exact(s,['op','at',unit,'after'])||!num(s[unit],1,mode==='generated'?4096:8000)||!num(s.after,s.at+1,50_000_000))throw Error('Invalid bounded exact-cycle tick.');
   elapsed+=s[unit];if(elapsed>20_000_000)throw Error('Capture duration exceeds isolated diagnostic limit.');
   last=s.after;continue;
  }
  if(s.op==='receive'||s.op==='transmit'){
   if(!exact(s,['op','at','bytes'])||!span(s.bytes)||(mode==='generated'&&s.op==='receive'&&s.bytes.length!==1))throw Error('Expected bounded opaque captured bytes.');
   if(s.op==='receive')rx+=s.bytes.length;else tx+=s.bytes.length;
  }else if(s.op==='guest-write'||s.op==='guest-read'){
   if(mode!=='generated'||!exact(s,['op','at','byte'])||!num(s.byte,0,255))throw Error('Generated guest register controls cannot enter a stock trace.');
  }else throw Error('Unknown capture operation.');
  last=s.at;
 }
 if(!rx||!tx||rx>65536||tx>65536)throw Error('Require bounded bidirectional original traffic.');
 return t;
}
async function execute(trace,driver,signal){
 const start=driver.cycles(),counts={rx:0,tx:0,steps:0};
 const at=()=>driver.cycles()-start;
 for(const s of trace.steps){
  active(signal);
  if(at()!==BigInt(s.at))throw Error('Native cycle mismatch at capture step '+counts.steps+'.');
  if(s.op==='tick'){
   if(driver.advance(s.amountCycles??s.amountUs)===false||at()!==BigInt(s.after))throw Error('Native cycle advance mismatch at capture step '+counts.steps+'.');
  }else if(s.op==='receive'){
   if(driver.state()!=='armed'||!driver.offer(Uint8Array.from(s.bytes)))throw Error('Captured receive not armed; discard.');
   counts.rx+=s.bytes.length;
  }else if(s.op==='transmit'){
   const raw=driver.take();if(!raw||!same(raw,s.bytes))throw Error('Native transmit differs from independently captured bytes.');
   counts.tx+=raw.length;
  }else if(s.op==='guest-write'){if(!driver.writeGuest(s.byte))throw Error('Generated write refused.');}
  else if(s.op==='guest-read'){if(driver.readGuest()!==s.byte)throw Error('Generated read differs.');}
  counts.steps++;
  // Any unsolicited pending TX at the end is a failed replay, not success.
  if(driver.state()==='discard-required')throw Error('Native IR endpoint quarantined.');
  // Yield for UI cancellation only; all emulation still advances by reviewed
  // native cycles and microseconds, never by this wall-clock interval.
  if(counts.steps%16===0){await new Promise(resolve=>setTimeout(resolve,0));active(signal);}
 }
 active(signal);const extra=driver.take();if(extra?.length)throw Error('Unexpected trailing native transmit.');
 return {...counts,cycles:at().toString()};
}
export async function runGeneratedColorIrCapture({binary,capture,signal}={}){
 // Separate generated fixture identity and grammar, no real media.
 const owned=copy(capture,512*1024),wasm=copy(binary,128*1024),trace=parseTrace(owned,'generated');
 if(trace.firmwareSha256!=='0'.repeat(64)||trace.baselineSha256!=='0'.repeat(64))throw Error('Generated trace must not claim stock identity.');
 active(signal);const guest=await openGeneratedColorIrEndpoint({binary:wasm,model:trace.model});
 try{active(signal);if(!guest.connect())throw Error('Generated native attach failed.');
  const result=await execute(trace,{...guest,offer:b=>guest.offer(b[0])},signal);active(signal);
  if(guest.disconnect()!=='clean')throw Error('Generated receiver not quiet.');
  return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model:trace.model,...result,guestVerified:false,unlocks:false});
 }finally{guest.free();}
}
export async function inspectAuthorizedColorIrCapture({binary,firmware,baseline,capture,review,authorized,signal}={}){
 // All externally owned input copied before the first await. User/fixture
 // review marker is not independent D2 approval; this never opens a gate.
 const r=review&&{...review};
 if(authorized!==true||!exact(r,['model','revision','firmwareSha256','baselineSha256','captureSha256'])||!modes.has(r.model)||typeof r.revision!=='string'||!r.revision.trim()||r.revision.length>120||![r.firmwareSha256,r.baselineSha256,r.captureSha256].every(isHash))throw Error('Require explicitly authorized disposable model/revision and reviewed digests.');
 const rom=copy(firmware,8*1024*1024),base=copy(baseline,16*1024*1024),wire=copy(capture,512*1024),wasm=copy(binary,1024*1024),trace=parseTrace(wire,'stock-diagnostic');
 if(rom.length!==8*1024*1024||trace.model!==r.model||trace.firmwareSha256!==r.firmwareSha256||trace.baselineSha256!==r.baselineSha256)throw Error('Capture/firmware/model mismatch.');
 active(signal);
 const hashes=await Promise.all([digest(rom),digest(base),digest(wire)]);active(signal);
 if(!same(hashes,[r.firmwareSha256,r.baselineSha256,r.captureSha256]))throw Error('Exact reviewed fixture hash mismatch.');
 const guests=new Set();
 async function boot(checkpoint){
  active(signal);const g=await openColorIrDisposable({binary:wasm,firmware:rom,review:{model:r.model,firmwareSha256:r.firmwareSha256},disposableConsent:true});guests.add(g);
  active(signal);g.restore(checkpoint);if(!same(g.capture(),checkpoint))throw Error('Fresh native checkpoint did not reproduce exactly.');return g;
 }
 try{
  const g=await boot(base);const beforeFrame=g.frame();
  if(!g.attach(trace.attach))throw Error('Native model-specific attach refused.');
  const result=await execute(trace,{...g,advance:us=>g.tick(us)},signal);active(signal);
  if(!g.detach()||g.state()!=='detached')throw Error('Native transfer did not end quiet. Discard.');
  active(signal);const displaced=g.capture(),afterFrame=g.frame();
  const cold=await boot(displaced),rollback=await boot(base);active(signal);
  const postHash=await digest(displaced);active(signal);
  return Object.freeze({receipt:Object.freeze({stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:r.model,revision:r.revision,...result,baselineSha256:r.baselineSha256,displacedSha256:postHash,checkpointChanged:postHash!==r.baselineSha256,coldCheckpointExact:true,rollbackCheckpointExact:true,nativeMenuObserved:false,guestVerified:false,unlocks:false}),displaced:displaced.slice(),beforeFrame:beforeFrame.slice(),afterFrame:afterFrame.slice(),coldFrame:cold.frame(),rollbackFrame:rollback.frame()});
 }finally{for(const g of guests)g.free();}
}
