// Generated Paradise native readiness diagnostic, never a stock menu detector.
// Archived gpio_port.rs: active-low P0.9 A / P0.11 B, port DATA 0x40018000.
// This fixed generated native program writes readiness only after actual A,
// then waits for actual B before issuing any UART THR write.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
const BASE=0x80,RAM=0x18004000,MARK=RAM+0x100,STEP=50,SIZE=12;
const lanes=[Array.from({length:SIZE},(_,i)=>(49+i*37)&255),Array.from({length:SIZE},(_,i)=>(166-i*29)&255)];
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function program(lane){
 const rom=new Uint8Array(16*1024*1024),v=new DataView(rom.buffer),ops=[],lits=[];
 v.setUint32(0,0x20005000,true);v.setUint32(4,BASE|1,true);
 const emit=(...a)=>ops.push(...a),lit=(r,n)=>{lits.push([ops.length,r,n]);emit(0);};
 const wait=mask=>{emit(0x2201,((mask<<6)|0x12));const pc=BASE+ops.length*2;emit(0x6801,0x4211,0xd1fc);return pc;};
 lit(0,0x40018000);lit(4,MARK);
 const waitA=wait(9);emit(0x23a5,0x7023);
 const waitB=wait(11);emit(0x23c3,0x7023);
 lit(0,0x4000b000);lit(5,RAM);
 for(const b of lanes[lane])emit(0x2100|b,0x6001);
 for(let i=0;i<SIZE;i++)emit(0x6942,0x2301,0x421a,0xd0fb,0x6804,0x702c|(i<<6));
 emit(0x3500|SIZE);const terminal=BASE+2*ops.length;emit(0xe7fe);if(ops.length%2)emit(0x46c0);
 const literalStart=BASE+2*ops.length;
 lits.forEach(([at,r,n],i)=>{const pos=literalStart+4*i;v.setUint32(pos,n,true);const offset=(pos-((BASE+2*at+4)&~3))/4;if(!Number.isInteger(offset)||offset<0||offset>255)throw Error('Generated literal range');ops[at]=0x4800|(r<<8)|offset;});
 ops.forEach((x,i)=>v.setUint16(BASE+2*i,x,true));return {rom,waitA,waitB,terminal};
}
function machine(bytes){const d=new TextDecoder(),p=JSON.parse(d.decode(bytes));return JSON.parse(d.decode(Uint8Array.from(p.payload))).machine;}
export async function openGeneratedParadiseGpioReadyGuest(input={}){
 if(!input||Reflect.ownKeys(input).length!==3)throw Error('Use exact generated runtime and lane.');
 const d=Object.getOwnPropertyDescriptors(input);for(const k of ['js','wasm','lane'])if(!Object.hasOwn(d[k]??{},'value'))throw Error('Only plain generated runtime and lane.');
 const {js,wasm,lane}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value]));if(lane!==0&&lane!==1)throw Error('Unknown generated lane.');
 const {BrowserCore}=await openCompiledLinkRoomRuntime({js,wasm});return wrap(BrowserCore,lane,new WeakMap());
}
function wrap(BrowserCore,lane,tokens,restore=null){
 const {rom,waitA,waitB,terminal}=program(lane),g=new BrowserCore();
 try{g.load(0,rom,0,false);if(restore){const owned=restore.bytes.slice();try{g.restore(owned);}finally{owned.fill(0);}const actual=g.save();try{if(!equal(actual,restore.bytes))throw Error('Generated exact restore differed.');}finally{actual.fill(0);}}}catch(e){g.free();throw e;}finally{rom.fill(0);}
 let live=true,stage=restore?.kind??'boot',started=false,first=false,attached=false;
 const own=()=>{if(!live)throw Error('Generated guest closed');};
 const queue=()=>{own();return [...g.wire_pending()];};
 const inspect=()=>{own();const raw=g.save();try{const m=machine(raw),ram=m.sram;return {pc:g.program_counter(),cycles:String(g.execution_cycles()),mark:ram[MARK-0x18000000],received:ram.slice(RAM-0x18000000,RAM-0x18000000+SIZE),consumed:g.wire_status()[4],waitA,waitB,terminal,pending:queue()};}finally{raw.fill(0);}};
 const waiting=(s,at)=>s.pc>=at&&s.pc<at+6;
 const ready=()=>{const s=inspect();return stage==='ready'&&!started&&s.mark===0xa5&&s.pc===waitB+2&&s.cycles==='9602'&&waiting(s,waitB)&&s.received.every(x=>x===0)&&s.pending.every(x=>x===0)&&s.consumed===0;};
 const canonical=()=>{const s=inspect();if(attached||s.pending.some(Boolean))throw Error('Generated guest checkpoint requires detached quiet queues');if(ready())return {kind:'ready',bytes:g.save()};if(stage==='terminal'&&s.mark===0xc3&&s.pc===terminal&&s.cycles==='43205'&&equal(s.received,lanes[1-lane])&&s.consumed===0)return {kind:'terminal',bytes:g.save()};throw Error('Not an exact generated readiness or terminal state');};
 const api=Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',model:'paradise',profile:'paradise-gpio-ready-v1',lane,
  inspect,ready,
  get readyPc(){return waitB;},
  bootWait(){own();if(stage!=='boot')throw Error('Boot wait is single use');g.tick(STEP);const s=inspect();if(s.mark!==0||!waiting(s,waitA)||s.pending.some(Boolean))throw Error('Native A wait not reached');stage='waiting';return s;},
  pressReady(){own();if(stage!=='waiting')throw Error('Native A input requires initial wait');g.input(1,0);g.tick(STEP);g.input(0,0);stage='ready';if(!ready())throw Error('Actual native A readiness not reached');return inspect();},
  attach(){own();if(attached||!ready())return false;if(g.wire_clear()!==true)return false;attached=true;return true;},
  start(){own();if(!attached||!ready())throw Error('Native B start before exact readiness');g.input(2,0);started=true;first=true;stage='active';},
  tick(us){own();if(!attached||!started||stage!=='active'||us!==STEP)throw Error('Native guest not explicitly admitted or wrong quantum');g.tick(STEP);if(first){g.input(0,0);first=false;}},
  take(){own();if(!attached||!started)throw Error('Native take before explicit start');return g.wire_take();},
  offer(bytes){own();if(!attached||!started||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>SIZE)return false;return g.wire_rx(bytes.slice());},
  detach(){own();if(!attached)return false;const s=inspect();attached=false;g.input(0,0);const ok=g.wire_clear();stage=s.pc===terminal&&s.cycles==='43205'&&s.mark===0xc3&&equal(s.received,lanes[1-lane])&&s.pending.every(x=>x===0)&&s.consumed===SIZE?'terminal':'discard';return ok;},
  checkpoint(){const row=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY'});tokens.set(token,row);return token;},
  rebuild(token){if(live&&attached)throw Error('Detach generated guest before rebuild');const row=tokens.get(token);if(!row)throw Error('Unknown generated lane checkpoint');return wrap(BrowserCore,lane,tokens,row);},
  matchesCheckpoint(token){const row=tokens.get(token);if(!row)return false;const now=canonical();try{return row.kind===now.kind&&equal(row.bytes,now.bytes);}finally{now.bytes.fill(0);}},
  releaseCheckpoint(token){const row=tokens.get(token);if(row){row.bytes.fill(0);tokens.delete(token);}},
  lcd(){own();return new Uint8Array(g.frame());},
  free(){if(live){live=false;g.free();}}
 });return api;
}
