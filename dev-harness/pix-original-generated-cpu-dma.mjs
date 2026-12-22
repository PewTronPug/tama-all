// Generated-only original Pix diagnostic: real Thumb CPU reads the native
// CSC DMA recipient SRAM and copies it to disjoint guest RAM. No QR code,
// guest scanner state, stock firmware, camera consent or shelf save access.
import {createPixVirtualCamera} from '../tests/pix/pix-virtual-camera.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
import {fixedOriginalPixTamaCodeFrame} from './pix-tamacode-download-reference.mjs';
const PIN='295323665fd507b1b834a569a63813d54c21fa745275951936fc1ac1278b0564';
const PIXELS=192*144,BLOCK=192*8*2,DEST=0x18000000,OUT=[0x18002000,0x18004000];
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
let nonce=0;
function generatedBoot(fullFrame=false){
 const b=new Uint8Array(0x800000),d=new DataView(b.buffer);
 b.set(new TextEncoder().encode('SNC7320'));
 for(const [off,x] of [[0x1f8,0x5a5a0033],[0x10,0x10001000],[0x14,0x100],[0x1000,0x20005000],[0x1004,0x21]])d.setUint32(off,x,true);
 let p=0x1020,fix=[];
 const emit=x=>{d.setUint16(p,x,true);p+=2};
 const literal=(r,x)=>{fix.push([p,r,x]);emit(0);};
 literal(0,0x40025000);literal(1,0x8000);emit(0x6001); // CAP enable
 if(fullFrame){
  // Native repeated copy keeps r4 as the contiguous output cursor, r5
  // as the block count and never relies on host-written guest registers.
  literal(4,OUT[0]);emit(0x2512);
  const loop=p;
  literal(0,0x40026108);emit(0x2101);emit(0x6001);
  literal(0,0x40026110);literal(1,DEST);emit(0x6001);
  literal(1,BLOCK);emit(0x6041);emit(0x2101);emit(0x6081);
  emit(0x6881);emit(0x2900);emit(0xd1fc);
  literal(0,DEST);emit(0x4621);literal(2,BLOCK/4); // mov r1,r4
  emit(0xc808);emit(0xc108);emit(0x3a01);emit(0xd1fb);
  emit(0x460c);emit(0x3d01); // mov r4,r1; subs r5,1
  const delta=(loop-(p+4))/2;
  if(!Number.isInteger(delta)||delta<-128||delta>127)throw Error('Thumb loop branch range');
  emit(0xd100|(delta&255));
 } else for(const dst of OUT){
  literal(0,0x40026108);emit(0x2101);emit(0x6001); // source busy
  literal(0,0x40026110);literal(1,DEST);emit(0x6001); // output addr
  literal(1,BLOCK);emit(0x6041);emit(0x2101);emit(0x6081); // size, output busy
  emit(0x6881);emit(0x2900);emit(0xd1fc); // poll output busy until native DMA clears
  literal(0,DEST);literal(1,dst);literal(2,BLOCK/4);
  emit(0xc808);emit(0xc108);emit(0x3a01);emit(0xd1fb); // LDMIA/STMIA 768 native words
 }
 literal(0,0x40025000);emit(0x2100);emit(0x6001); // guest disables CAP
 const terminal=p-0x1000;emit(0xe7fe);
 p=(p+3)&~3;
 for(const [at,r,x] of fix){
  const offset=(p-((at+4)&~3))/4;
  if(!Number.isInteger(offset)||offset<0||offset>255)throw Error('Thumb fixture literal range');
  d.setUint16(at,0x4800|(r<<8)|offset,true);d.setUint32(p,x,true);p+=4;
 }
 return {b,terminal};
}
function pattern(corrupt){
 const frame=new Uint16Array(PIXELS);for(let i=0;i<frame.length;i++)frame[i]=(i*193+39)&65535;
 if(corrupt)frame[BLOCK/2]^=1;
 return frame;
}
function bytes(frame){const out=new Uint8Array(frame.length*2),v=new DataView(out.buffer);for(let i=0;i<frame.length;i++)v.setUint16(i*2,frame[i],true);return out;}
function ramWitness(g,fullFrame=false){
 const cp=g.core.save();
 try{
  const decoded=new TextDecoder(),header=JSON.parse(decoded.decode(cp)),state=JSON.parse(decoded.decode(Uint8Array.from(header.payload)));
  if(state.edition!=='Pix')throw Error('Native original Pix save edition missing.');
  const ram=state.machine.sram;
  if(!Array.isArray(ram)||ram.length!==262144)throw Error('Original Pix native SRAM layout differs.');
  return fullFrame?[Uint8Array.from(ram.slice(OUT[0]-DEST,OUT[0]-DEST+PIXELS*2))]:OUT.map(a=>Uint8Array.from(ram.slice(a-DEST,a-DEST+BLOCK)));
 }finally{cp.fill(0);}
}
function quiet(g){
 const d=g.camera.captureDiagnostics();
 return !d.captureRunning&&!d.dmaTransferring&&!d.frameState.incomingFrameReady&&!d.frameState.latchedFrameReady;
}
export async function proveOriginalPixGeneratedCpuDma(options={}){
 const {binary,caseId='normal'}=options;
 if(Object.keys(options).some(k=>!['binary','caseId'].includes(k))||!['normal','corrupt','cancel','no-frame'].includes(caseId)||
   nativeByteLength(binary)<=0||nativeByteLength(binary)>8*1024*1024)throw Error('Require generated-only original Pix diagnostic options.');
 const wasm=new Uint8Array(binary),{b:rom,terminal}=generatedBoot(),guests=new Set(),snapshots=[];
 const dispose=g=>{if(g){guests.delete(g);g.camera?.close();g.core.free();}};
 async function open(){
  const m=await import('../tests/pix/pkg/pocketpet_wasm.js?generatedCpuCamera='+nonce++);
  await m.default({module_or_path:wasm});
  const core=new m.BrowserCore(),g={core,camera:null};guests.add(g);
  core.load(14,rom,0,false);const raw=m.pixCameraExports();raw.pix_take_rtc_wake_edge();g.camera=createPixVirtualCamera(raw);
  return g;
 }
 function snap(g){
  if(!quiet(g))throw Error('Refuse active DMA or attached generated input checkpoint.');
  const cp=g.core.save(),lcd=g.core.frame({composeCameraGuide:true});snapshots.push(cp,lcd);
  return {cp,lcd,pc:g.core.program_counter(),cycles:g.core.execution_cycles()};
 }
 async function fresh(s){
  const g=await open();g.core.restoreRaw(s.cp);
  const q=snap(g);
  if(!eq(s.cp,q.cp)||!eq(s.lcd,q.lcd)||s.pc!==q.pc||s.cycles!==q.cycles)throw Error('Native original Pix fresh checkpoint mismatch.');
  return g;
 }
 try{
  if(await sha(wasm)!==PIN)throw Error('Original Pix native runtime pin mismatch.');
  let g=await open(),base=snap(g),baselineDigest=await sha(base.cp);
  const frame=pattern(caseId==='corrupt'),reference=bytes(pattern(false));
  if(caseId!=='no-frame')g.camera.setFrame(frame);
  g.camera.tick(g.core,5000);
  const armed=g.camera.captureDiagnostics();
  if(!armed.captureRunning||!armed.sourceBusy||!armed.outputBusy||armed.transfers!==0)throw Error('Actual guest did not arm original Pix native DMA.');
  let pendingCheckpointRejected=false;
  try{snap(g);}catch{pendingCheckpointRejected=true;}
  if(!pendingCheckpointRejected)throw Error('Active DMA/attached generated frame checkpoint admitted.');
  if(caseId==='cancel'){
   g.camera.setFrame(null);if(quiet(g))throw Error('Clearing frame falsely made active receiver quiet.');
   const canceledCycles=String(g.core.execution_cycles());dispose(g);g=await fresh(base);
   return Object.freeze({model:'pix',stamp:'SYNTHETIC TEST ONLY',caseId,pendingCheckpointRejected,canceledCycles,rollbackExact:true,stockScanVerified:false,opticalScanStateConfirmed:false,unlocks:false});
  }
  g.camera.tick(g.core,5000);
  const middle=g.camera.captureDiagnostics();
  if(middle.transfers!==1||!middle.dmaReady||!middle.captureRunning)throw Error('Second actual CPU DMA block not armed after first.');
  g.camera.tick(g.core,5000);
  const done=g.camera.captureDiagnostics();
  if(done.transfers!==2||done.captureRunning||done.dmaTransferring||g.core.program_counter()!==terminal)throw Error('Actual original CPU did not reach quiet two-block terminal.');
  g.camera.setFrame(null);
  let observed=ramWitness(g),expected=[reference.slice(0,BLOCK),reference.slice(BLOCK,2*BLOCK)];
  const match=observed.map((v,i)=>eq(v,expected[i]));
  if(caseId==='normal'&&(!match[0]||!match[1])||caseId==='corrupt'&&(!match[0]||match[1]||observed[1][0]!== (expected[1][0]^1)||!eq(observed[1].subarray(1),expected[1].subarray(1)))||
    caseId==='no-frame'&&(match[0]||match[1]||g.camera.source!=='test'||observed[0][0]!==0||observed[0][1]!==0xf8))
    throw Error('Native CPU SRAM output unexpected for generated optical case.');
  const displaced=snap(g),displacedDigest=await sha(displaced.cp),terminalCycles=String(displaced.cycles);
  if(displacedDigest===baselineDigest)throw Error('Native state did not advance.');
  dispose(g);g=await fresh(displaced);const restored=ramWitness(g);
  if(!restored.every((v,i)=>eq(v,observed[i])))throw Error('Fresh original Pix CPU SRAM outputs differ.');
  dispose(g);g=await fresh(base);if(!ramWitness(g).every(v=>v.every(x=>x===0)))throw Error('Restored initial native CPU RAM not zero.');
  const retain=await fresh(displaced);if(!ramWitness(retain).every((v,i)=>eq(v,observed[i])))throw Error('Retained displaced native checkpoint differs.');
  return Object.freeze({model:'pix',stamp:'SYNTHETIC TEST ONLY',caseId,actualGuestCpuCopiedBytes:BLOCK*2,actualNativeDmaBlocks:done.transfers,match,pendingCheckpointRejected,
   baselineCycles:String(base.cycles),terminalCycles,terminalPC:terminal,baselineDigest,displacedDigest,freshNativeStateExact:true,freshNativeLcdExact:true,rollbackExact:true,displacedRetained:true,
   cameraConsentRequested:false,inputSource:caseId==='no-frame'?'internal-bars':'generated-pattern',stockScanVerified:false,opticalScanStateConfirmed:false,unlocks:false});
 }finally{for(const g of guests)dispose(g);for(const s of snapshots)s.fill(0);rom.fill(0);wasm.fill(0);}
}

const PRIVATE_REFERENCE_RGB565_SHA='ee5157220053b8ae1fa980015572a62eeaae48f819ab032be3a8848ccd3d2b2c';
// Optional private, separately reviewed optical reference with an exact
// SHA. This is pixel transport only: it does not decode or recognize QR
// content and cannot be used with any other firmware or image.
async function runOriginalPixGeneratedFullFrame(options={},fixedCode=null,coldMode=null,coldSaved=null){
 const {binary,reference,approvedReference=false,returnNativeReference=false}=options;
 if(Object.keys(options).some(k=>!['binary','reference','approvedReference','returnNativeReference'].includes(k))||
   nativeByteLength(binary)<=0||nativeByteLength(binary)>8*1024*1024||
   (reference!==undefined?(approvedReference!==true||nativeByteLength(reference)!==PIXELS*2):approvedReference!==false||returnNativeReference!==false)||typeof returnNativeReference!=='boolean')
   throw Error('Require fixed generated original Pix full frame, or exact private reviewed optical reference.');
 const wasm=new Uint8Array(binary),{b:rom,terminal}=generatedBoot(true),input=fixedCode?new Uint8Array(fixedCode.frame):reference===undefined?bytes(pattern(false)):new Uint8Array(reference);
 const guests=new Set(),snapshots=[];
 const dispose=g=>{if(g){guests.delete(g);g.camera?.close();g.core.free();}};
 async function open(){
  const m=await import('../tests/pix/pkg/pocketpet_wasm.js?generatedCpuFullCamera='+nonce++);await m.default({module_or_path:wasm});
  const core=new m.BrowserCore(),g={core,camera:null};guests.add(g);
  core.load(14,rom,0,false);const raw=m.pixCameraExports();raw.pix_take_rtc_wake_edge();g.camera=createPixVirtualCamera(raw);return g;
 }
 function snap(g){if(!quiet(g))throw Error('Refuse active DMA checkpoint.');const cp=g.core.save(),lcd=g.core.frame({composeCameraGuide:true});snapshots.push(cp,lcd);
  return {cp,lcd,pc:g.core.program_counter(),cycles:g.core.execution_cycles()};}
 async function fresh(s){const g=await open();g.core.restoreRaw(s.cp);const q=snap(g);
  if(!eq(s.cp,q.cp)||!eq(s.lcd,q.lcd)||s.pc!==q.pc||s.cycles!==q.cycles)throw Error('Native original full-frame fresh restore mismatch.');return g;}
 try{
  const inputSha=await sha(input);
  if(await sha(wasm)!==PIN||reference!==undefined&&inputSha!==PRIVATE_REFERENCE_RGB565_SHA)throw Error('Native runtime or private reference pin mismatch.');
  let g=await open();const base=snap(g),frame=new Uint16Array(PIXELS),v=new DataView(input.buffer);
  for(let i=0;i<frame.length;i++)frame[i]=v.getUint16(i*2,true);
  g.camera.setFrame(frame);frame.fill(0);
  g.camera.tick(g.core,5000);
  const counts=[];
  for(let i=1;i<=18;i++){
   const before=g.camera.captureDiagnostics();if(!before.captureRunning||!before.dmaReady||before.transfers!==i-1)throw Error('Full frame guest lost native capture rendezvous.');
   g.camera.tick(g.core,5000);counts.push(g.camera.transfers);
  }
  if(g.camera.transfers!==18||g.core.program_counter()!==terminal||g.camera.captureDiagnostics().captureRunning)throw Error('Full frame native CPU terminal mismatch.');
  g.camera.setFrame(null);const [observed]=ramWitness(g,true);
  if(!eq(observed,input))throw Error('Full frame native CPU copied pixels differ.');
  const terminalState=snap(g);dispose(g);g=await fresh(terminalState);const [reload]=ramWitness(g,true);
  if(!eq(reload,input))throw Error('Fresh native full frame differs.');
  dispose(g);g=await fresh(base);if(!ramWitness(g,true)[0].every(v=>v===0))throw Error('Full frame rollback did not recover native initial RAM.');
  const retained=await fresh(terminalState);if(!eq(ramWitness(retained,true)[0],input))throw Error('Retained native frame differs.');
  if(coldMode==='export')return {baseline:base.cp.slice(),displaced:terminalState.cp.slice()};
  if(coldMode==='verify'){
   if(!eq(coldSaved.baseline,base.cp)||!eq(coldSaved.displaced,terminalState.cp))throw Error('Exact fixed generated original Pix cold checkpoint mismatch.');
   const x=await fresh({...terminalState,cp:coldSaved.displaced}),y=await fresh({...base,cp:coldSaved.baseline});
   if(!eq(ramWitness(x,true)[0],input)||!ramWitness(y,true)[0].every(v=>v===0))throw Error('Cold native original Pix QR RAM mismatch.');
   return {stamp:'SYNTHETIC TEST ONLY',model:'pix',coldBaseline:true,coldDisplaced:true,stockScanVerified:false,unlocks:false};
  }
  const result=Object.freeze({model:'pix',stamp:'SYNTHETIC TEST ONLY',privateOpticalReference:reference!==undefined,actualNativeDmaBlocks:18,actualGuestCpuCopiedBytes:PIXELS*2,
   nativeRamSha256:await sha(observed),inputSha256:inputSha,counts,terminalPC:terminal,terminalCycles:String(terminalState.cycles),
   freshNativeStateExact:true,freshNativeLcdExact:true,rollbackExact:true,displacedRetained:true,cameraConsentRequested:false,stockScanVerified:false,opticalScanStateConfirmed:false,unlocks:false,
   ...(returnNativeReference||fixedCode?{nativeOpticalReference:new Uint8Array(observed)}:{}),
   ...(fixedCode?{generatedTamaCode:true,codeCase:fixedCode.caseId,formatReference:fixedCode.receipt,generatedPayload:new Uint8Array(fixedCode.payload)}:{})});
  return result;
 }finally{for(const g of guests)dispose(g);for(const s of snapshots)s.fill(0);rom.fill(0);wasm.fill(0);input.fill(0);}
}

export async function proveOriginalPixGeneratedFullFrame(options={}){return runOriginalPixGeneratedFullFrame(options);}
// External byte/frame input remains impossible on this route. The reference
// module produces the same fixed generated code locally in every run.
export async function proveOriginalPixGeneratedTamaCode(options={}){
 if(!options||Reflect.ownKeys(options).some(k=>!['binary','caseId'].includes(k))||!Object.hasOwn(options,'binary'))throw Error('Fixed generated original Pix Tama Code diagnostic only.');
 const d=Object.getOwnPropertyDescriptors(options);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||nativeByteLength(d.binary.value)<=0||nativeByteLength(d.binary.value)>8*1024*1024)throw Error('Fixed generated original Pix Tama Code diagnostic only.');
 const binary=new Uint8Array(d.binary.value);let code;
 try{code=await fixedOriginalPixTamaCodeFrame(d.caseId?.value??'intact');return await runOriginalPixGeneratedFullFrame({binary},code);}
 finally{binary.fill(0);code?.payload.fill(0);code?.frame.fill(0);}
}

function ownedOriginalQrCold(options,verify){
 const keys=verify?['binary','saved']:['binary'];
 if(!options||Reflect.ownKeys(options).length!==keys.length||!keys.every(k=>Object.hasOwn(options,k)))throw Error('Fixed generated original Pix QR cold input only.');
 const d=Object.getOwnPropertyDescriptors(options);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||nativeByteLength(d.binary.value)<1||nativeByteLength(d.binary.value)>8*1024*1024)throw Error('Fixed generated original Pix QR cold input only.');
 const binary=new Uint8Array(d.binary.value);
 if(!verify)return {binary};
 const s=d.saved.value;if(!s||Reflect.ownKeys(s).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(s,k)))throw Error('Fixed generated original Pix QR cold checkpoints only.');
 const fields=Object.getOwnPropertyDescriptors(s);
 if(Object.values(fields).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)<1||nativeByteLength(x.value)>32*1024*1024))throw Error('Fixed generated original Pix QR cold checkpoints only.');
 return {binary,saved:{baseline:new Uint8Array(fields.baseline.value),displaced:new Uint8Array(fields.displaced.value)}};
}
async function runOriginalQrCold(options,verify){
 const {binary,saved}=ownedOriginalQrCold(options,verify);let code;
 try{code=await fixedOriginalPixTamaCodeFrame('intact');return await runOriginalPixGeneratedFullFrame({binary},code,verify?'verify':'export',saved);}
 finally{binary.fill(0);code?.frame.fill(0);code?.payload.fill(0);saved?.baseline.fill(0);saved?.displaced.fill(0);}
}
export async function generatedOriginalPixQrColdFixture(options){return runOriginalQrCold(options,false);}
export async function verifyOriginalPixQrCold(options){return runOriginalQrCold(options,true);}
