// Distinct exact reviewed 4U/4U+ captured paced air-response replay.
// This is a private diagnostic, never proof of a stock feature or actual RF.
import {nativeByteLength} from './native-byte-length.mjs';
import {openDisposablePacedNfcPane} from './nfc-pane-paced-stock.mjs';
const models=Object.freeze({fouru:'4UQ1',fouruplus:'CCP1'});
const hashText=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const copy=(v,cap)=>{if(!integer(nativeByteLength(v),1,cap))throw Error('Invalid bounded paced capture file.');return new Uint8Array(v);};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const live=s=>{if(s?.aborted)throw Error('Canceled paced NFC stock diagnostic; discard.');};
const bytes=(v,cap)=>Array.isArray(v)&&integer(v.length,1,cap)&&v.every(b=>integer(b,0,255));
export function parsePacedNfcCapture({capture,model}){
 const t=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(copy(capture,1024*1024)));
 if(!Object.hasOwn(models,model)||!exact(t,['schema','model','format','firmwareSha256','baselineSha256','steps'])||
  t.schema!=='tama-'+model+'-pn512-paced-stock-diagnostic-v1'||t.model!==model||t.format!==models[model]||
  !hashText(t.firmwareSha256)||!hashText(t.baselineSha256)||!Array.isArray(t.steps)||!integer(t.steps.length,1,8192))throw Error('Exact model-specific paced stock capture schema and checkpoint family required.');
 let at=0,turn=0,outstanding=false,rxFrames=0,receiveBytes=0,txBytes=0,totalUs=0,keyMask=0;
 for(const s of t.steps){
  if(!s||!integer(s.at,0,100_000_000)||s.at!==at)throw Error('Noncontiguous measured native cycle boundary.');
  if(s.op==='tick'){
    if(!exact(s,['op','at','amountUs','after'])||!integer(s.amountUs,1,8000)||!integer(s.after,s.at+1,100_000_000))throw Error('Invalid captured native tick interval.');
    totalUs+=s.amountUs;if(totalUs>30_000_000)throw Error('Capture duration exceeds bounded diagnostic.');at=s.after;
  }else if(s.op==='keys'){
    if(!exact(s,['op','at','mask'])||!integer(s.mask,0,7))throw Error('Use explicitly captured native A/B/C key state only.');keyMask=s.mask;
  }else if(s.op==='tx'){
    if(!exact(s,['op','at','turn','bytes'])||!integer(s.turn,1,0xffffffff)||!bytes(s.bytes,64)||outstanding||s.turn!==turn+1)throw Error('Duplicate or unordered captured host TX turn.');
    turn=s.turn;outstanding=true;txBytes+=s.bytes.length;
  }else if(s.op==='rx'){
    if(!exact(s,['op','at','turn','bytes','appendCrc','delayCycles'])||!outstanding||s.turn!==turn||!bytes(s.bytes,272)||typeof s.appendCrc!=='boolean'||!integer(s.delayCycles,0,1000000))throw Error('Exact matching paced RX bytes, CRC flag, measured delay and turn required.');
    outstanding=false;rxFrames++;receiveBytes+=s.bytes.length+(s.appendCrc?2:0);
  }else throw Error('Only captured native ticks, keys and host TX/RX are allowed; no generated controls.');
 }
 if(!txBytes||!receiveBytes||outstanding||turn!==rxFrames||txBytes>262144||receiveBytes>262144||keyMask!==0||!totalUs)throw Error('Complete bidirectional bounded trace and released controls required.');
 return Object.freeze({trace:t,turns:turn,receiveBytes,txBytes,cycles:at});
}
export async function inspectAuthorizedPacedNfcTrace(options){
 if(!exact(options,['binary','firmware','baseline','capture','review','authorized','signal'])&&!exact(options,['binary','firmware','baseline','capture','review','authorized']))throw Error('Exact disposable reviewed capture inputs required.');
 const {binary,firmware,baseline,capture,review,authorized,signal}=options,r=review&&{...review};
 if(authorized!==true||!exact(r,['model','format','revision','firmwareSha256','baselineSha256','captureSha256'])||!Object.hasOwn(models,r.model)||r.format!==models[r.model]||
    typeof r.revision!=='string'||!r.revision.trim()||r.revision.length>120||![r.firmwareSha256,r.baselineSha256,r.captureSha256].every(hashText))throw Error('Distinct authorized model, checkpoint family and reviewed fixture digests required.');
 const rom=copy(firmware,8*1024*1024),base=copy(baseline,16*1024*1024),wire=copy(capture,1024*1024),wasm=copy(binary,1024*1024);
 const guests=new Set();let resultBytes=null;
 async function boot(checkpoint){
  live(signal);
  const g=await openDisposablePacedNfcPane({binary:wasm,firmware:rom,review:{model:r.model,format:r.format,firmwareSha256:r.firmwareSha256,traceSha256:r.captureSha256},disposableConsent:true});
  guests.add(g);live(signal);g.restore(checkpoint);if(!same(g.capture(),checkpoint))throw Error('Exact same-family native checkpoint restore differs.');return g;
 }
 try{
 const {trace:t,turns,receiveBytes,txBytes,cycles}=parsePacedNfcCapture({capture:wire,model:r.model});
 if(rom.length!==8*1024*1024||String.fromCharCode(...base.subarray(0,4))!==r.format||t.firmwareSha256!==r.firmwareSha256||t.baselineSha256!==r.baselineSha256)throw Error('Refuse cross-variant checkpoint, firmware or trace fingerprint.');
  live(signal);const hashes=await Promise.all([digest(rom),digest(base),digest(wire)]);live(signal);
  if(!same(hashes,[r.firmwareSha256,r.baselineSha256,r.captureSha256]))throw Error('Reviewed paced fixture digest mismatch.');
  const g=await boot(base),beforeFrame=g.frame(),start=g.cycles();if(!g.begin())throw Error('Native paced pane attach refused.');
  let steps=0,observedTurns=0,observedTx=0,offeredBytes=0;
  const at=()=>g.cycles()-start;
  for(const s of t.steps){
   live(signal);if(at()!==BigInt(s.at))throw Error('Measured native host cycle mismatch.');
   if(s.op==='tick'){g.tick(s.amountUs);if(at()!==BigInt(s.after))throw Error('Native CPU timing differs from captured trace.');}
   else if(s.op==='keys')g.input(s.mask);
   else if(s.op==='tx'){
    const v=g.take();if(!v||v.turn!==s.turn||!same(v.bytes,s.bytes))throw Error('Actual native host TX differs from capture.');observedTurns++;observedTx+=v.bytes.length;
   }else if(s.op==='rx'){
    if(!g.offer(s.turn,Uint8Array.from(s.bytes),s.appendCrc,s.delayCycles))throw Error('Native pane refused matching paced response.');offeredBytes+=s.bytes.length+(s.appendCrc?2:0);
   }
   if(g.state()==='discard-required')throw Error('Native paced pane quarantined canceled/overflowed response.');
   if(++steps%16===0){await new Promise(resolve=>setTimeout(resolve,0));live(signal);}
  }
  live(signal);
  const consumed=g.consumption();if(g.take()||!g.finish()||g.state()!=='detached'||consumed.completedTurns!==turns||consumed.receiveBytes!==receiveBytes||
     observedTurns!==turns||observedTx!==txBytes||offeredBytes!==receiveBytes||at()!==BigInt(cycles))throw Error('Native guest did not drain every captured paced response and return quiet; discard.');
  resultBytes=g.capture();const afterFrame=g.frame(),fresh=await boot(resultBytes),rollback=await boot(base),postHash=await digest(resultBytes);live(signal);
  const receipt=Object.freeze({stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:r.model,format:r.format,revision:r.revision,steps,turns,receiveBytes,txBytes,cycles:String(cycles),allCapturedResponsesConsumed:true,baselineSha256:r.baselineSha256,displacedSha256:postHash,checkpointChanged:postHash!==r.baselineSha256,freshNativeCheckpointExact:true,rollbackNativeCheckpointExact:true,browserColdReloadObserved:false,nativeMenuObserved:false,rfVerified:false,guestVerified:false,unlocks:false});
  return {receipt,displaced:resultBytes.slice(),beforeFrame,afterFrame,coldFrame:fresh.frame(),rollbackFrame:rollback.frame()};
 }finally{for(const g of guests)g.free();rom.fill(0);base.fill(0);wire.fill(0);resultBytes?.fill(0);}
}
