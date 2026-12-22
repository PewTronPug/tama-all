// Full pinned native CPU UART diagnostic, fixed generated programs only.
// Three 12-byte bursts exceed the hardware FIFO cumulatively, not per burst.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
import {inspectParadiseNativeWire,proveParadiseNativeQuiet,checkParadiseNativeSession} from './paradise-link-quiet.mjs';
const SIZE=36,BURST=12,STEP=50,MAX_STEPS=80,BASE=0x80,RAM=0x18004000;
const packets=[Array.from({length:SIZE},(_,i)=>(0x31+i*37)&255),Array.from({length:SIZE},(_,i)=>(0xa6-i*29)&255)];
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function options(o,required,optional=[]){
 if(!o||Reflect.ownKeys(o).some(k=>!required.includes(k)&&!optional.includes(k))||!required.every(k=>Object.hasOwn(o,k)))throw Error("Only generated packet software and explicit diagnostic fields accepted.");
 const values={};for(const k of Reflect.ownKeys(o)){const d=Object.getOwnPropertyDescriptor(o,k);if(!d||!Object.hasOwn(d,"value"))throw Error("Generated diagnostic fields must be plain values.");values[k]=d.value;}return values;
}
function program(lane){
 const rom=new Uint8Array(16*1024*1024),v=new DataView(rom.buffer),ops=[0,0];
 v.setUint32(0,0x20005000,true);v.setUint32(4,BASE|1,true);
 // Each burst fits the native 16-byte TX FIFO. Wait for each RBR data-ready
 // flag and store the received byte through CPU STRB into a separate SRAM area.
 for(let j=0;j<SIZE;j+=BURST){
  for(let i=0;i<BURST;i++)ops.push(0x2100|packets[lane][j+i],0x6001);
  for(let i=0;i<BURST;i++)ops.push(0x6942,0x2301,0x421a,0xd0fb,0x6804,0x702c|(i<<6));
  ops.push(0x3500|BURST);
 }
 const terminal=BASE+2*ops.length;ops.push(0xe7fe);
 if(ops.length%2)ops.push(0x46c0);
 const lit=BASE+2*ops.length;
 ops[0]=0x4800|((lit-(BASE+4))>>2);
 ops[1]=0x4d00|((lit+4-((BASE+2+4)&~3))>>2);
 ops.forEach((op,i)=>v.setUint16(BASE+2*i,op,true));
 v.setUint32(lit,0x4000b000,true);v.setUint32(lit+4,RAM,true);
 return {rom,terminal};
}
export async function openGeneratedParadisePacketGuest(input={}){
 const {js,wasm,lane}=options(input,["js","wasm","lane"]);
 if(lane!==0&&lane!==1)throw Error('Require exact generated packet lane.');
 const {BrowserCore}=await openCompiledLinkRoomRuntime({js,wasm});
 return wrapGeneratedPacketGuest(BrowserCore,lane,new WeakMap());
}
function wrapGeneratedPacketGuest(BrowserCore,lane,snapshots,restoreBytes=null){
 const {rom,terminal}=program(lane),g=new BrowserCore();
 try{g.load(0,rom,0,false);if(restoreBytes){const owned=new Uint8Array(restoreBytes);try{g.restore(owned);}finally{owned.fill(0);}const actual=g.save();try{if(!equal(actual,restoreBytes))throw Error('Generated native packet restore differs from checkpoint.');}finally{actual.fill(0);}}}catch(e){g.free();throw e;}finally{rom.fill(0);}
 let live=true;const active=()=>{if(!live)throw Error('Generated packet guest closed.');};
 const fn=n=>()=>{active();return g[n]();};
 const quiet=()=>{active();const w=inspectParadiseNativeWire(wrapper);if(w.rxFifo+w.rxHost+w.txFifo+w.txHost!==0)throw Error('Generated packet checkpoint requires empty native wire queues.');};
 const canonical=()=>{
  quiet();const state=wrapper.inspect();
  const baseline=state.pc===BASE&&state.cycles==='0'&&state.rxAddress===0&&state.received.every(v=>v===0)&&state.consumed===0;
  const exchanged=state.pc===terminal&&state.cycles==='91213'&&state.rxAddress===RAM+SIZE&&equal(state.received,packets[1-lane])&&(state.consumed===SIZE||(restoreBytes!==null&&state.consumed===0));
  if(!baseline&&!exchanged)throw Error('Generated packet checkpoint requires exact baseline or complete ordered native exchange.');
  return g.save();
 };
 const wrapper=Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',wire_clear:fn('wire_clear'),wire_take:fn('wire_take'),wire_status:fn('wire_status'),wire_pending:fn('wire_pending'),wire_discard_status:fn('wire_discard_status'),wire_session_epoch:fn('wire_session_epoch'),
  tick(us=STEP){active();if(us!==STEP)throw Error('Generated packet requires the exact 50 microsecond barrier.');return g.tick(STEP);},
  wire_rx(bytes){active();const n=nativeByteLength(bytes);if(n<1||n>BURST)throw Error('Generated packet chunk outside native bound.');const own=new Uint8Array(bytes);try{return g.wire_rx(own);}finally{own.fill(0);}},
  cpu(){active();return {pc:g.program_counter(),terminal,cycles:String(g.execution_cycles())};},
  inspect(){active();const native=g.save();try{
   const dec=new TextDecoder(),p=JSON.parse(dec.decode(native)),state=JSON.parse(dec.decode(Uint8Array.from(p.payload)));
   const ram=state.machine.sram.slice(RAM-0x18000000,RAM-0x18000000+SIZE);
   const regs=state.machine.regs.r;if(ram.length!==SIZE)throw Error('Native SRAM readback unavailable.');
   return {pc:g.program_counter(),terminal,cycles:String(g.execution_cycles()),rxAddress:regs[5],received:ram,consumed:g.wire_status()[4]};
  }finally{native.fill(0);}},
  checkpoint(){const bytes=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY'});snapshots.set(token,bytes);return token;},
  releaseCheckpoint(token){const bytes=snapshots.get(token);if(bytes){bytes.fill(0);snapshots.delete(token);}},
  rebuild(token){if(live)quiet();const bytes=snapshots.get(token);if(!bytes)throw Error('Unknown, released or different generated packet checkpoint.');return wrapGeneratedPacketGuest(BrowserCore,lane,snapshots,bytes);},
  matchesCheckpoint(token){const bytes=snapshots.get(token);if(!bytes)throw Error('Unknown, released or different generated packet checkpoint.');const actual=canonical();try{return equal(actual,bytes);}finally{actual.fill(0);}},
  lcd(){active();return new Uint8Array(g.frame());},
  free(){if(live){live=false;g.free();}}
 });
 return wrapper;
}
// All waits use equal CPU-time slices, never wall clock. Faults intentionally
// exercise only isolated generated guests and cannot certify or unlock retail.
export async function proveGeneratedParadisePacketPair(input={}){
 const {js,wasm,fault='none'}=options(input,["js","wasm"],["fault"]);
 if(!['none','truncate','reorder','cancel'].includes(fault))throw Error('Unknown generated packet fault.');
 const a=await openGeneratedParadisePacketGuest({js,wasm,lane:0});let b;
 try{
  b=await openGeneratedParadisePacketGuest({js,wasm,lane:1});
  if(!a.wire_clear()||!b.wire_clear())throw Error('Generated session reset refused.');
  const base=[inspectParadiseNativeWire(a),inspectParadiseNativeWire(b)],guests=[a,b],out=[[],[]],delivered=[0,0],chunkSizes=[[],[]];
  let altered=false;
  const detach=()=>{
   const before=guests.map(g=>inspectParadiseNativeWire(g));
   if(!guests.every(g=>g.wire_clear()))throw Error('Generated cancellation refused.');
   const after=guests.map(g=>inspectParadiseNativeWire(g));
   if(!after.every((v,i)=>v.rxFifo+v.rxHost+v.txFifo+v.txHost===0&&v.cycles===before[i].cycles&&(v.bootEpoch!==before[i].bootEpoch||v.controllerEpoch!==before[i].controllerEpoch)))throw Error('Generated cancellation did not detach without CPU advance.');
   return {queuesEmpty:true,detached:true,noFurtherCpuTick:true};
  };
  for(let step=1;step<=MAX_STEPS;step++){
   // Tick both before routing either side; do not let either receive until
   // its peer has reached the same deterministic emulated-time boundary.
   guests.forEach(g=>g.tick());
   const cpu=guests.map(g=>g.cpu());
   if(cpu[0].cycles!==cpu[1].cycles){if(fault==='truncate'&&altered)return {stamp:'SYNTHETIC TEST ONLY',fault,refused:true,barrierDivergence:true,steps:step,cycles:cpu.map(x=>x.cycles),...detach(),stockVerified:false,unlocks:false};throw Error('Generated packet CPU barrier diverged.');}
   const frames=guests.map(g=>g.wire_take());
   for(let i=0;i<2;i++){
    checkParadiseNativeSession(guests[i],base[i]);
    const frame=frames[i];if(!frame.length)continue;
    if(frame.length>BURST||out[i].length+frame.length>SIZE||!equal([...frame],packets[i].slice(out[i].length,out[i].length+frame.length)))throw Error('Native THR produced wrong packet sequence.');
    out[i].push(...frame);chunkSizes[i].push(frame.length);
    let send=frame;
    if(i===0&&!altered&&fault==='truncate'){send=frame.slice(0,-1);altered=true;}
    if(i===0&&!altered&&fault==='reorder'&&frame.length>=2){send=frame.slice();[send[0],send[1]]=[send[1],send[0]];altered=true;}
    if(send.length&&!guests[1-i].wire_rx(send))throw Error('Generated native host injection refused.');
    delivered[i]+=send.length;
   }
   if(fault==='cancel'&&step===2){
    return {stamp:'SYNTHETIC TEST ONLY',fault,refused:true,steps:step,...detach(),stockVerified:false,unlocks:false};
   }
   if(cpu.every(x=>x.pc===x.terminal)){
    const result=guests.map(g=>g.inspect());
    if(!equal(result[0].received,packets[1])||!equal(result[1].received,packets[0])){
     if(fault==='reorder'&&altered)return {stamp:'SYNTHETIC TEST ONLY',fault,refused:true,steps:step,guestRamMismatch:true,...detach(),stockVerified:false,unlocks:false};
     throw Error('Native CPU SRAM packet mismatch. '+JSON.stringify(result));
    }
    if(fault!=='none')throw Error('Fault unexpectedly accepted.');
    if(result.some(r=>r.rxAddress!==RAM+SIZE)||!out.every((v,i)=>equal(v,packets[i]))||delivered.some(v=>v!==SIZE))throw Error('Generated packet length/readback mismatch.');
    const quiet=proveParadiseNativeQuiet({a,b,beforeA:base[0],beforeB:base[1],aToB:SIZE,bToA:SIZE});
    return {stamp:'SYNTHETIC TEST ONLY',fault,packetBytes:SIZE,steps:step,chunkSizes,lanes:result,quiet,stockVerified:false,unlocks:false};
   }
  }
  if(fault==='truncate'&&altered)return {stamp:'SYNTHETIC TEST ONLY',fault,refused:true,boundedTimeout:true,steps:MAX_STEPS,delivered,...detach(),stockVerified:false,unlocks:false};
  throw Error('Generated packet did not complete at bounded CPU barrier.');
 }finally{a.free();b?.free();}
}
