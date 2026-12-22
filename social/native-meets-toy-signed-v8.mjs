// Generated-only T18 toy UART diagnostic V8. Reuses pinned signed peer
// transport; never registers a production friendship, save or stock gate.
export const PROFILE='generated-t18-toy-uart-batch-20us-v8';
// Exact generated fixture scheduler checkpoints from independent native
// and browser runs; these are protocol fields, not cryptographic attestation
// of the other emulator. Real stock timing is explicitly not inferred.
const TIMING=[{barrier:'27016',deadline:'25520'},{barrier:'27040',deadline:'25536'}];
const PACKETS=[Uint8Array.of(0xa5,0x3c,0x81,0x6e),Uint8Array.of(0x47,0xd2,0x95,0xb0)];
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const digest=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',x));
const hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const word=(b,o)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(o,true);
const issued=new WeakSet();
export async function generatedFactory({firmwareSha,wasmSha,terminal}){
 const get=async u=>new Uint8Array(await(await fetch(u)).arrayBuffer()),[rom,wasm]=await Promise.all([get('/generated.bin'),get('/candidate.wasm')]);
 check(hex(await digest(rom))===firmwareSha&&hex(await digest(wasm))===wasmSha,'generated identity mismatch');
 const mod=await WebAssembly.compile(wasm);check(WebAssembly.Module.imports(mod).length===0,'unexpected native imports');
 return async lane=>{const {exports:e}=await WebAssembly.instantiate(mod);e._initialize();
  const local=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  const buf=(data,fn)=>{const p=e.pp_d2_toy_alloc(data.length);check(p,'allocation');try{local(p,data.length).set(data);return fn(p,data.length);}finally{e.pp_d2_toy_free(p);}};
  const output=(size,fn)=>{const p=e.pp_d2_toy_alloc(size);check(p,'allocation');try{return fn(p,size)?local(p,size).slice():null;}finally{e.pp_d2_toy_free(p);}};
  check(buf(rom,(p,n)=>e.pp_d2_toy_open(p,n,lane))===1,'generated boot');
  const capture=()=>({raw:output(e.pp_web_on_save_size(),p=>{e.pp_web_on_save(p);return true;}),frame:output(128*128*4,p=>{e.pp_web_on_frame(p);return true;})});
  const checkpoint=async()=>{const n=e.pp_d2_toy_checkpoint_size();check(n>0,'pending native checkpoint');const data=output(n,(p,n)=>e.pp_d2_toy_capture(p,n));check(data&&eq(data,capture().raw),'native capture');
   const token=Object.freeze({data,sha:hex(await digest(data)),lane});issued.add(token);return token;};
  const restore=async t=>{check(issued.has(t)&&t.lane===lane,'unissued/wrong lane');const data=t.data.slice();check(t.sha===hex(await digest(data))&&buf(data,(p,n)=>e.pp_d2_toy_restore(p,n))===1,'native restore');};
  const compare=(actual,previous)=>{const x=actual.raw,y=previous.raw,regs=e.tg18_d2_toy_register_offset(),count=e.tg18_d2_toy_register_count_offset();
   check(x.length===y.length&&eq(actual.frame,previous.frame)&&!eq(x,y)&&count===regs+2048,'canonical layout');
   const map=b=>{const m=new Map();for(let i=0;i<256;i++){const a=word(b,regs+8*i),v=word(b,regs+8*i+4);if(a!==1)m.set(a,v);}return m;};
   const old=map(y),fresh=map(x);for(const a of [0xd0100030,0xd0100034,0xd0100038,0xd03001fc]){check(!old.has(a)&&fresh.get(a)===0,'known inserted zero register');fresh.delete(a);}
   let changes=0;for(let i=0;i<x.length;i++)changes+=x[i]!==y[i];
   check(changes===14&&old.size===fresh.size&&[...old].every(([a,v])=>fresh.get(a)===v)&&word(x,count)-word(y,count)===4&&eq(x.subarray(0,regs),y.subarray(0,regs))&&eq(x.subarray(count+4),y.subarray(count+4)),'native restore mismatch');return true;
  };
  const inspect=()=>{const raw=capture().raw,off=raw.length-0x800000-0x20000+0x100;return {pc:word(raw,12+15*4),received:Array.from({length:4},(_,i)=>word(raw,off+4*i)),cycles:String(e.pp_d2_toy_cycles()),txn:e.pp_d2_toy_txn(),waiting:e.pp_d2_toy_waiting(),consumed:e.pp_d2_toy_consumed(),nativeRx:e.pp_d2_toy_native_rx_count(),ticks:Array.from({length:4},(_,i)=>String(e.pp_d2_toy_rx_cycle(i))),pace:String(e.pp_d2_toy_byte_cycles()),terminal,quiet:e.pp_d2_toy_checkpoint_size()>0};
  };
  return Object.freeze({lane,stamp:'SYNTHETIC TEST ONLY',capture,checkpoint,restore,compare,inspect,cycles:()=>e.pp_d2_toy_cycles(),deadline:()=>e.pp_d2_toy_tx_deadline(),start:()=>check(e.pp_d2_toy_start()===1,'native start'),tick:us=>check(e.pp_d2_toy_tick(us)===1,'native tick'),take:()=>output(4,(p,n)=>e.pp_d2_toy_take(p,n)),offer:bytes=>check(buf(bytes,(p,n)=>e.pp_d2_toy_offer(p,n))===1,'native offer'),free:()=>new Uint8Array(e.memory.buffer).fill(0)});
 };
}
export function createV8({guest,room,lane,send,close=()=>{}}){
 check(guest?.stamp==='SYNTHETIC TEST ONLY'&&guest.lane===lane&&[0,1].includes(lane)&&typeof send==='function','diagnostic peer');
 let phase='new',hello=false,peerHello=false,localReady=false,peerReady=false,localStart=false,peerStart=false,localPacket=null,peerPacket=null,barrier=null,reason='',closed=false;
 const base={v:8,model:'on',profile:PROFILE,room,lane},emit=(kind,extra={})=>send(JSON.stringify({...base,kind,...extra}));
 const stop=(why,notify=false)=>{if(!closed){if(notify)emit('cancel');closed=true;phase='closed';reason=why;close(why);}return false;};
 const activate=()=>{if(localReady&&peerReady&&localStart&&peerStart&&phase==='ready'){guest.start();phase='tx';}};
 const arm=()=>{if(phase==='tx'&&localPacket&&peerPacket){check(guest.cycles()===barrier,'ready guest advanced');guest.offer(peerPacket);check(guest.cycles()===barrier,'offer advanced native');phase='rx';}};
 const ready=()=>{if(closed||!hello||!peerHello||localReady)return false;localReady=true;emit('ready');if(peerReady)phase='ready';return true;};
 const startNative=()=>{if(closed||phase!=='ready'||localStart)return false;localStart=true;emit('start');activate();return true;};
 const pulse=()=>{if(closed)return false;
  if(phase==='tx'){if(localPacket)return false;if(guest.cycles()<guest.deadline())guest.tick(20);
   if(guest.cycles()>=guest.deadline()){const x=guest.take();check(x&&eq(x,PACKETS[lane]),'native TX mismatch');localPacket=x;barrier=guest.cycles();check(String(barrier)===TIMING[lane].barrier&&String(guest.deadline())===TIMING[lane].deadline,'local generated native timing mismatch');emit('packet',{bytes:[...x],barrier:String(barrier),deadline:String(guest.deadline())});arm();}return true;}
  if(phase==='rx'){const info=guest.inspect();if(info.quiet&&info.pc===info.terminal){phase='complete';return false;}guest.tick(info.consumed===0?1:20);return true;}return false;
 };
 const receive=raw=>{if(closed)return false;try{
  const f=JSON.parse(raw);check(f&&f.v===8&&f.model==='on'&&f.profile===PROFILE&&f.room===room&&f.lane===1-lane,'wrong signed model/profile/role/room');
  const keys=Object.keys(f).sort().join(',');check(keys===(f.kind==='packet'?'barrier,bytes,deadline,kind,lane,model,profile,room,v':'kind,lane,model,profile,room,v'),'malformed fields');
  if(f.kind==='hello'){check(!peerHello,'duplicate hello');peerHello=true;return true;}
  if(f.kind==='ready'){check(hello&&peerHello&&!peerReady,'bad ready sequence');peerReady=true;if(localReady)phase='ready';return true;}
  if(f.kind==='start'){check(localReady&&peerReady&&!peerStart&&phase==='ready','bad start sequence');peerStart=true;activate();return true;}
  if(f.kind==='packet'){check(phase==='tx'&&!peerPacket&&Array.isArray(f.bytes)&&eq(f.bytes,PACKETS[1-lane])&&f.barrier===TIMING[1-lane].barrier&&f.deadline===TIMING[1-lane].deadline,'invalid native signed packet');peerPacket=Uint8Array.from(f.bytes);arm();return true;}
  if(f.kind==='cancel')return stop('peer canceled');
  throw Error('unknown diagnostic frame');
 }catch(e){return stop(e.message,true);}};
 return Object.freeze({hello(){if(closed||hello)return false;hello=true;emit('hello');return true;},ready,startNative,pulse,receive,cancel:()=>stop('local canceled',true),get phase(){return phase;},get closed(){return closed;},get reason(){return reason;},get barrier(){return barrier===null?null:String(barrier);}});
}
