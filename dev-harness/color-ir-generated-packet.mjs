// Generated S1C33 CPU programs on the exact pinned, isolated original
// P's/iD L IR browser candidate. No caller firmware, stock bytes or saves.
import {openColorIrDisposable} from './color-ir-browser-runtime.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const N=24,MAX=500,US=20,AT=0x200,RX_RAM=0x800,MODE=0x100;
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const packets=[Array.from({length:N},(_,i)=>(0x31+i*37)&255),Array.from({length:N},(_,i)=>(0xa6-i*29)&255)];
function rom(model,lane,gated=false){
 const f=new Uint8Array(0x800000),v=new DataView(f.buffer),code=[];
 v.setUint32(0x400000,0x02000000+AT,true);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r), ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 // Original guest calendar MMIO (valid native CCP1 checkpoint).
 imm(1,0x301900);imm(2,0);st(1,2);
 // Same exact calendar program used by detached original Color CPU controls.
 const rtc=[0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412];
 code.push(...rtc);
 let idlePc=null;
 if(gated){
  // Native A button port reads active-low bit0. Until pressed, CPU stays
  // here after valid calendar init and before mode flag/context or IR arm.
  imm(1,0x300380);idlePc=0x02000000+AT+code.length*2;
  ld(1,2);code.push(0x7012,0x1afe);
 }
 // P's mode flag and iD L context are separate archived native paths.
 imm(1,MODE);
 if(model==='ps'){imm(2,1);st(1,2);}else{
  imm(2,0x180);code.push(0x3c12); // store word to context pointer
  imm(1,0x180+0x4e4);imm(2,1);st(1,2);
 }
 // Arm guest RX through its own original IR_TRIG write.
 imm(1,0x300b15);imm(2,1);st(1,2);
 imm(1,0x300b12);imm(3,0x300b11);imm(4,0x300b10);imm(5,RX_RAM);
 // For each byte, wait TX-ready, write native TXDATA, wait RX-ready,
 // read native RXDATA and CPU-store it via post-increment into guest RAM.
 const poll=mask=>{ld(1,2);code.push(0x7000|(mask<<4)|2,0x18fe);};
 for(const byte of packets[lane]){
  poll(2);imm(6,byte);st(4,6);poll(1);ld(3,6);code.push(0x3556);
 }
 code.push(0x1e00);
 code.forEach((op,i)=>v.setUint16(AT+i*2,op,true));
 return {bytes:f,idlePc,terminal:0x02000000+AT+(code.length-1)*2};
}
function strict(o,keys,optional=[]){if(!o||Reflect.ownKeys(o).some(k=>!keys.includes(k)&&!optional.includes(k))||!keys.every(k=>Object.hasOwn(o,k)))throw Error('Only fixed generated Color IR diagnostic software and model accepted.');const result={};for(const k of Reflect.ownKeys(o)){const d=Object.getOwnPropertyDescriptor(o,k);if(!d||!Object.hasOwn(d,'value'))throw Error('No caller firmware/save or accessors on generated Color diagnostic.');result[k]=d.value;}return result;}
const scan=(state,bytes)=>{const hits=[];for(let i=60;i+bytes.length<=state.length-4;i++)if(state[i]===bytes[0]&&eq([...state.subarray(i,i+bytes.length)],bytes))hits.push(i);return hits;};

// Each generated peer owns its exact fixed firmware lane, software copy and
// checkpoint lineage. No raw upload/restore is exposed to a network adapter.
export async function openGeneratedColorIrPeer(input={}){
 const {binary,model,lane}=strict(input,['binary','model','lane']);
 if(!['ps','idl'].includes(model)||(lane!==0&&lane!==1)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)
  throw Error('Require exact generated P’s/iD L model, lane and bounded native software.');
 const owned=new Uint8Array(binary),lineage=new WeakMap();
 return buildPeer(owned,model,lane,lineage);
}
async function buildPeer(binary,model,lane,lineage,restore=null){
 const {bytes,terminal}=rom(model,lane);let native;
 try{const firmwareSha256=await sha(bytes);native=await openColorIrDisposable({binary,firmware:bytes,review:{model,firmwareSha256},disposableConsent:true});}finally{bytes.fill(0);}
 let live=true,attached=false,attachedOnce=restore!==null;
 const active=()=>{if(!live)throw Error('Generated Color IR peer closed.');};
 const canonical=()=>{
  active();if(attached||native.state()!=='detached'||native.pc()!==terminal||native.cycles()!==19906n)
   throw Error('Generated Color checkpoint requires exact terminal native CPU and clean detach.');
  const state=native.capture();const v=new DataView(state.buffer,state.byteOffset,state.byteLength);
  if(String.fromCharCode(...state.subarray(0,4))!=='CCP1'||v.getUint32(8,true)!==(model==='ps'?13:12)||v.getUint32(16,true)!==98064||
     v.getUint32(80,true)!==RX_RAM+N||v.getUint32(84,true)!==packets[1-lane].at(-1)||!eq([...state.subarray(8648,8648+N)],packets[1-lane])){
    state.fill(0);throw Error('Generated Color native SRAM checkpoint mismatch.');
  }
  return state;
 };
 if(restore){
  try{
   native.restore(restore);const state=canonical();try{if(!eq(state,restore))throw Error('Generated Color restore changed checkpoint bytes.');}finally{state.fill(0);}
  }catch(e){native.free();throw e;}
 }
 return Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',model,lane,terminal,
  attach(){active();if(attachedOnce||native.cycles()!==0n||native.state()!=='detached')return false;attached=native.attach(model==='ps'?{modeFlag:MODE}:{contextPointer:MODE});if(attached)attachedOnce=true;return attached;},
  detach(){active();if(!attached)return false;const result=native.detach();attached=false;return result;},
  state(){active();return native.state();},
  tick(us=US){active();if(us!==US||!attached)throw Error('Generated Color IR requires attached exact 20 microsecond barrier.');native.tick(us);},
  take(){active();if(!attached)throw Error('Generated Color IR requires active diagnostic attach.');return native.take();},
  offer(bytes){active();if(!attached||nativeByteLength(bytes)!==1)throw Error('Generated Color IR requires one owned peer byte.');const copy=new Uint8Array(bytes);try{return native.offer(copy);}finally{copy.fill(0);}},
  cycles(){active();return native.cycles();},pc(){active();return native.pc();},frame(){active();return native.frame();},
  inspect(){active();const state=canonical();try{return {nativeCcp1:true,terminal,pc:native.pc(),cycles:String(native.cycles()),received:[...state.subarray(8648,8648+N)]};}finally{state.fill(0);}},
  checkpoint(){const state=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY'});lineage.set(token,state);return token;},
  releaseCheckpoint(token){const state=lineage.get(token);if(state){state.fill(0);lineage.delete(token);}},
  async rebuild(token){if(live&&(attached||native.state()!=='detached'))throw Error('Detach cleanly or discard before generated restore.');const state=lineage.get(token);if(!state)throw Error('Unknown, released or different generated Color checkpoint.');const copy=new Uint8Array(state);try{return await buildPeer(binary,model,lane,lineage,copy);}finally{copy.fill(0);}},
  matchesCheckpoint(token){const state=lineage.get(token);if(!state)throw Error('Unknown, released or different generated Color checkpoint.');const current=canonical();try{return eq(current,state);}finally{current.fill(0);}},
  async rebuildBaseline(){if(live&&attached)throw Error('Detach or discard before generated baseline restart.');return buildPeer(binary,model,lane,lineage);},
  free(){if(live){live=false;native.free();}}
 });
}

// Opt-in second generated program: actual native idle calendar checkpoint
// before any IR traffic. The signed fixed-cycle factory above is unchanged.
export async function openGeneratedColorIrInitializedPeer(input={}){
 const {binary,model,lane}=strict(input,['binary','model','lane']);
 if(!['ps','idl'].includes(model)||(lane!==0&&lane!==1)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)
  throw Error('Require fixed initialized generated Color model, lane and software.');
 return buildInitializedPeer(new Uint8Array(binary),model,lane,new WeakMap());
}
async function buildInitializedPeer(binary,model,lane,lineage,restore=null){
 const {bytes,terminal,idlePc}=rom(model,lane,true);let native;
 try{const firmwareSha256=await sha(bytes);native=await openColorIrDisposable({binary,firmware:bytes,review:{model,firmwareSha256},disposableConsent:true});}finally{bytes.fill(0);}
 let live=true,attached=false,started=false,pressPending=false,attachedOnce=restore?.kind==='terminal';
 const active=()=>{if(!live)throw Error('Initialized generated Color peer closed.');};
 const canonical=()=>{
  active();if(attached||native.state()!=='detached')throw Error('Initialized Color checkpoint requires clean native detach.');
  const pc=native.pc(),cycles=native.cycles(),state=native.capture();
  const v=new DataView(state.buffer,state.byteOffset,state.byteLength);
  const header=String.fromCharCode(...state.subarray(0,4))==='CCP1'&&v.getUint32(8,true)===(model==='ps'?13:12)&&v.getUint32(16,true)===98064;
  const data=[...state.subarray(8648,8648+N)];
  const kind=header&&cycles===368n&&pc>=idlePc&&pc<idlePc+6&&data.every(x=>x===0)?'baseline':
   header&&cycles===20643n&&pc===terminal&&v.getUint32(80,true)===RX_RAM+N&&v.getUint32(84,true)===packets[1-lane].at(-1)&&eq(data,packets[1-lane])?'terminal':null;
  if(!kind){state.fill(0);throw Error('Initialized Color checkpoint requires exact baseline or complete native packet.');}
  return {state,kind,pc,cycles:String(cycles),received:data};
 };
 try{
  if(restore)native.restore(restore.state);else native.tick(US);
  const current=canonical();
  try{
   if(restore?(current.kind!==restore.kind||!eq(current.state,restore.state)):current.kind!=='baseline')throw Error('Initialized Color native baseline/restore mismatch: '+JSON.stringify({pc:current.pc,cycles:current.cycles,kind:current.kind}));
  }finally{current.state.fill(0);}
 }catch(e){native.free();throw e;}
 return Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',model,lane,terminal,idlePc,
  attach(){active();if(attachedOnce||native.cycles()!==368n||native.state()!=='detached')return false;attached=native.attach(model==='ps'?{modeFlag:MODE}:{contextPointer:MODE});if(attached)attachedOnce=true;return attached;},
  start(){active();if(!attached||started)throw Error('Explicit generated native start requires first attach.');native.input(1);started=true;pressPending=true;},
  tick(us=US){active();if(!attached||!started||us!==US)throw Error('Initialized Color requires started exact 20us native slice.');native.tick(us);if(pressPending){native.input(0);pressPending=false;}},
  take(){active();if(!attached||!started)throw Error('Initialized Color requires active started transport.');return native.take();},
  offer(bytes){active();if(!attached||!started||nativeByteLength(bytes)!==1)throw Error('Initialized Color requires active one-byte generated input.');const copy=new Uint8Array(bytes);try{return native.offer(copy);}finally{copy.fill(0);}},
  detach(){active();if(!attached)return false;if(pressPending){native.input(0);pressPending=false;}attached=false;return native.detach();},
  state(){active();return native.state();},cycles(){active();return native.cycles();},pc(){active();return native.pc();},frame(){active();return native.frame();},
  inspect(){const p=canonical();try{return {kind:p.kind,cycles:p.cycles,pc:p.pc,received:p.received,nativeCcp1:true};}finally{p.state.fill(0);}},
  checkpoint(){const p=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY',kind:p.kind});lineage.set(token,p);return token;},
  releaseCheckpoint(token){const p=lineage.get(token);if(p){p.state.fill(0);lineage.delete(token);}},
  async rebuild(token){if(live&&(attached||native.state()!=='detached'))throw Error('Detach cleanly or discard before exact generated restore.');const p=lineage.get(token);if(!p)throw Error('Unknown, released or different initialized Color checkpoint.');const copy=new Uint8Array(p.state);try{return await buildInitializedPeer(binary,model,lane,lineage,{state:copy,kind:p.kind});}finally{copy.fill(0);}},
  matchesCheckpoint(token){const p=lineage.get(token);if(!p)throw Error('Unknown, released or different initialized Color checkpoint.');const current=canonical();try{return current.kind===p.kind&&eq(current.state,p.state);}finally{current.state.fill(0);}},
  free(){if(live){live=false;native.free();}}
 });
}
export async function proveGeneratedColorIrPacket(input={}){
 const {binary,model,fault='none'}=strict(input,['binary','model'],['fault']);
 if(!['none','cancel','corrupt'].includes(fault))throw Error('Unknown generated IR fault.');
 if(!['ps','idl'].includes(model))throw Error('Separate P’s or iD L generated native profile required.');
 const guests=[],restored=[],terminals=[],ids=[];
 try{
  for(const lane of [0,1]){
   const {bytes,terminal}=rom(model,lane);terminals.push(terminal);
   try{const firmwareSha256=await sha(bytes);ids.push(firmwareSha256);guests.push(await openColorIrDisposable({binary,firmware:bytes,review:{model,firmwareSha256},disposableConsent:true}));}finally{bytes.fill(0);}
  }
  for(const g of guests){if(!g.attach(model==='ps'?{modeFlag:MODE}:{contextPointer:MODE}))throw Error('Generated native attach refused.');}
  const out=[[],[]],chunks=[[],[]];let barrier=0,altered=false;
  for(;barrier<MAX;barrier++){
   guests.forEach(g=>g.tick(US));
   const states=guests.map(g=>g.state());
   if(states.includes('discard-required'))throw Error('Generated native IR faulted.');
   const frames=guests.map(g=>g.take());
   for(let i=0;i<2;i++){
    const frame=frames[i];if(!frame.length)continue;
    if(!eq([...frame],packets[i].slice(out[i].length,out[i].length+frame.length)))throw Error('Native generated Color TX order mismatch.');
    out[i].push(...frame);chunks[i].push(frame.length);
    const send=frame.slice();if(fault==='corrupt'&&i===0&&!altered){send[0]^=1;altered=true;}
    if(!guests[1-i].offer(send))throw Error('Generated native receiver not armed or rejected host chunk.');
   }
   if(fault==='cancel'&&out.every(p=>p.length>0)){
    const cycles=guests.map(g=>g.cycles());
    if(!guests.every(g=>g.detach())||!guests.every((g,i)=>g.cycles()===cycles[i]&&g.state()==='discard-required'))throw Error('Interrupted generated Color IR did not quarantine.');
    for(const g of guests){let refused=false;try{g.capture();}catch{refused=true;}if(!refused)throw Error('Interrupted generated Color IR admitted save.');}
    return {stamp:'SYNTHETIC TEST ONLY',model,fault,refused:true,quarantined:true,cycles:cycles.map(String),stockVerified:false,unlocks:false};
   }
   if(guests.every((g,i)=>g.pc()===terminals[i]))break;
  }
  if(barrier===MAX||!out.every((p,i)=>eq(p,packets[i])))throw Error('Native generated Color packet incomplete: '+JSON.stringify({out,pc:guests.map(g=>g.pc()),terminals,cycles:guests.map(g=>String(g.cycles())),states:guests.map(g=>g.state())}));
  const cycles=guests.map(g=>g.cycles());if(cycles[0]!==cycles[1])throw Error('Native generated Color CPU barrier diverged.');
  const states=guests.map(g=>g.detach());if(!states.every(Boolean)||!guests.every(g=>g.state()==='detached'))throw Error('Generated native Color detach failed.');
  const snapshots=guests.map(g=>g.capture()),frames=guests.map(g=>g.frame());
  try{
   if(fault==='corrupt'){
    if(!altered||scan(snapshots[1],packets[0]).length!==0||!eq([...snapshots[1].subarray(8648,8648+N)],[packets[0][0]^1,...packets[0].slice(1)]))throw Error('Generated native corrupted input witness absent.');
    return {stamp:'SYNTHETIC TEST ONLY',model,fault,refused:true,nativeRamMismatch:true,stockVerified:false,unlocks:false};
   }
   const evidence=snapshots.map((s,i)=>{
    const v=new DataView(s.buffer,s.byteOffset,s.byteLength),received=packets[1-i];
    const hits=scan(s,received);
    if(hits.length!==1||hits[0]!==8648||String.fromCharCode(...s.subarray(0,4))!=='CCP1'||v.getUint32(16,true)!==98064||v.getUint32(60+5*4,true)!==RX_RAM+N||v.getUint32(60+6*4,true)!==received.at(-1)||v.getUint32(8,true)!==(model==='ps'?13:12))throw Error('Generated native CPU readback absent or wrong CCP1: '+JSON.stringify({hits,r5:v.getUint32(80,true),r6:v.getUint32(84,true)}));
    return {nativeCcp1:true,received,ramWitnessOffset:hits[0],cycles:String(cycles[i])};
   });
   for(const lane of [0,1]){
    const {bytes}=rom(model,lane);
    try{restored.push(await openColorIrDisposable({binary,firmware:bytes,review:{model,firmwareSha256:ids[lane]},disposableConsent:true}));}finally{bytes.fill(0);}
    const g=restored[lane];g.restore(snapshots[lane]);const saved=g.capture(),frame=g.frame();
    try{if(!eq(saved,snapshots[lane])||!eq(frame,frames[lane])||g.pc()!==terminals[lane]||g.cycles()!==cycles[lane])throw Error('Generated Color fresh native restore mismatch.');}finally{saved.fill(0);frame.fill(0);}
   }
   return {stamp:'SYNTHETIC TEST ONLY',model,bytesPerLane:N,barriers:barrier+1,chunks,evidence,distinctProgramHashes:ids[0]!==ids[1],freshExactNativeRestore:true,stockVerified:false,unlocks:false};
  }finally{snapshots.forEach(s=>s.fill(0));frames.forEach(f=>f.fill(0));}
 }finally{[...guests,...restored].forEach(g=>g.free());}
}
