// Private Plus Color receiver-input diagnostic. Physical capture is an external
// prerequisite. No guessed packet encoder, item writer, or approval state.
import {nativeByteLength} from './native-byte-length.mjs';
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const clone=(x,max)=>{if(!int(nativeByteLength(x),1,max))throw Error('Invalid bounded fixture');return new Uint8Array(x);};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const check=s=>{if(s?.aborted)throw Error('Canceled Plus Color diagnostic; discard.');};
export function parsePlusColorGpioCapture(data){
 const t=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(clone(data,1024*1024)));
 if(!exact(t,['schema','model','format','firmwareSha256','baselineSha256','steps'])||
   t.schema!=='pluscolor-measured-gpio-receive-v1'||t.model!=='pluscolor'||t.format!=='CCP1'||
   !hash(t.firmwareSha256)||!hash(t.baselineSha256)||!Array.isArray(t.steps)||!int(t.steps.length,1,8192))
  throw Error('Exact Plus Color GPIO / CCP1 capture required.');
 let at=0,totalUs=0,groups=0,pulses=0,pending=0,finalEdge=0,mask=0;
 for(const s of t.steps){
  if(!s||s.at!==at)throw Error('Noncontiguous captured cycle boundary.');
  if(s.op==='tick'){
   if(!exact(s,['op','at','amountUs','after'])||!int(s.amountUs,1,8000)||!int(s.after,at+1,100000000))throw Error('Invalid captured CPU tick.');
   totalUs+=s.amountUs;if(totalUs>30_000_000)throw Error('Capture exceeds bounded test duration.');at=s.after;
  }else if(s.op==='keys'){
   if(!exact(s,['op','at','mask'])||!int(s.mask,0,7))throw Error('Explicit native A/B/C state required.');mask=s.mask;
  }else if(s.op==='edges'){
   if(pending||!exact(s,['op','at','edges'])||!Array.isArray(s.edges)||!int(s.edges.length,2,32)||s.edges.length%2)throw Error('One bounded complete alternating GPIO group at a time.');
   let prev=at;
   for(let i=0;i<s.edges.length;i++){
    const e=s.edges[i];if(!exact(e,['at','high'])||!int(e.at,prev+1,Math.min(at+1000000,100000000))||e.high!==Boolean(i%2))throw Error('Invalid measured idle-high GPIO edge.');
    prev=e.at;
   }
   pending=s.edges.length;finalEdge=prev;pulses+=pending;groups++;
  }else if(s.op==='drained'){
   if(!exact(s,['op','at','observed'])||!pending||at<finalEdge||s.observed!==pending)throw Error('Require complete observed GPIO edge group after final edge.');pending=0;
  }else throw Error('Only captured native ticks, keys, GPIO edges and drain boundaries are admitted.');
 }
 if(pending||!groups||!totalUs||mask!==0||pulses>262144)throw Error('Complete measured edge groups and released controls required.');
 return {trace:t,cycles:at,groups,pulses};
}
export async function inspectAuthorizedPlusColorGpio({binary,firmware,baseline,capture,review,authorized,signal,fixtureMode='authorized-stock-diagnostic'}={}){
 const r=review&&{...review};
 if(!['synthetic','authorized-stock-diagnostic'].includes(fixtureMode)||authorized!==true||!exact(r,['model','format','revision','firmwareSha256','baselineSha256','captureSha256'])||r.model!=='pluscolor'||r.format!=='CCP1'||
  typeof r.revision!=='string'||!r.revision.trim()||r.revision.length>120||![r.firmwareSha256,r.baselineSha256,r.captureSha256].every(hash))throw Error('Distinct authorized Plus Color review required.');
 const rom=clone(firmware,0x400000),base=clone(baseline,16*1024*1024),wire=clone(capture,1024*1024),wasm=clone(binary,1024*1024),guests=new Set();
 let displaced=null;
 async function boot(cp){
  check(signal);const g=await openDisposablePlusGpio({binary:wasm,firmware:rom,review:{model:'pluscolor',firmwareSha256:r.firmwareSha256,traceSha256:r.captureSha256},disposableConsent:true});
  guests.add(g);check(signal);g.restore(cp);if(!same(g.capture(),cp))throw Error('Fresh native Plus Color checkpoint recapture mismatch.');return g;
 }
 try{
  const {trace:t,cycles,groups,pulses}=parsePlusColorGpioCapture(wire);
  if(rom.length!==0x400000||String.fromCharCode(...base.subarray(0,4))!=='CCP1'||t.firmwareSha256!==r.firmwareSha256||t.baselineSha256!==r.baselineSha256)throw Error('Cross-model or unmatched baseline/firmware rejected.');
  check(signal);const hashes=await Promise.all([digest(rom),digest(base),digest(wire)]);check(signal);
  if(!same(hashes,[r.firmwareSha256,r.baselineSha256,r.captureSha256]))throw Error('Reviewed capture digest mismatch.');
  const g=await boot(base),start=g.cycles(),beforeFrame=g.frame();
  let observedGroups=0,observedEdges=0,steps=0;const at=()=>g.cycles()-start;
  for(const s of t.steps){
   check(signal);if(at()!==BigInt(s.at))throw Error('Native cycle boundary differs from capture.');
   if(s.op==='tick'){g.tick(s.amountUs);if(at()!==BigInt(s.after))throw Error('Native CPU timing differs from capture.');}
   else if(s.op==='keys')g.input(s.mask);
   else if(s.op==='edges'){
    if(!g.schedule(s.edges.map(e=>({at:start+BigInt(e.at),high:e.high}))))throw Error('Original GPIO receiver refused measured schedule.');
   }else if(s.op==='drained'){
    if(g.state()!=='idle'||g.observed()!==s.observed)throw Error('Native guest did not sample every measured GPIO edge; discard.');
    observedGroups++;observedEdges+=g.observed();
   }
   if(g.state()==='discard-required')throw Error('Native GPIO missed an edge; discard.');
   if(++steps%16===0){await new Promise(resolve=>setTimeout(resolve,0));check(signal);}
  }
  check(signal);if(g.state()!=='idle'||observedGroups!==groups||observedEdges!==pulses||at()!==BigInt(cycles))throw Error('Incomplete native receive; discard.');
  displaced=g.capture();const afterFrame=g.frame(),fresh=await boot(displaced),rollback=await boot(base),displacedHash=await digest(displaced);check(signal);
  return {receipt:Object.freeze({stamp:fixtureMode==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'pluscolor',format:'CCP1',revision:r.revision,steps,cycles:String(cycles),groups,observedEdges,baselineSha256:r.baselineSha256,displacedSha256:displacedHash,checkpointChanged:displacedHash!==r.baselineSha256,freshNativeCheckpointExact:true,rollbackNativeCheckpointExact:true,nativeMenuObserved:false,browserColdReloadObserved:false,physicalIrVerified:false,guestVerified:false,unlocks:false}),displaced:displaced.slice(),beforeFrame,afterFrame,coldFrame:fresh.frame(),rollbackFrame:rollback.frame()};
 }finally{for(const g of guests)g.free();rom.fill(0);base.fill(0);wire.fill(0);displaced?.fill(0);}
}
