// Separate native My Lab source CPU with native panel peripherals, generated
// only, interoperating with the pinned full Paradise candidate. No stock
// loader, compatibility header, user key, APPDATA or game transfer proof.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {inspectParadiseNativeWire,checkParadiseNativeSession} from './paradise-link-quiet.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const LAB_PIN='b559436c06c30e991ccae9f4a7db5886907a836830259b0355e38042d0033be8';
const BASE=0x80,N=24,BURST=12,RAM=0x18004000,STEP=50;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const packets=[Array.from({length:N},(_,i)=>(0x31+i*37)&255),Array.from({length:N},(_,i)=>(0xa6-i*29)&255)];
function paradiseFirmware(){
 const rom=new Uint8Array(16*1024*1024),v=new DataView(rom.buffer),ops=[0,0];
 v.setUint32(0,0x20005000,true);v.setUint32(4,BASE|1,true);
 for(let j=0;j<N;j+=BURST){
  for(let i=0;i<BURST;i++)ops.push(0x2100|packets[0][j+i],0x6001);
  for(let i=0;i<BURST;i++)ops.push(0x6942,0x2301,0x421a,0xd0fb,0x6804,0x702c|(i<<6));
  ops.push(0x3500|BURST);
 }
 const terminal=BASE+2*ops.length;ops.push(0xe7fe);if(ops.length%2)ops.push(0x46c0);
 const lit=BASE+2*ops.length;
 ops[0]=0x4800|((lit-(BASE+4))>>2);ops[1]=0x4d00|((lit+4-((BASE+2+4)&~3))>>2);
 ops.forEach((op,i)=>v.setUint16(BASE+2*i,op,true));v.setUint32(lit,0x4000b000,true);v.setUint32(lit+4,RAM,true);return {rom,terminal};
}
function strict(input){
 if(!input||Reflect.ownKeys(input).some(k=>!['js','wasm','labWasm','fault','captureColdFixture'].includes(k))||!['js','wasm','labWasm'].every(k=>Object.hasOwn(input,k)))throw Error('Only fixed generated native My Lab/Paradise software diagnostic.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated native diagnostic values only.');
 const f=d.fault?.value??'none',captureColdFixture=d.captureColdFixture?.value??false;if(typeof captureColdFixture!=='boolean'||captureColdFixture&&f!=='none'||!['none','cancel','corrupt','truncate'].includes(f)||nativeByteLength(d.labWasm.value)<1||nativeByteLength(d.labWasm.value)>2*1024*1024)throw Error('Unknown generated My Lab software or fault.');
 return {js:d.js.value,wasm:d.wasm.value,labWasm:d.labWasm.value,fault:f,captureColdFixture};
}
export async function proveGeneratedNativeMyLabParadise(input={}){
 const {js,wasm,labWasm,fault,captureColdFixture}=strict(input),labBytes=new Uint8Array(labWasm),{rom,terminal}=paradiseFirmware(),guests=new Set(),snapshots=[];
 const need=(x,msg)=>{if(!x)throw Error(msg);};
 try{
  need(await sha(labBytes)===LAB_PIN,'Exact generated native My Lab runtime pin required.');
  const labModule=await WebAssembly.compile(labBytes);
  need(WebAssembly.Module.imports(labModule).length===0&&WebAssembly.Module.exports(labModule).every(x=>x.name==='memory'||x.name==='__data_end'||x.name==='__heap_base'||x.name.startsWith('lab_native_')),'Unexpected native My Lab diagnostic ABI.');
  const {BrowserCore}=await openCompiledLinkRoomRuntime({js,wasm});
  async function openLab(){
   const {exports:e}=await WebAssembly.instantiate(labModule,{});guests.add({kind:'lab',e});
   need(e.lab_native_open()===1&&e.lab_native_width()===160&&e.lab_native_height()===128,'Native My Lab generated CPU/panel refused.');
   return e;
  }
  const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
  function closeLab(e){for(const g of guests)if(g.kind==='lab'&&g.e===e){guests.delete(g);e.lab_native_close();new Uint8Array(e.memory.buffer).fill(0);return;}}
  function openParadise(){const g=new BrowserCore();guests.add(g);g.load(0,rom,0,false);return g;}
  function closeParadise(g){if(guests.delete(g))g.free();}
  const labWire=e=>Array.from({length:9},(_,i)=>Number(e.lab_native_wire(i)));
  const labRam=e=>view(e,e.lab_native_ram(),N).slice(),labLcd=e=>view(e,e.lab_native_lcd(),160*128*4).slice();
  function labSnapshot(e){
   const n=e.lab_native_save();need(n>0,'Native My Lab generated checkpoint requires exact quiet baseline/terminal.');
   const bytes=view(e,e.lab_native_buffer(),n).slice(),lcd=labLcd(e);snapshots.push(bytes,lcd);
   return {bytes,lcd,cycles:String(e.lab_native_cycles()),pc:e.lab_native_pc()};
  }
  function paradiseSnapshot(g){const bytes=g.save(),lcd=new Uint8Array(g.frame());snapshots.push(bytes,lcd);return {bytes,lcd,cycles:String(g.execution_cycles()),pc:g.program_counter()};}
  function paradiseRam(q){const dec=new TextDecoder(),p=JSON.parse(dec.decode(q.bytes)),m=JSON.parse(dec.decode(Uint8Array.from(p.payload))).machine;return {ram:m.sram.slice(RAM-0x18000000,RAM-0x18000000+N),pages:Object.keys(m.pages_flash),cursor:m.regs.r[5]};}
  async function freshLab(s){const e=await openLab();need(e.lab_native_reserve(s.bytes.length)===1,'Fresh My Lab native checkpoint buffer refused.');
   view(e,e.lab_native_buffer(),s.bytes.length).set(s.bytes);need(e.lab_native_restore()===1,'Fresh My Lab generated checkpoint restore refused.');
   const q=labSnapshot(e);need(equal(q.bytes,s.bytes)&&equal(q.lcd,s.lcd)&&q.cycles===s.cycles&&q.pc===s.pc,'Fresh My Lab native checkpoint/LCD/CPU differs.');return e;}
  function freshParadise(s){const g=openParadise();g.restore(s.bytes);const q=paradiseSnapshot(g);need(equal(q.bytes,s.bytes)&&equal(q.lcd,s.lcd)&&q.cycles===s.cycles&&q.pc===s.pc,'Fresh Paradise native checkpoint/LCD/CPU differs.');return g;}
  const p=openParadise(),l=await openLab(),beforeP=paradiseSnapshot(p),beforeL=labSnapshot(l),pWire=inspectParadiseNativeWire(p);
  need(beforeP.lcd.length===128*128*4&&beforeL.lcd.length===160*128*4&&labWire(l).every(x=>x===0),'Generated native panel sizes or Lab UART baseline differs.');
  const out=[[],[]];let corrupted=false,truncated=false,steps=0,maxSkew=0;
  for(;steps<90;steps++){
   p.tick(STEP);need(l.lab_native_tick(STEP)===1,'Generated native My Lab CPU halted.');
   const skew=Math.abs(Number(p.execution_cycles()-l.lab_native_cycles()));maxSkew=Math.max(maxSkew,skew);need(skew<=64,'Native equal-time barrier exceeded cycle skew bound.');
   checkParadiseNativeSession(p,pWire);
   const n=l.lab_native_take();need(n<=BURST,'Native My Lab sender chunk exceeded bound.');
   const frames=[p.wire_take(),view(l,l.lab_native_output(),n).slice()];
   need(labWire(l)[6]===0&&labWire(l)[7]===0,'Native My Lab reported UART drop/overflow.');
   for(let i=0;i<2;i++){
    const frame=frames[i];if(!frame.length)continue;
    need(frame.length<=BURST&&equal(frame,packets[i].slice(out[i].length,out[i].length+frame.length)),'Native My Lab/Paradise source TX differs.');
    out[i].push(...frame);let send=frame.slice();
    if(i===0&&fault==='corrupt'&&!corrupted){send[0]^=1;corrupted=true;}
    if(i===0&&fault==='truncate'&&!truncated){send=send.slice(0,-1);truncated=true;}
    if(send.length){if(i===0){view(l,l.lab_native_input(),send.length).set(send);need(l.lab_native_offer(send.length)===1,'Native My Lab receive refused.');}else need(p.wire_rx(send),'Native Paradise receive refused.');}
   }
   if(fault==='cancel'&&steps===1){
    const cycles=[String(p.execution_cycles()),String(l.lab_native_cycles())];need(p.wire_clear()&&l.lab_native_abort()===1,'Native cancellation detach failed.');
    need(p.wire_pending().every(x=>x===0)&&labWire(l).slice(0,4).every(x=>x===0)&&String(p.execution_cycles())===cycles[0]&&String(l.lab_native_cycles())===cycles[1]&&!l.lab_native_save(),'Canceled native My Lab queues/checkpoint guard differs.');
    closeParadise(p);closeLab(l);const a=freshParadise(beforeP),b=await freshLab(beforeL);closeParadise(a);closeLab(b);
    return {stamp:'SYNTHETIC TEST ONLY',model:'mylab-paradise',fault,refused:true,cycles,rollbackExact:true,stockVerified:false,unlocks:false};
   }
   if(p.program_counter()===terminal&&l.lab_native_pc()===l.lab_native_terminal()&&out.every(x=>x.length===N)&&p.wire_pending().every(x=>x===0)&&labWire(l).slice(0,4).every(x=>x===0))break;
  }
  if(fault==='truncate'){
   need(steps===90&&truncated&&!l.lab_native_save(),'Native My Lab truncated generated packet unexpectedly admitted checkpoint.');
   need(p.wire_clear()&&l.lab_native_abort()===1,'Truncated native session detach refused.');
   closeParadise(p);closeLab(l);const a=freshParadise(beforeP),b=await freshLab(beforeL);closeParadise(a);closeLab(b);
   return {stamp:'SYNTHETIC TEST ONLY',model:'mylab-paradise',fault,refused:true,steps,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  need(steps<90&&out.every(x=>x.length===N),'Native distinct My Lab/Paradise generated CPU exchange timed out.');
  const afterP=paradiseSnapshot(p),r=paradiseRam(afterP),received=labRam(l),lw=labWire(l),pd=checkParadiseNativeSession(p,pWire);
  const wanted=packets[0].slice();if(fault==='corrupt')wanted[0]^=1;
  need(equal(r.ram,packets[1])&&r.cursor===RAM+N&&r.pages.length===0&&equal(received,wanted)&&pd.consumed-pWire.consumed===N&&lw[4]===N&&lw[5]===N&&lw.slice(0,4).every(x=>x===0),'Actual native distinct My Lab or Paradise SRAM/queue witness differs.');
  if(fault==='corrupt'){
   need(corrupted&&!l.lab_native_save(),'Native My Lab mismatched record was admitted checkpoint.');
   closeParadise(p);closeLab(l);const a=freshParadise(beforeP),b=await freshLab(beforeL);closeParadise(a);closeLab(b);
   return {stamp:'SYNTHETIC TEST ONLY',model:'mylab-paradise',fault,refused:true,nativeRamMismatch:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  const afterL=labSnapshot(l);
  closeParadise(p);closeLab(l);
  const fp=freshParadise(afterP),fl=await freshLab(afterL),rp=freshParadise(beforeP),rl=await freshLab(beforeL),retainP=paradiseSnapshot(fp),retainL=labSnapshot(fl);
  need(equal(retainP.bytes,afterP.bytes)&&equal(retainL.bytes,afterL.bytes)&&equal(labRam(fl),packets[0]),'Displaced native My Lab/Paradise data changed during rollback.');
  [fp,rp].forEach(closeParadise);[fl,rl].forEach(closeLab);
  return {stamp:'SYNTHETIC TEST ONLY',model:'mylab-paradise',fault,actualNativeMyLabSource:true,actualNativeParadiseCandidate:true,nativePanelSizes:[[128,128],[160,128]],bytesEachDirection:N,
   received:[r.ram,[...received]],nativeCycles:[afterP.cycles,afterL.cycles],terminalPC:[afterP.pc,afterL.pc],steps:steps+1,maxNativeCycleSkew:maxSkew,labNativeCounters:lw,paradiseNativeConsumed:pd.consumed-pWire.consumed,
   freshNativeExact:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false,
   ...(captureColdFixture?{coldFixture:{baseline:new Uint8Array(beforeL.bytes),terminal:new Uint8Array(afterL.bytes),baselineLcdSha256:await sha(beforeL.lcd),terminalLcdSha256:await sha(afterL.lcd)}}:{})};
 }finally{for(const g of guests){if(g.kind==='lab'){try{g.e.lab_native_close();new Uint8Array(g.e.memory.buffer).fill(0);}catch{}}else g.free();}for(const a of snapshots)a.fill(0);rom.fill(0);labBytes.fill(0);}
}


// Exact generated-only native oracle admission on browser cold reopen.
// No raw stock state reaches the native decoder: Rust replays and compares
// the complete known baseline or terminal bytes before its own restore.
export async function restoreGeneratedMyLabCold(input={}){
 if(!input||Reflect.ownKeys(input).length!==3||!['labWasm','checkpoint','phase'].every(k=>Object.hasOwn(input,k)))throw Error('Require fixed generated My Lab cold checkpoint.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated My Lab cold input values only.');
 const {labWasm,checkpoint,phase}={labWasm:d.labWasm.value,checkpoint:d.checkpoint.value,phase:d.phase.value};
 if(!['baseline','terminal'].includes(phase)||nativeByteLength(labWasm)<1||nativeByteLength(labWasm)>2*1024*1024||nativeByteLength(checkpoint)<100||nativeByteLength(checkpoint)>8*1024*1024)
  throw Error('Invalid generated My Lab cold checkpoint.');
 const binary=new Uint8Array(labWasm),bytes=new Uint8Array(checkpoint);let e;
 try{
  if(await sha(binary)!==LAB_PIN)throw Error('Exact generated My Lab cold runtime pin required.');
  ({instance:{exports:e}}=await WebAssembly.instantiate(binary,{}));
  const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  if(e.lab_native_open()!==1||e.lab_native_reserve(bytes.length)!==1)throw Error('Generated cold checkpoint admission refused.');
  view(e.lab_native_buffer(),bytes.length).set(bytes);if(e.lab_native_restore()!==1)throw Error('Generated native My Lab replay oracle mismatch; checkpoint refused.');
  const n=e.lab_native_save(),cycles=String(e.lab_native_cycles()),pc=e.lab_native_pc();
  if(n!==bytes.length||!equal(view(e.lab_native_buffer(),n),bytes)||(phase==='baseline'?(cycles!=='0'||pc!==BASE):(cycles!=='62400'||pc!==520)))
    throw Error('Wrong generated cold phase or native state differs.');
  const lcd=view(e.lab_native_lcd(),160*128*4).slice(),ram=view(e.lab_native_ram(),N).slice();
  return {stamp:'SYNTHETIC TEST ONLY',phase,cycles,pc,checkpointSha256:await sha(bytes),lcdSha256:await sha(lcd),received:[...ram],nativeExact:true,stockVerified:false,unlocks:false};
 }finally{if(e){e.lab_native_close();new Uint8Array(e.memory.buffer).fill(0);}binary.fill(0);bytes.fill(0);}
}
