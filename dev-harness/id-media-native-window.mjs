// Private standard iD diagnostic: observes actual CPU/LCD/checkpoints, never attaches IR or writes media.
import {openIdStockNative, ID_STOCK_SHA} from './id-stock-native.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const routes=['ordinary-ir','photo-dress','photo-background','movie-play'];
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const exact=(x,k)=>x&&Reflect.ownKeys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
export async function observeIdMediaWindows({binary,firmware,firmwareSha256,authorized,plans,generated=false,signal}={}){
 if(authorized!==true||!hash(firmwareSha256)||nativeByteLength(firmware)!==0x400000||
    !int(nativeByteLength(binary),1,1024*1024)||!exact(plans,routes)||typeof generated!=='boolean')throw Error('Require local authorized standard iD, exact 4 MiB, bounded native Uint8Array executable, and four distinct plans.');
 const live=()=>{if(signal?.aborted)throw Error('Canceled native iD observation.');};
 const signatures=new Set(),frames=new Set();
 const work=routes.map(route=>{
  const plan=plans[route];
  if(!exact(plan,['steps','reviewedFrameSha256'])||!Array.isArray(plan.steps)||!int(plan.steps.length,2,128)||
     (generated ? plan.reviewedFrameSha256!==null : !hash(plan.reviewedFrameSha256)))throw Error('Require separate reviewed native LCD cue and bounded steps.');
  const steps=plan.steps.map(s=>{
   if(!exact(s,['mask','cycles'])||!int(s.mask,0,7)||!int(s.cycles,1,200000))throw Error('Inputs must be native buttons and positive bounded ticks.');
   return {mask:s.mask,cycles:s.cycles};
  });
  if(steps.at(-1).mask!==0||steps.reduce((n,s)=>n+s.cycles,0)>8_000_000)throw Error('Release controls and keep each route bounded.');
  const signature=JSON.stringify(steps);
  if(signatures.has(signature)||(!generated&&frames.has(plan.reviewedFrameSha256)))throw Error('Do not relabel the same route or LCD evidence.');
  signatures.add(signature);frames.add(plan.reviewedFrameSha256);
  return {route,steps,reviewedFrameSha256:plan.reviewedFrameSha256};
 });
 const rom=new Uint8Array(firmware),wat=new Uint8Array(binary);
 try{
  live();const firmwarePin=await sha(rom);live();const softwarePin=await sha(wat);live();
  if(firmwarePin!==firmwareSha256||softwarePin!==ID_STOCK_SHA)throw Error('Local iD firmware or native tool fingerprint mismatch.');
  const boot=()=>openIdStockNative({binary:wat,firmware:rom,firmwareSha256,authorized:true});
  const receipts=[];
  for(const p of work){
   live();const a=await boot();let b;
   try{
    live();b=await boot();live();
    const boundaries=[];
    for(let i=0;i<p.steps.length;i++){
     live();const s=p.steps[i];a.input(s.mask);b.input(s.mask);a.tick(s.cycles);b.tick(s.cycles);
     if(a.cycles()!==b.cycles())throw Error('Native cycle disagreement.');
     // Observe only one arm at interior boundaries; final exact checkpoint
     // rejects if sampling affects native state or display outcome.
     const frame=b.frame();try{const h=await sha(frame);live();boundaries.push(h);}finally{frame.fill(0);}
    }
    const fa=a.frame(),fb=b.frame();let final;
    try{final=await sha(fa);live();const observed=await sha(fb);live();if(final!==observed)throw Error('Observer changed terminal display.');}
    finally{fa.fill(0);fb.fill(0);}
    const [ca,cb]=await Promise.all([a.capture(),b.capture()]);live();
    if(ca.stateSha256!==cb.stateSha256||ca.flashSha256!==cb.flashSha256)throw Error('Observer changed exact native checkpoint.');
    if(!generated&&final!==p.reviewedFrameSha256)throw Error('Exact stock native LCD cue not observed.');
    receipts.push({route:p.route,cycles:String(a.cycles()),lcdSamples:boundaries.length,
      changedLcdSamples:boundaries.filter((v,i)=>i&&v!==boundaries[i-1]).length,nativeStateParity:true,reviewedCueMatched:!generated});
   }finally{a.free();b?.free();}
  }
  live();return {evidence:generated?'GENERATED NATIVE PARITY ONLY':'LOCAL STOCK LCD DIAGNOSTIC ONLY',routes:receipts,
   transportObserved:false,mediaReceived:false,guestVerified:false,unlocks:false};
 }finally{rom.fill(0);wat.fill(0);}
}
