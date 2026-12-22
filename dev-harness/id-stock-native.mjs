// Private original 4MiB standard iD, independently pinned original CPU source.
// No raw session import, 8MiB Tama All translation, or public save mutation.
import {nativeByteLength} from './native-byte-length.mjs';
export const ID_STOCK_SHA='11862b6983d69f1a661fa5af54ade51a7eed7b871c7efb7b12faee04b32345a7';
const privateCheckpoints=new WeakMap();
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
export async function instantiateIdStockSoftware(bytes,expected=ID_STOCK_SHA){
 if(![ID_STOCK_SHA,'a328e69b8fcdcd51eec875aa5a82528ad440387396ea9c7371a73db70dbc7a67'].includes(expected)||!int(nativeByteLength(bytes),1,1024*1024))throw Error('Invalid isolated iD executable.');
 const owned=new Uint8Array(bytes);if(await digest(owned)!==expected)throw Error('Unknown original iD native executable.');
 const mod=await WebAssembly.compile(owned),allowed=new Set(['environ_get','environ_sizes_get','fd_close','fd_prestat_get','fd_prestat_dir_name','fd_seek','fd_write','proc_exit']);
 if(WebAssembly.Module.imports(mod).some(i=>i.module!=='wasi_snapshot_preview1'||i.kind!=='function'||!allowed.has(i.name)))throw Error('Unexpected iD native imports.');
 let e;const zero=(a,b)=>{const d=new DataView(e.memory.buffer);d.setUint32(a,0,true);d.setUint32(b,0,true);return 0;};
 const wasi=Object.fromEntries([...allowed].map(k=>[k,()=>8]));wasi.environ_sizes_get=zero;wasi.environ_get=()=>0;wasi.proc_exit=()=>{throw Error('Isolated iD native diagnostic exited.');};
 const instance=await WebAssembly.instantiate(mod,{wasi_snapshot_preview1:wasi});e=instance.exports;e._initialize();return e;
}
export async function openIdStockNative({binary,firmware,firmwareSha256,authorized,checkpoint}={}){
 const prior=checkpoint&&privateCheckpoints.get(checkpoint);
 if(authorized!==true||!hash(firmwareSha256)||nativeByteLength(firmware)!==0x400000||checkpoint&&(!prior||prior.firmwareSha256!==firmwareSha256))throw Error('Original standard 4MiB iD and matching private checkpoint required.');
 if(!int(nativeByteLength(binary),1,1024*1024))throw Error('Invalid original iD executable.');
 const rom=new Uint8Array(firmware),owned=new Uint8Array(binary);
 let e;try{if(await digest(rom)!==firmwareSha256)throw Error('Original iD firmware digest mismatch.');e=await instantiateIdStockSoftware(owned);new Uint8Array(e.memory.buffer,e.id_stock_rom(),rom.length).set(prior?prior.flash:rom);}finally{rom.fill(0);}
 const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
 if(e.id_stock_open()!==1)throw Error('Original standard iD CPU refused geometry.');
 const stateSize=e.id_stock_state_size();
 if(!int(stateSize,1,8*1024*1024))throw Error('Invalid original iD native session shape.');
 if(prior){if(prior.native.length!==stateSize)throw Error('Native same-build session size mismatch.');view(e.id_stock_state_bytes(),stateSize).set(prior.native);if(e.id_stock_restore()!==1)throw Error('Original iD private restore refused.');}
 let alive=true,busy=false;const owns=()=>{if(!alive||busy)throw Error('Isolated iD guest closed or checkpoint in progress.');};
 return Object.freeze({model:'id',profile:'original-id-4MiB',firmwareSha256,guestVerified:false,unlocks:false,
  cycles(){owns();return e.id_stock_cycles();},state(){owns();return ['detached','attached','discard-required'][e.id_stock_state()];},
  input(mask){owns();if(!int(mask,0,7)||e.id_stock_keys(mask)!==1)throw Error('Native iD button state refused.');},
  tick(cycles){owns();if(!int(cycles,1,200000)||e.id_stock_tick(cycles)!==1)throw Error('Original iD CPU stopped or receive discarded.');},
  attach(){owns();return e.id_stock_attach()===1;},finish(){owns();return e.id_stock_finish()===1;},
  offer(byte){owns();return int(byte,0,255)&&e.id_stock_offer(byte)===1;},take(){owns();const n=e.id_stock_take();return n<0?null:n;},
  stats(){owns();return Object.freeze({offered:e.id_stock_offered(),consumed:e.id_stock_consumed(),drained:e.id_stock_drained(),waiting:e.id_stock_waiting()});},
  frame(){owns();const native=view(e.id_stock_frame(),65536),rgba=new Uint8Array(native.length);for(let n=0;n<native.length;n+=4){rgba[n]=native[n+2];rgba[n+1]=native[n+1];rgba[n+2]=native[n];rgba[n+3]=native[n+3];}return rgba;},
  async capture(){owns();if(e.id_stock_capture()!==1)throw Error('Original iD private capture requires quiet detached native guest.');
   busy=true;const full=view(e.id_stock_state_bytes(),stateSize).slice(),flash=view(e.id_stock_rom(),0x400000).slice();
   try{const [stateSha256,flashSha256]=await Promise.all([digest(full),digest(flash)]);if(!alive)throw Error('Capture canceled.');
    const token=Object.freeze({model:'id',profile:'original-id-4MiB',firmwareSha256,stateSha256,flashSha256});privateCheckpoints.set(token,{native:full,flash,firmwareSha256});return token;
   }catch(e){full.fill(0);flash.fill(0);throw e;}finally{busy=false;}
  },
  free(){if(alive){alive=false;view(e.id_stock_rom(),0x400000).fill(0);view(e.id_stock_state_bytes(),stateSize).fill(0);}}
 });
}
const live=s=>{if(s?.aborted)throw Error('Canceled original iD trace; discard.');};
export function parseIdStockTrace(bytes){
 if(!int(nativeByteLength(bytes),1,1024*1024))throw Error('Bounded original iD trace required.');
 const t=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes)));
 if(!exact(t,['schema','model','profile','firmwareSha256','baselineStateSha256','baselineFlashSha256','steps'])||t.schema!=='original-id-native-uart-receive-v1'||t.model!=='id'||t.profile!=='original-id-4MiB'||![t.firmwareSha256,t.baselineStateSha256,t.baselineFlashSha256].every(hash)||!Array.isArray(t.steps)||!int(t.steps.length,1,8192))throw Error('Exact original standard iD capture required.');
 let at=0,rx=0,tx=0,mask=0;
 for(const s of t.steps){
  if(!s||s.at!==at)throw Error('Noncontiguous native iD timestamp.');
  if(s.op==='tick'){if(!exact(s,['op','at','cycles','after'])||!int(s.cycles,1,200000)||!int(s.after,at+s.cycles,100000000))throw Error('Invalid captured native iD cycle count.');at=s.after;}
  else if(s.op==='keys'){if(!exact(s,['op','at','mask'])||!int(s.mask,0,7))throw Error('Invalid captured iD buttons.');mask=s.mask;}
  else if(s.op==='rx'||s.op==='tx'){if(!exact(s,['op','at','byte'])||!int(s.byte,0,255))throw Error('Invalid captured original iD byte.');if(s.op==='rx')rx++;else tx++;}
  else throw Error('Unknown original iD capture operation.');
 }
 if(!at||!rx||!tx||mask!==0)throw Error('Require complete bidirectional original iD trace and released controls.');
 return {trace:t,cycles:at,rx,tx};
}
export async function replayIdStockNative({binary,firmware,firmwareSha256,baseline,capture,captureSha256,revision,authorized,signal,fixtureMode='authorized-stock-diagnostic'}={}){
 if(!['synthetic','authorized-stock-diagnostic'].includes(fixtureMode)||authorized!==true||!hash(firmwareSha256)||!hash(captureSha256)||typeof revision!=='string'||!revision.trim()||revision.length>120||nativeByteLength(firmware)!==0x400000||!int(nativeByteLength(capture),1,1024*1024)||!int(nativeByteLength(binary),1,1024*1024)||!privateCheckpoints.has(baseline))throw Error('Reviewed original iD firmware and private baseline required.');
 const rom=new Uint8Array(firmware),wire=new Uint8Array(capture),wasm=new Uint8Array(binary),guests=new Set();
 const boot=async cp=>{live(signal);const g=await openIdStockNative({binary:wasm,firmware:rom,firmwareSha256,authorized:true,checkpoint:cp});guests.add(g);live(signal);const again=await g.capture();if(again.stateSha256!==cp.stateSha256||again.flashSha256!==cp.flashSha256)throw Error('Original iD fresh native baseline recapture mismatch.');return g;};
 try{
  const {trace:t,cycles,rx,tx}=parseIdStockTrace(wire);live(signal);
  if(await digest(wire)!==captureSha256||t.firmwareSha256!==firmwareSha256||t.baselineStateSha256!==baseline.stateSha256||t.baselineFlashSha256!==baseline.flashSha256)throw Error('Original iD reviewed capture or private baseline digest mismatch.');
  const g=await boot(baseline),start=g.cycles(),beforeFrame=g.frame();if(!g.attach())throw Error('Original iD receiver not quiet.');
  let steps=0;
  for(const s of t.steps){
   live(signal);if(g.cycles()-start!==BigInt(s.at))throw Error('Original iD native cycle boundary mismatch.');
   if(s.op==='tick'){g.tick(s.cycles);if(g.cycles()-start!==BigInt(s.after))throw Error('Original iD native CPU timing mismatch.');}
   else if(s.op==='keys')g.input(s.mask);
   else if(s.op==='rx'){if(!g.offer(s.byte))throw Error('Original iD native receive staging refused.');}
   else if(g.take()!==s.byte)throw Error('Captured original iD native TX mismatch.');
   if(g.state()==='discard-required')throw Error('Original iD receive discarded.');
   if(++steps%16===0){await new Promise(resolve=>setTimeout(resolve,0));live(signal);}
  }
  const stats=g.stats();if(!g.finish()||stats.offered!==rx||stats.consumed!==rx||stats.drained!==tx||stats.waiting!==0||g.cycles()-start!==BigInt(cycles))throw Error('Original iD native receive not fully consumed; discard.');
  const displaced=await g.capture(),afterFrame=g.frame(),fresh=await boot(displaced),rollback=await boot(baseline);live(signal);
  return {receipt:Object.freeze({stamp:fixtureMode==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'id',profile:'original-id-4MiB',revision,steps,cycles:String(cycles),rx,tx,baselineStateSha256:baseline.stateSha256,displacedStateSha256:displaced.stateSha256,baselineFlashSha256:baseline.flashSha256,displacedFlashSha256:displaced.flashSha256,freshNativeCheckpointExact:true,rollbackNativeCheckpointExact:true,nativeMenuObserved:false,browserColdReloadObserved:false,physicalIrVerified:false,guestVerified:false,unlocks:false}),beforeFrame,afterFrame,coldFrame:fresh.frame(),rollbackFrame:rollback.frame()};
 }finally{for(const g of guests)g.free();rom.fill(0);wire.fill(0);}
}

// Fixed generated original iD peer CPU program, distinct 4MiB geometry.
// Uses original native button port, UART status, TX/RX and A0RAM stores.
const ID_PACKET_N=24,ID_PACKET_RAM=0x800,ID_PACKET_BASE=0x00c00400,ID_PACKET_STEP=512;
const idPackets=[Array.from({length:ID_PACKET_N},(_,i)=>(0x19+i*53)&255),Array.from({length:ID_PACKET_N},(_,i)=>(0xd2-i*31)&255)];
const idPacketEqual=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function idPacketProgram(lane){
 const rom=new Uint8Array(0x400000),v=new DataView(rom.buffer),code=[];
 v.setUint32(0,ID_PACKET_BASE,true);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const poll=(a,mask,branch)=>{ld(a,2);code.push(0x7000|(mask<<4)|2,branch|0xfe);};
 // Original physical UART base and divisor from the reviewed native probe.
 // Set the receiver baud and arm through guest CPU, then wait ordinary A.
 imm(1,0x300b16);imm(2,4);st(1,2);
 imm(1,0x300b17);imm(2,0);st(1,2);
 imm(1,0x300b15);imm(2,1);st(1,2);
 imm(1,0x300380);poll(1,1,0x1a00);
 imm(1,0x300b12);imm(3,0x300b11);imm(4,0x300b10);imm(5,ID_PACKET_RAM);
 for(const byte of idPackets[lane]){poll(1,2,0x1800);imm(6,byte);st(4,6);poll(1,1,0x1800);ld(3,6);code.push(0x3556);}
 const terminal=ID_PACKET_BASE+code.length*2;code.push(0x1e00);
 code.forEach((op,i)=>v.setUint16(0x400+i*2,op,true));return {rom,terminal};
}
// Individual fixed generated peers for a separately reviewed signed browser
// transport. Native checkpoints stay opaque and lane-owned, no firmware or
// arbitrary state inputs; original 4MiB standard iD only.
export async function openGeneratedOriginalIdPeer(input={}){
 if(!input||Reflect.ownKeys(input).length!==2)throw Error('Only fixed generated original iD software and lane accepted.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(!d.binary||!d.lane||!Object.hasOwn(d.binary,'value')||!Object.hasOwn(d.lane,'value'))throw Error('Generated original iD fields must be plain values.');
 const {binary,lane}={binary:d.binary.value,lane:d.lane.value};
 if(!int(nativeByteLength(binary),1,1024*1024)||(lane!==0&&lane!==1))throw Error('Invalid generated original iD lane/software.');
 return buildGeneratedIdPeer(new Uint8Array(binary),lane,new WeakMap());
}
function destroyIdCheckpoint(token){const p=privateCheckpoints.get(token);if(p){p.native.fill(0);p.flash.fill(0);privateCheckpoints.delete(token);}}
async function buildGeneratedIdPeer(binary,lane,lineage,restore=null){
 const {rom,terminal}=idPacketProgram(lane);let g,firmwareSha256;
 try{firmwareSha256=await digest(rom);g=await openIdStockNative({binary,firmware:rom,firmwareSha256,authorized:true,checkpoint:restore?.token});}finally{rom.fill(0);}
 let live=true,attached=false,started=false,pressPending=false,used=restore?.kind==='terminal';
 const active=()=>{if(!live)throw Error('Generated original iD peer closed.');};
 const canonical=async()=>{
  active();if(attached||g.state()!=='detached')throw Error('Generated original iD checkpoint requires clean detached guest.');
  const cycles=g.cycles(),token=await g.capture();
  try{
   active();const p=privateCheckpoints.get(token),v=new DataView(p.native.buffer,p.native.byteOffset,p.native.byteLength),received=[...p.native.subarray(2452,2452+ID_PACKET_N)],pc=v.getUint32(88,true);
   const baseline=cycles===1024n&&pc===12583986&&token.stateSha256==='18b44f1b28bcb158e497b2fb6694340216e8bf2f33a9b1470fbbd42bdbf613e4'&&received.every(x=>x===0),complete=cycles===51200n&&pc===terminal&&v.getUint32(20,true)===ID_PACKET_RAM+ID_PACKET_N&&v.getUint32(24,true)===idPackets[1-lane].at(-1)&&idPacketEqual(received,idPackets[1-lane]);
   if((!baseline&&!complete)||token.flashSha256!==firmwareSha256)throw Error('Generated original iD checkpoint requires exact baseline or ordered terminal native SRAM/NOR.');
   return {token,kind:baseline?'baseline':'terminal',pc,cycles:String(cycles),received,stateSha256:token.stateSha256,flashSha256:token.flashSha256};
  }catch(e){destroyIdCheckpoint(token);throw e;}
 };
 try{
  if(!restore)g.tick(1024);
  const current=await canonical();
  try{
   if(restore){const a=privateCheckpoints.get(current.token),b=privateCheckpoints.get(restore.token);if(current.kind!==restore.kind||!idPacketEqual(a.native,b.native)||!idPacketEqual(a.flash,b.flash))throw Error('Generated original iD native recapture mismatch.');}
   else if(current.kind!=='baseline')throw Error('Generated original iD baseline unavailable.');
  }finally{destroyIdCheckpoint(current.token);}
 }catch(e){g.free();throw e;}
 const finish=()=>{active();if(!attached)return false;if(pressPending){g.input(0);pressPending=false;}attached=false;return g.finish();};
 return Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',lane,terminal,
  attach(){active();if(used||g.cycles()!==1024n||g.state()!=='detached')return false;attached=g.attach();if(attached)used=true;return attached;},
  start(){active();if(!attached||started)throw Error('Generated original iD requires explicit attached start.');g.input(1);started=true;pressPending=true;},
  tick(cycles=ID_PACKET_STEP){active();if(!attached||!started||cycles!==ID_PACKET_STEP||g.cycles()>=51200n)throw Error('Generated original iD requires exact 512-cycle active bounded step.');g.tick(cycles);if(pressPending){g.input(0);pressPending=false;}},
  offer(bytes){active();if(!attached||!started||nativeByteLength(bytes)!==1)throw Error('Generated original iD requires owned one-byte active peer input.');const b=new Uint8Array(bytes);try{return g.offer(b[0]);}finally{b.fill(0);}},
  take(){active();if(!attached||!started)throw Error('Generated original iD requires active transport.');const b=g.take();if(b===null)return new Uint8Array();if(g.take()!==null)throw Error('Generated original iD emitted unexpected multi-byte chunk.');return Uint8Array.of(b);},
  finish,detach:finish,cycles(){active();return g.cycles();},stats(){active();return g.stats();},state(){active();return g.state();},frame(){active();return g.frame();},
  async inspect(){const c=await canonical();try{active();const {token,...receipt}=c;return receipt;}finally{destroyIdCheckpoint(c.token);}},
  async checkpoint(){const c=await canonical();try{active();const outer=Object.freeze({stamp:'SYNTHETIC TEST ONLY',kind:c.kind});lineage.set(outer,c);return outer;}catch(e){destroyIdCheckpoint(c.token);throw e;}},
  releaseCheckpoint(outer){const c=lineage.get(outer);if(c){destroyIdCheckpoint(c.token);lineage.delete(outer);}},
  async rebuild(outer){if(live&&(attached||g.state()!=='detached'))throw Error('Generated original iD requires detached or discarded guest before rebuild.');const c=lineage.get(outer);if(!c)throw Error('Unknown, released or different generated original iD checkpoint.');const p=privateCheckpoints.get(c.token),tmp=Object.freeze({...c.token});privateCheckpoints.set(tmp,{native:new Uint8Array(p.native),flash:new Uint8Array(p.flash),firmwareSha256:p.firmwareSha256});try{const peer=await buildGeneratedIdPeer(binary,lane,lineage,{kind:c.kind,token:tmp});if(lineage.get(outer)!==c){peer.free();throw Error('Generated original iD checkpoint released during rebuild.');}return peer;}finally{destroyIdCheckpoint(tmp);}},
  async matchesCheckpoint(outer){const c=lineage.get(outer);if(!c)throw Error('Unknown, released or different generated original iD checkpoint.');const p=privateCheckpoints.get(c.token),native=new Uint8Array(p.native),flash=new Uint8Array(p.flash);let current;try{current=await canonical();active();if(lineage.get(outer)!==c)throw Error('Generated original iD checkpoint released during comparison.');const a=privateCheckpoints.get(current.token);return current.kind===c.kind&&idPacketEqual(a.native,native)&&idPacketEqual(a.flash,flash);}finally{native.fill(0);flash.fill(0);if(current)destroyIdCheckpoint(current.token);}},
  free(){if(live){live=false;g.free();}}
 });
}
export async function proveGeneratedOriginalIdPacket(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated original iD software and diagnostic fault accepted.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(!Object.hasOwn(d.binary,'value')||d.fault&&!Object.hasOwn(d.fault,'value'))throw Error('Generated original iD diagnostic fields must be plain values.');
 const fault=d.fault?.value??'none',binary=d.binary.value;
 if(!['none','cancel','corrupt'].includes(fault)||!int(nativeByteLength(binary),1,1024*1024))throw Error('Invalid fixed generated original iD diagnostic.');
 const wasm=new Uint8Array(binary),guests=[],all=[],tokens=[],roms=[],baseline=[],initialFrames=[],terminals=[],hashes=[];
 const capture=async g=>{const t=await g.capture();tokens.push(t);return t;};
 const restore=async(lane,token)=>{
  const g=await openIdStockNative({binary:wasm,firmware:roms[lane],firmwareSha256:hashes[lane],authorized:true,checkpoint:token});all.push(g);
  const again=await capture(g),a=privateCheckpoints.get(again),b=privateCheckpoints.get(token);if(again.stateSha256!==token.stateSha256||again.flashSha256!==token.flashSha256||!idPacketEqual(a.native,b.native)||!idPacketEqual(a.flash,b.flash))throw Error('Generated original iD fresh native checkpoint mismatch.');return g;
 };
 const positions=(state,expected)=>{const hits=[];for(let i=0;i<=state.length-expected.length;i++)if(state[i]===expected[0]&&idPacketEqual([...state.subarray(i,i+expected.length)],expected))hits.push(i);return hits;};
 try{
  for(let i=0;i<2;i++){
   const {rom,terminal}=idPacketProgram(i);roms.push(rom);terminals.push(terminal);hashes.push(await digest(rom));
   const g=await openIdStockNative({binary:wasm,firmware:rom,firmwareSha256:hashes[i],authorized:true});guests.push(g);all.push(g);
   g.tick(1024);baseline.push(await capture(g));initialFrames.push(g.frame());
   if(!g.attach())throw Error('Generated original iD native attach refused.');g.input(1);
  }
  const start=guests.map(g=>g.cycles()),out=[[],[]],chunks=[[],[]];let altered=false,steps=0;
  for(;steps<500;steps++){
   for(const g of guests)g.tick(ID_PACKET_STEP);
   if(steps===0)guests.forEach(g=>g.input(0));
   const current=guests.map(g=>g.cycles());
   if(current[0]!==current[1])throw Error('Generated original iD CPU barrier diverged. '+current.map(String));
   const frames=guests.map(g=>{const bytes=[];for(let n=0;n<32;n++){const v=g.take();if(v===null)break;bytes.push(v);}return bytes;});
   for(let i=0;i<2;i++){
    const frame=frames[i];if(!frame.length)continue;
    if(!idPacketEqual(frame,idPackets[i].slice(out[i].length,out[i].length+frame.length)))throw Error('Original iD native TX order mismatch.');
    out[i].push(...frame);chunks[i].push(frame.length);
    for(let x of frame){if(fault==='corrupt'&&i===0&&!altered){x^=1;altered=true;}if(!guests[1-i].offer(x))throw Error('Original iD native offer refused.');}
   }
   if(fault==='cancel'&&out.every(p=>p.length>0)){
    const cycles=guests.map(g=>g.cycles());if(!guests.every((g,i)=>!g.finish()&&g.state()==='discard-required'&&g.cycles()===cycles[i]))throw Error('Original iD cancellation did not quarantine native queue.');
    for(let i=0;i<2;i++){let rejected=false;try{await capture(guests[i]);}catch{rejected=true;}if(!rejected)throw Error('Interrupted original iD admitted native checkpoint.');guests[i].free();const fresh=await restore(i,baseline[i]);if(!idPacketEqual(fresh.frame(),initialFrames[i]))throw Error('Canceled original iD baseline LCD mismatch.');}
    return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',fault,refused:true,quarantined:true,freshBaselineExact:true,cycles:cycles.map(String),stockVerified:false,unlocks:false};
   }
   if(out.every(p=>p.length===ID_PACKET_N)&&guests.every(g=>{const s=g.stats();return s.consumed===ID_PACKET_N&&s.drained===ID_PACKET_N&&s.waiting===0;}))break;
  }
  if(steps===500)throw Error('Original iD native packet incomplete: '+JSON.stringify({out,stats:guests.map(g=>g.stats()),cycles:guests.map(g=>String(g.cycles()))}));
  // Both CPUs have already read all bytes; complete the final SRAM store and
  // terminal self-loop while TX is quiet. No host time acceleration.
  guests.forEach(g=>g.tick(ID_PACKET_STEP));
  const cycles=guests.map(g=>g.cycles()),stats=guests.map(g=>g.stats());
  if(cycles.some(c=>c!==51200n)||!guests.every(g=>g.finish()))throw Error('Original iD native terminal queues not quiet.');
  const terminal=await Promise.all(guests.map(capture)),frames=guests.map(g=>g.frame());
  const witnesses=terminal.map((t,i)=>{
   const p=privateCheckpoints.get(t),state=p.native;
   const expected=fault==='corrupt'&&i===1?[idPackets[0][0]^1,...idPackets[0].slice(1)]:idPackets[1-i];
   const hits=positions(state,expected),v=new DataView(state.buffer,state.byteOffset,state.byteLength);
   if(hits.length!==1||hits[0]!==2452||v.getUint32(5*4,true)!==ID_PACKET_RAM+ID_PACKET_N||v.getUint32(6*4,true)!==expected.at(-1)||v.getUint32(88,true)!==terminals[i])
    throw Error('Original iD native guest SRAM witness mismatch: '+JSON.stringify({hits,r5:v.getUint32(20,true),r6:v.getUint32(24,true),terminal:terminals[i],nativePc:v.getUint32(88,true),stateLength:state.length}));
   return {received:expected,ramWitnessOffset:hits[0],nativePc:v.getUint32(88,true),cycles:String(cycles[i]),stateSha256:t.stateSha256};
  });
  if(fault==='corrupt'){
   if(!altered||positions(privateCheckpoints.get(terminal[1]).native,idPackets[0]).length!==0)throw Error('Original iD corruption was not observed.');
   return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',fault,refused:true,nativeRamMismatch:true,stockVerified:false,unlocks:false};
  }
  guests.forEach(g=>g.free());
  for(let i=0;i<2;i++){
   const fresh=await restore(i,terminal[i]),rolled=await restore(i,baseline[i]);
   const still=await capture(fresh),a=privateCheckpoints.get(still),b=privateCheckpoints.get(terminal[i]);if(!idPacketEqual(a.native,b.native)||!idPacketEqual(a.flash,b.flash))throw Error('Original iD displaced checkpoint changed during rollback.');
   if(!idPacketEqual(fresh.frame(),frames[i])||!idPacketEqual(rolled.frame(),initialFrames[i])||fresh.cycles()!==cycles[i]||rolled.cycles()!==start[i]||
      terminal[i].flashSha256!==baseline[i].flashSha256||terminal[i].stateSha256===baseline[i].stateSha256)throw Error('Original iD native restore/rollback or immutable NOR mismatch.');
  }
  return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',packetBytes:ID_PACKET_N,barriers:steps+2,chunks,stats,witnesses,
   nativeBaselineCycles:start.map(String),freshExactNativeRestore:true,rollbackExact:true,displacedRetained:true,flashUnchanged:true,stockVerified:false,unlocks:false};
 }finally{
  all.forEach(g=>g.free());for(const token of tokens){const p=privateCheckpoints.get(token);if(p){p.native.fill(0);p.flash.fill(0);privateCheckpoints.delete(token);}}
  roms.forEach(r=>r.fill(0));wasm.fill(0);
 }
}

// Distinct generated Photo Studio native CPU receiver diagnostic. Only the
// documented original iD *raw record metadata* and checksum are modeled;
// private ready/result markers are generated software, NOT retail IR frames.
const MEDIA_RECORD_SIZE=256,MEDIA_RAM=0x800;
function generatedIdMediaRecord(flag){
 const b=new Uint8Array(MEDIA_RECORD_SIZE),v=new DataView(b.buffer);
 b.set(new TextEncoder().encode('TAMAGO'));v.setUint32(0x48,MEDIA_RECORD_SIZE);
 b.set([2,3,0,flag],0x4e);
 for(let i=0x60;i<b.length-2;i++)b[i]=(i*37+flag*59+Math.floor(i/64)*13)&255;
 v.setUint16(b.length-2,b.subarray(0,b.length-2).reduce((n,x)=>n+x,0)&65535);
 return b;
}
function idMediaProgram(flag){
 const rom=new Uint8Array(0x400000),v=new DataView(rom.buffer),code=[],failChecksum=[],failRoute=[];
 v.setUint32(0,ID_PACKET_BASE,true);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const poll=(a,mask,branch)=>{ld(a,2);code.push(0x7000|(mask<<4)|2,branch|0xfe);};
 const branch=(op,at)=>{const rel=at-code.length;if(rel<-128||rel>127)throw Error('Generated iD media branch out of range.');code.push(op|(rel&255));};
 const needByte=(address,byte)=>{code.push(0xc000|(address-MEDIA_RAM));ld(1,6);imm(8,byte);code.push(0x2a86);failRoute.push(code.length);code.push(0);};
 imm(1,0x300b16);imm(2,4);st(1,2);
 imm(1,0x300b17);imm(2,0);st(1,2);
 imm(1,0x300b15);imm(2,1);st(1,2);
 imm(1,0x300380);poll(1,1,0x1a00);
 imm(1,0x300b12);imm(3,0x300b11);imm(4,0x300b10);imm(5,MEDIA_RAM);
 // Explicit generated diagnostic marker, not a stock IR opcode.
 poll(1,2,0x1800);imm(6,0x7e);st(4,6);
 imm(7,0);imm(9,MEDIA_RECORD_SIZE-2);
 const sumLoop=code.length;
 poll(1,1,0x1800);ld(3,6);code.push(0x3556,0x2267,0x6419); // native SRAM store, add r7,r6, decrement count
 branch(0x1a00,sumLoop);
 // Actual native CPU reconstructs the big-endian 16-bit transmitted
 // checksum from final two bytes. Sum cannot overflow 16 bits at 254 bytes.
 poll(1,1,0x1800);ld(3,6);code.push(0x3556,0x2e68,0x8c88); // mov r8,r6 then shift by eight
 poll(1,1,0x1800);ld(3,6);code.push(0x3556,0x2268,0x2e8b,0x2a87); // add low byte; cmp r7,r8
 failChecksum.push(code.length);code.push(0);
 // Documented original iD category tuple (upstream tools/dlc.c);
 // also verify fixed raw record magic, empty iD ID and declared length.
 imm(1,MEDIA_RAM);
 for(const [offset,value] of [...[84,65,77,65,71,79].map((x,i)=>[i,x]),[0x34,0],[0x48,0],[0x49,0],[0x4a,1],[0x4b,0],[0x4e,2],[0x4f,3],[0x51,flag]])needByte(MEDIA_RAM+offset,value);
 // ACK markers are synthetic only. CPU stores diagnostic result in r10.
 imm(10,0xa1);const yes=code.length;code.push(0);
 const checksum=code.length;imm(10,0xe1);const noChecksum=code.length;code.push(0);
 const route=code.length;imm(10,0xe2);
 const send=code.length;imm(1,0x300b12);poll(1,2,0x1800);st(4,10);
 const terminal=ID_PACKET_BASE+code.length*2;code.push(0x1e00);
 const patch=(at,to,op)=>{let rel=to-at;if(rel<-128||rel>127)throw Error('Generated iD media patch out of range '+rel);code[at]=op|(rel&255);};
 for(const at of failChecksum)patch(at,checksum,0x1a00);
 for(const at of failRoute)patch(at,route,0x1a00);
 patch(yes,send,0x1e00);patch(noChecksum,send,0x1e00);
 code.forEach((op,i)=>v.setUint16(0x400+i*2,op,true));return {rom,terminal};
}
export async function proveGeneratedOriginalIdPhotoRecord(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','category','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated original iD photo record diagnostic.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated iD photo record values only.');
 const binary=d.binary.value,category=d.category?.value??'photo-dress',fault=d.fault?.value??'none';
 if(!['photo-dress','photo-background'].includes(category)||!['none','wrong-category','foreign-layout','bad-length','checksum','cancel','truncated'].includes(fault)||!int(nativeByteLength(binary),1,1024*1024))
  throw Error('Require documented generated iD outfit or backdrop only; no unsupported movie record.');
 const flag=category==='photo-dress'?1:2,wasm=new Uint8Array(binary),{rom,terminal}=idMediaProgram(flag);
 const payload=generatedIdMediaRecord(fault==='wrong-category'?3-flag:flag),guests=new Set(),tokens=[];
 if(fault==='checksum')payload[0x80]^=1;
 if(fault==='foreign-layout'||fault==='bad-length'){
  const v=new DataView(payload.buffer);if(fault==='foreign-layout'){payload[0x50]=3;payload[0x4f]=0;}else v.setUint32(0x48,MEDIA_RECORD_SIZE-1);
  v.setUint16(payload.length-2,payload.subarray(0,payload.length-2).reduce((n,x)=>n+x,0)&65535);
 }
 const need=(x,msg)=>{if(!x)throw Error(msg);};
 const capture=async g=>{const t=await g.capture();tokens.push(t);return t;};
 const close=g=>{if(guests.has(g)){guests.delete(g);g.free();}};
 try{
  const firmwareSha256=await digest(rom);
  async function open(checkpoint){const g=await openIdStockNative({binary:wasm,firmware:rom,firmwareSha256,authorized:true,checkpoint});guests.add(g);return g;}
  const baseGuest=await open();baseGuest.tick(1024);const baseline=await capture(baseGuest),baseFrame=baseGuest.frame(),p0=privateCheckpoints.get(baseline),
   v0=new DataView(p0.native.buffer,p0.native.byteOffset,p0.native.byteLength);
  need(v0.getUint32(88,true)===12583986&&p0.native.subarray(2452,2452+MEDIA_RECORD_SIZE).every(x=>x===0),'Native iD photo baseline not quiet.');
  async function fresh(cp,frame){const x=await open(cp),again=await capture(x),a=privateCheckpoints.get(again),b=privateCheckpoints.get(cp);
   need(idPacketEqual(a.native,b.native)&&idPacketEqual(a.flash,b.flash)&&idPacketEqual(x.frame(),frame),'Generated iD native photo fresh checkpoint or LCD mismatch.');return x;}
  need(baseGuest.attach(),'Native generated iD photo UART attach refused.');baseGuest.input(1);baseGuest.tick(ID_PACKET_STEP);baseGuest.input(0);
  let steps=1,marker=null,sent=0;
  const tick=()=>{need(steps++<2000,'Generated iD media diagnostic exceeded bounded native cycles.');baseGuest.tick(ID_PACKET_STEP);};
  while(marker===null){tick();marker=baseGuest.take();}
  need(marker===0x7e,'Native generated iD diagnostic ready marker missing.');
  const limit=fault==='truncated'?128:MEDIA_RECORD_SIZE;
  let output=null;
  while(sent<limit){
   if(baseGuest.stats().consumed===sent){
    need(baseGuest.offer(payload[sent]),'Actual native iD media offer refused.');sent++;
    if(fault==='cancel'&&sent===129){
     need(!baseGuest.finish()&&baseGuest.state()==='discard-required','Pending native iD generated photo cancel failed to quarantine.');
     let refused=false;try{await capture(baseGuest);}catch{refused=true;}need(refused,'Canceled native iD photo checkpoint admitted.');
     const cycles=String(baseGuest.cycles());close(baseGuest);const restored=await fresh(baseline,baseFrame);close(restored);
     return {stamp:'SYNTHETIC TEST ONLY',model:'id',category,fault,refused:true,quarantined:true,payloadBytesOffered:sent,cycles,rollbackExact:true,stockVerified:false,unlocks:false};
    }
   }
   tick();const unexpected=baseGuest.take();if(unexpected!==null)throw Error('Native generated iD photo emitted result before complete record.');
  }
  if(fault==='truncated'){
   for(let i=0;i<16;i++){tick();need(baseGuest.take()===null,'Truncated generated record produced result.');}
   const stats=baseGuest.stats();need(stats.consumed===limit&&stats.waiting===0,'Truncated generated record native prefix not consumed.');
   // Native UART can be electrically quiet despite a CPU waiting for the
   // remaining record. Never publish a terminal checkpoint without result.
   const electricalQuiet=baseGuest.finish();close(baseGuest);const restored=await fresh(baseline,baseFrame);close(restored);
   return {stamp:'SYNTHETIC TEST ONLY',model:'id',category,fault,refused:true,electricalQuiet,payloadBytesOffered:sent,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  while(output===null){tick();output=baseGuest.take();}
  tick();
  const stats=baseGuest.stats(),expectedResult=fault==='checksum'?0xe1:['wrong-category','foreign-layout','bad-length'].includes(fault)?0xe2:0xa1;
  need(output===expectedResult&&stats.offered===MEDIA_RECORD_SIZE&&stats.consumed===MEDIA_RECORD_SIZE&&stats.drained===2&&stats.waiting===0&&baseGuest.finish(),'Native iD CPU generated record route/checksum result or UART quiet mismatch '+JSON.stringify({output,expectedResult,stats}));
  const terminalCycles=String(baseGuest.cycles()),post=await capture(baseGuest),frame=baseGuest.frame(),p=privateCheckpoints.get(post),v=new DataView(p.native.buffer,p.native.byteOffset,p.native.byteLength),
   received=p.native.subarray(2452,2452+MEDIA_RECORD_SIZE),actualSum=v.getUint32(28,true),receivedChecksum=v.getUint32(44,true),nativeResult=v.getUint32(40,true),nativePc=v.getUint32(88,true);
  need(idPacketEqual(received,payload)&&nativePc===terminal&&v.getUint32(20,true)===MEDIA_RAM+MEDIA_RECORD_SIZE&&actualSum===payload.subarray(0,254).reduce((a,b)=>a+b,0)&&receivedChecksum===new DataView(payload.buffer).getUint16(254)&&nativeResult===expectedResult&&post.flashSha256===baseline.flashSha256,'Native iD photo SRAM/CPU receipt mismatch '+JSON.stringify({actualSum,receivedChecksum,nativeResult,nativePc,terminal,r5:v.getUint32(20,true)}));
  close(baseGuest);
  const displaced=await fresh(post,frame),rollback=await fresh(baseline,baseFrame),retained=await capture(displaced);
  need(retained.stateSha256===post.stateSha256&&retained.flashSha256===post.flashSha256,'Generated iD displaced photo checkpoint lost.');
  close(displaced);close(rollback);
  return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',category,fault,generatedRecordOnly:true,payloadBytes:MEDIA_RECORD_SIZE,actualNativeCpuChecksum:actualSum,receivedChecksum,nativeResult,expectedFlag:flag,receivedFlag:payload[0x51],acceptedDiagnostic:fault==='none',
   nativeReceivedExact:true,nativePc,cycles:terminalCycles,
   stats,steps,flashUnchanged:true,freshNativeExact:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{for(const g of guests)close(g);for(const t of tokens)destroyIdCheckpoint(t);rom.fill(0);payload.fill(0);wasm.fill(0);}
}

// Separate original iD generated native photo NOR diagnostic.
function idMediaNorProgram(flag){
 const rom=new Uint8Array(0x400000),v=new DataView(rom.buffer),code=[],failChecksum=[],failRoute=[],failExact=[];
 const reference=generatedIdMediaRecord(flag),slot=flag===1?0x3f0000:0x3ee000;
 v.setUint32(0,ID_PACKET_BASE,true);rom.fill(255,slot,slot+8192);rom.set(reference,0x2000);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const poll=(a,mask,branch)=>{ld(a,2);code.push(0x7000|(mask<<4)|2,branch|0xfe);};
 const branch=(op,at)=>{const rel=at-code.length;if(rel<-128||rel>127)throw Error('Generated iD media branch out of range.');code.push(op|(rel&255));};
 const needByte=(address,byte)=>{code.push(0xc000|(address-MEDIA_RAM));ld(1,6);imm(8,byte);code.push(0x2a86);failRoute.push(code.length);code.push(0);};
 imm(1,0x300b16);imm(2,4);st(1,2);
 imm(1,0x300b17);imm(2,0);st(1,2);
 imm(1,0x300b15);imm(2,1);st(1,2);
 imm(1,0x300380);poll(1,1,0x1a00);
 imm(1,0x300b12);imm(3,0x300b11);imm(4,0x300b10);imm(5,MEDIA_RAM);
 // Explicit generated diagnostic marker, not a stock IR opcode.
 poll(1,2,0x1800);imm(6,0x7e);st(4,6);
 imm(7,0);imm(9,MEDIA_RECORD_SIZE-2);
 const sumLoop=code.length;
 poll(1,1,0x1800);ld(3,6);code.push(0x3556,0x2267,0x6419); // native SRAM store, add r7,r6, decrement count
 branch(0x1a00,sumLoop);
 // Actual native CPU reconstructs the big-endian 16-bit transmitted
 // checksum from final two bytes. Sum cannot overflow 16 bits at 254 bytes.
 poll(1,1,0x1800);ld(3,6);code.push(0x3556,0x2e68,0x8c88); // mov r8,r6 then shift by eight
 poll(1,1,0x1800);ld(3,6);code.push(0x3556,0x2268,0x2e8b,0x2a87); // add low byte; cmp r7,r8
 failChecksum.push(code.length);code.push(0);
 // Documented original iD category tuple (upstream tools/dlc.c);
 // also verify fixed raw record magic, empty iD ID and declared length.
 imm(1,MEDIA_RAM);
 for(const [offset,value] of [...[84,65,77,65,71,79].map((x,i)=>[i,x]),[0x34,0],[0x48,0],[0x49,0],[0x4a,1],[0x4b,0],[0x4e,2],[0x4f,3],[0x51,flag]])needByte(MEDIA_RAM+offset,value);
 // Additional native exact generated record comparison, after native
 // checksum and original iD-specific category route, before result/approval.
 imm(12,0);code.push(0x2e7c); // retain actual native additive checksum
 imm(1,MEDIA_RAM);imm(3,0x00c02000);imm(8,MEDIA_RECORD_SIZE);
 const compare=code.length;code.push(0x2516,0x2537,0x2a76);failExact.push(code.length);code.push(0);code.push(0x6418);branch(0x1a00,compare);
 imm(10,0xa1);const yes=code.length;code.push(0);
 const checksum=code.length;imm(10,0xe1);const noChecksum=code.length;code.push(0);
 const route=code.length;imm(10,0xe2);const noRoute=code.length;code.push(0);
 const exact=code.length;imm(10,0xe3);
 const send=code.length;imm(1,0x300b12);poll(1,2,0x1800);st(4,10);
 imm(8,0xa1);code.push(0x2a8a);const validBranch=code.length;code.push(0);
 const reject=ID_PACKET_BASE+code.length*2;code.push(0x1e00);
 const valid=code.length;
 // Copy original native NOR routine to RAM before its flash becomes busy.
 imm(1,0x00c02400);imm(5,0x1000);const countPatch=code.length;imm(8,0);
 const copy=code.length;code.push(0x2516,0x3556,0x6418);branch(0x1a00,copy);
 imm(1,0x300380);const waitPc=ID_PACKET_BASE+code.length*2;poll(1,2,0x1a00);
 imm(1,0x1000);code.push(0x0681);
 const patch=(at,to,op)=>{let rel=to-at;if(rel<-128||rel>127)throw Error('Generated iD media patch out of range '+rel);code[at]=op|(rel&255);};
 for(const at of failChecksum)patch(at,checksum,0x1a00);
 for(const at of failRoute)patch(at,route,0x1a00);
 patch(yes,send,0x1e00);patch(noChecksum,send,0x1e00);patch(noRoute,send,0x1e00);for(const at of failExact)patch(at,exact,0x1a00);patch(validBranch,valid,0x1800);
 const boot=code.slice();code.length=0;
 imm(1,MEDIA_RAM);imm(3,0x00c00000+slot);imm(4,0x00c00aaa);imm(7,0x00c00554);imm(5,0xa00);imm(8,MEDIA_RECORD_SIZE);
 const loop=code.length;code.push(0x2516);imm(2,0xaa);st(4,2);imm(2,0x55);st(7,2);imm(2,0xa0);st(4,2);st(3,6);
 ld(3,2);ld(3,2);ld(3,2);code.push(0x2536,0x3556,0x6418);branch(0x1a00,loop);
 imm(10,0xa2);const terminal=0x1000+code.length*2;code.push(0x1e00);const routine=code.slice();code.length=0;imm(8,routine.length*2);boot.splice(countPatch,3,...code);
 boot.forEach((op,i)=>v.setUint16(0x400+i*2,op,true));routine.forEach((op,i)=>v.setUint16(0x2400+i*2,op,true));
 return {rom,terminal,reject,waitPc,slot,reference};
}
async function runGeneratedOriginalIdPhotoNor(input={},fixture=false){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','category','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated original iD photo NOR diagnostic.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated iD photo NOR plain values only.');
 const binary=d.binary.value,category=d.category?.value??'photo-dress',fault=d.fault?.value??'none';
 if(!['photo-dress','photo-background'].includes(category)||!['none','wrong-category','foreign-layout','bad-length','checksum','body','cancel','truncated','cancel-validated','cancel-program'].includes(fault)||!int(nativeByteLength(binary),1,1024*1024))throw Error('Only documented generated iD photo category / fault.');
 const flag=category==='photo-dress'?1:2,wasm=new Uint8Array(binary),{rom,terminal,reject,waitPc,slot,reference}=idMediaNorProgram(flag),payload=generatedIdMediaRecord(fault==='wrong-category'?3-flag:flag),guests=new Set(),tokens=[];
 if(fault==='checksum')payload[0x80]^=1;
 if(['foreign-layout','bad-length','body'].includes(fault)){
  const v=new DataView(payload.buffer);if(fault==='foreign-layout'){payload[0x50]=3;payload[0x4f]=0;}else if(fault==='bad-length')v.setUint32(0x48,MEDIA_RECORD_SIZE-1);else payload[0x80]^=1;
  v.setUint16(MEDIA_RECORD_SIZE-2,payload.subarray(0,-2).reduce((a,b)=>a+b,0));
 }
 const need=(x,msg)=>{if(!x)throw Error('Generated native original iD NOR: '+msg);};
 const capture=async g=>{const t=await g.capture();tokens.push(t);return t;};
 const close=g=>{if(guests.delete(g))g.free();};
 try{
  const firmwareSha256=await digest(rom);
  async function open(checkpoint){const g=await openIdStockNative({binary:wasm,firmware:rom,firmwareSha256,authorized:true,checkpoint});guests.add(g);return g;}
  const g=await open();g.tick(1024);const base=await capture(g),baseFrame=g.frame(),b0=privateCheckpoints.get(base);
  async function fresh(cp,frame){const x=await open(cp),again=await capture(x),a=privateCheckpoints.get(again),b=privateCheckpoints.get(cp);
   need(idPacketEqual(a.native,b.native)&&idPacketEqual(a.flash,b.flash)&&idPacketEqual(x.frame(),frame),'fresh exact checkpoint or LCD mismatch');return x;}
  need(new DataView(b0.native.buffer).getUint32(88,true)===12583986&&b0.native.subarray(2452,2452+256).every(x=>x===0)&&base.flashSha256===firmwareSha256,'quiet baseline mismatch');
  need(g.attach(),'native UART attach refused');g.input(1);g.tick(512);g.input(0);
  let steps=1,ready=null,sent=0;
  const tick=()=>{need(steps++<2000,'bounded receive failed');g.tick(512);};
  while(ready===null){tick();ready=g.take();}need(ready===0x7e,'native ready mismatch');
  const limit=fault==='truncated'?128:256;
  while(sent<limit){
   if(g.stats().consumed===sent){
    need(g.offer(payload[sent++]),'native offer refused');
    if(fault==='cancel'&&sent===129){
     need(!g.finish()&&g.state()==='discard-required','native cancel not quarantined');let refused=false;try{await capture(g);}catch{refused=true;}need(refused,'Canceled native checkpoint admitted');
     close(g);close(await fresh(base,baseFrame));return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',category,fault,refused:true,quarantined:true,payloadBytesOffered:sent,nativeProgramNotAdmitted:true,rollbackExact:true,stockVerified:false,unlocks:false};
    }
   }
   tick();need(g.take()===null,'result before complete native record');
  }
  if(fault==='truncated'){
   for(let i=0;i<16;i++){tick();need(g.take()===null,'truncated result');}
   need(g.stats().consumed===128&&g.stats().waiting===0,'truncated actual receive mismatch');
   const electricalQuiet=g.finish();close(g);close(await fresh(base,baseFrame));
   return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',category,fault,refused:true,electricalQuiet,payloadBytesOffered:sent,nativeProgramNotAdmitted:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  let output=null;while(output===null){tick();output=g.take();}tick();
  const stats=g.stats(),expected=fault==='checksum'?0xe1:['wrong-category','foreign-layout','bad-length'].includes(fault)?0xe2:fault==='body'?0xe3:0xa1;
  need(output===expected&&stats.offered===256&&stats.consumed===256&&stats.drained===2&&stats.waiting===0&&g.finish(),'native route/checksum/exact output '+JSON.stringify({output,expected,stats}));
  let pre=await capture(g),q=privateCheckpoints.get(pre),v=new DataView(q.native.buffer),pc=v.getUint32(88,true);
  if(expected===0xa1&&!(pc>=waitPc&&pc<waitPc+6)){g.tick(4096);pre=await capture(g);q=privateCheckpoints.get(pre);v=new DataView(q.native.buffer);pc=v.getUint32(88,true);}
  const received=q.native.subarray(2452,2452+256),marker=v.getUint32(40,true),beforeProgramCycles=String(g.cycles()),preFrame=g.frame();
  need(marker===expected&&idPacketEqual(received,payload)&&pre.flashSha256===base.flashSha256&&(expected===0xa1?pc>=waitPc&&pc<waitPc+6:pc===reject),'native validator/pre-write mismatch '+JSON.stringify({pc,waitPc,reject,marker,expected,cycle:beforeProgramCycles}));
  const common={stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',category,fault,actualGuestCpu:true,generatedRecordOnly:true,payloadBytes:256,nativeValidationMarker:marker,nativeValidationPC:pc,nativeValidationCycles:beforeProgramCycles,flashUnchangedBeforeApproval:true,nativeRecordSha256:await digest(received),stats,stockVerified:false,unlocks:false};
  if(expected!==0xa1||fault==='cancel-validated'){
   close(g);close(await fresh(pre,preFrame));close(await fresh(base,baseFrame));
   return {...common,acceptedDiagnostic:false,nativeProgrammedBytes:0,flashUnchanged:true,rollbackExact:true,displacedRetained:true};
  }
  g.input(2);let end=null,partial=null,busyBlocked=0;
  for(let i=0;i<500;i++){
   g.tick(fault==='cancel-program'&&i>0?32:512);if(!i)g.input(0);
   let t;try{t=await capture(g);}catch{busyBlocked++;continue;}
   const s=privateCheckpoints.get(t),x=new DataView(s.native.buffer),nativePc=x.getUint32(88,true);
   if(x.getUint32(40,true)===0xa2&&nativePc===terminal){end=t;break;}
   const changed=s.flash.subarray(slot,slot+256).filter(x=>x!==255).length;
   if(fault==='cancel-program'&&changed>0&&changed<reference.filter(x=>x!==255).length){partial={changed,cycles:String(g.cycles())};break;}
   destroyIdCheckpoint(t);tokens.pop();
  }
  if(fault==='cancel-program'){
   need(partial&&!end,'actual native partial write unavailable');close(g);close(await fresh(base,baseFrame));
   return {...common,acceptedDiagnostic:false,partialChangedBytes:partial.changed,partialCycles:partial.cycles,busyBlocked,flashUnchangedAfterRollback:true,rollbackExact:true};
  }
  need(end,'native NOR program did not reach terminal');
  const p=privateCheckpoints.get(end),readback=p.native.subarray(2452+0x200,2452+0x200+256),endFrame=g.frame(),terminalCycles=String(g.cycles());
  const expectedFlash=rom.slice();expectedFlash.set(reference,slot);
  need(idPacketEqual(p.flash,expectedFlash)&&idPacketEqual(readback,reference),'actual native NOR byte/readback mismatch '+JSON.stringify({first:[...p.flash.subarray(slot,slot+16)],readback:[...readback.subarray(0,16)],expected:[...reference.subarray(0,16)]}));
  expectedFlash.fill(0);close(g);const displaced=await fresh(end,endFrame);close(await fresh(base,baseFrame));const retained=await capture(displaced);need(retained.flashSha256===end.flashSha256&&retained.stateSha256===end.stateSha256,'displaced lost');close(displaced);
  const result={...common,acceptedDiagnostic:true,nativeProgrammedBytes:256,nativeReadbackBytes:256,nativeFlashOffset:slot,nativeReadbackSha256:await digest(readback),terminalCycles,terminalPC:terminal,busyBlocked,freshNativeExact:true,rollbackExact:true,displacedRetained:true};
  // Export only the deterministic, fixed generated diagnostic checkpoints.
  // No stock tokens or arbitrary guest checkpoint serialization.
  return fixture?{receipt:result,baseline:{native:b0.native.slice(),flash:b0.flash.slice()},displaced:{native:p.native.slice(),flash:p.flash.slice()},baselineLcd:baseFrame.slice(),displacedLcd:endFrame.slice()}:result;
 }finally{for(const g of guests)close(g);for(const t of tokens)destroyIdCheckpoint(t);rom.fill(0);reference.fill(0);payload.fill(0);wasm.fill(0);}
}

export async function proveGeneratedOriginalIdPhotoNor(input={}){return runGeneratedOriginalIdPhotoNor(input);}
export async function generatedOriginalIdPhotoNorColdFixture(input={}){
 if(!exact(input,['binary','category']))throw Error('Fixed generated iD cold inputs only.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated iD cold plain values only.');
 if(!['photo-dress','photo-background'].includes(d.category.value))throw Error('Fixed generated iD cold photo category only.');
 return runGeneratedOriginalIdPhotoNor({binary:d.binary.value,category:d.category.value},true);
}
// Completely separate fixed-generated-only cold check. Compare every persisted
// byte to a freshly executed native transaction BEFORE issuing private tokens.
// A modified file, foreign category, stock firmware or arbitrary native state
// cannot become a restore token by merely claiming a matching digest.
export async function verifyGeneratedOriginalIdPhotoNorCold(input={}){
 if(!exact(input,['binary','category','saved']))throw Error('Fixed generated iD cold inputs only.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated iD cold plain values only.');
 const category=d.category.value,binary=d.binary.value,saved=d.saved.value;
 if(!['photo-dress','photo-background'].includes(category)||!int(nativeByteLength(binary),1,1024*1024)||!exact(saved,['baseline','displaced']))throw Error('Fixed generated iD cold fixture only.');
 const props=Object.getOwnPropertyDescriptors(saved),sourceProps={},states={};
 for(const k of ['baseline','displaced']){
  if(!Object.hasOwn(props[k],'value')||!exact(props[k].value,['native','flash']))throw Error('Invalid generated iD cold checkpoint.');
  const q=Object.getOwnPropertyDescriptors(props[k].value);
  if(Object.values(q).some(x=>!Object.hasOwn(x,'value'))||!int(nativeByteLength(q.native.value),1,8*1024*1024)||nativeByteLength(q.flash.value)!==0x400000)throw Error('Invalid generated iD cold checkpoint size.');
  sourceProps[k]=q;
 }
 for(const k of ['baseline','displaced'])states[k]={native:new Uint8Array(sourceProps[k].native.value),flash:new Uint8Array(sourceProps[k].flash.value)};
 const wasm=new Uint8Array(binary),{rom,reference}=idMediaNorProgram(category==='photo-dress'?1:2);
 let expected;
 try{
  expected=await runGeneratedOriginalIdPhotoNor({binary:wasm,category},true);
  for(const k of ['baseline','displaced'])for(const f of ['native','flash'])if(!idPacketEqual(states[k][f],expected[k][f]))throw Error('Exact deterministic original iD cold checkpoint mismatch.');
  const firmwareSha256=await digest(rom);
  for(const k of ['displaced','baseline']){
   const source=states[k],token=Object.freeze({model:'id',profile:'original-id-4MiB',firmwareSha256,stateSha256:await digest(source.native),flashSha256:await digest(source.flash)});
   privateCheckpoints.set(token,{...source,firmwareSha256});
   let guest,again;
   try{
    guest=await openIdStockNative({binary:wasm,firmware:rom,firmwareSha256,authorized:true,checkpoint:token});
    again=await guest.capture();const recapture=privateCheckpoints.get(again);
    if(!idPacketEqual(recapture.native,source.native)||!idPacketEqual(recapture.flash,source.flash)||!idPacketEqual(guest.frame(),expected[k+'Lcd']))throw Error('Original iD native cold replay or LCD mismatch.');
   }finally{guest?.free();if(again)destroyIdCheckpoint(again);destroyIdCheckpoint(token);}
  }
  return {stamp:'SYNTHETIC TEST ONLY',model:'id',profile:'original-id-4MiB',category,coldBaseline:true,coldDisplaced:true,stockVerified:false,unlocks:false};
 }finally{for(const value of Object.values(states)){value.native.fill(0);value.flash.fill(0);}if(expected)for(const k of ['baseline','displaced']){expected[k].native.fill(0);expected[k].flash.fill(0);expected[k+'Lcd'].fill(0);}wasm.fill(0);rom.fill(0);reference.fill(0);}
}
