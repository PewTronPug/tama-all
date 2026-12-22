// Fixed v14 generated-only two native Cortex-M roles; full signed native COBS
// frame per turn, 50us local CPU quanta, no stock transition or retail proof.
import {openCompiledLinkRoomRuntime} from '/qa/paradise-link-room-full-runtime.mjs';
import {inspectParadiseNativeWire,checkParadiseNativeSession} from '/qa/paradise-link-quiet.mjs';
import {decodeGeneratedCobsFrame,generatedCobsFrame} from '/qa/paradise-cobs-native.mjs';
const pins=['df781c211fa2b57f5230d371d28e0d8824188b775d55af88bd3a9b9a7e69bc6e','3f67bac002d82a429dd6ef4d48dd2d962913d88ceadfb1ddf8ebe1f76cf6643a'];
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]),sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const text=x=>new TextEncoder().encode(x),payload=Uint8Array.from({length:247},(_,i)=>(i*37+23)&255),reply=Uint8Array.of(0x47,0,0x49,0x46,0x54,0,0xff),expected=[text('ECHORQ'),text('ECHORP'),payload,reply],sizes=[16,16,257,17],txCycles=['62402','91202','667302','336031'],rxCycles=['67202','96002','273606','705715'];
const need=(x,m)=>{if(!x)throw Error(m);};
function machine(bytes){const d=new TextDecoder(),p=JSON.parse(d.decode(bytes));return JSON.parse(d.decode(Uint8Array.from(p.payload))).machine;}
export async function nativeLane({js,wasm,program,lane}){
 need([0,1].includes(lane)&&program instanceof Uint8Array&&program.length===[874,902][lane],'Wrong native COBS program size');const owned=program.slice();need(await sha(owned)===pins[lane],'Wrong native COBS role/program');
 const {BrowserCore}=await openCompiledLinkRoomRuntime({js,wasm}),rom=new Uint8Array(16*1024*1024);rom.set(owned);owned.fill(0);
 const open=()=>{const g=new BrowserCore();g.load(0,rom,0,false);return g;};let g=open(),pre=inspectParadiseNativeWire(g),out=[],offered=0,finished=false;
 const snap=()=>({raw:g.save(),lcd:new Uint8Array(g.frame()),cycles:String(g.execution_cycles()),pc:g.program_counter()});
 const base=snap(),state=()=>{const m=machine(g.save());return {flags:m.sram.slice(0x5000,0x5006),data:m.sram.slice(0x5700,0x5700+247),zeroFlash:Object.keys(m.pages_flash).length===0,cycles:String(g.execution_cycles()),pc:g.program_counter(),out:out.length,offered};};
 const tick=()=>{g.tick(50);checkParadiseNativeSession(g,pre);out.push(...g.wire_take());};
 const advance=(target,bytes)=>{for(let i=0;i<3000;i++){if(out.length>=target&&g.wire_pending().every(x=>x===0)){for(let j=0;j<5;j++)tick();need(out.length===target,'Unexpected native UART overflow');let s=state();if(bytes!==undefined&&s.flags[0]!==bytes)throw Error('Wrong native marker '+s.flags[0]);return s;}tick();}throw Error('Native COBS budget exhausted');};
 const offer=bytes=>{for(let i=0;i<bytes.length;i+=8){const b=bytes.slice(i,i+8);need(g.wire_rx(b),'Actual UART offer refused');offered+=b.length;for(let k=0;k<20&&g.wire_pending()[0]+g.wire_pending()[1];k++)tick();}};
 const press=()=>{g.input(2,0);tick();g.input(0,0);};
 const same=(a,b)=>a?.raw instanceof Uint8Array&&a?.lcd instanceof Uint8Array&&b?.raw instanceof Uint8Array&&b?.lcd instanceof Uint8Array&&eq(a.raw,b.raw)&&eq(a.lcd,b.lcd)&&a.cycles===b.cycles&&a.pc===b.pc;
 const restore=(s)=>{const fresh=open();try{fresh.restore(s.raw);const actual={raw:fresh.save(),lcd:new Uint8Array(fresh.frame()),cycles:String(fresh.execution_cycles()),pc:fresh.program_counter()};need(same(actual,s),'Exact native COBS checkpoint/LCD failed');return true;}finally{fresh.free();}};
 return Object.freeze({lane,state,cycle:()=>String(g.execution_cycles()),ready:()=>String(g.execution_cycles())==='0'&&eq(snap().raw,base.raw),take(turn){
  need(turn%2===lane,'Wrong native TX turn');const begin=turn<2?0:16;let s;
  if(turn===0)s=advance(16);if(turn===1)s=advance(16,0x10);if(turn===2){need(state().flags[0]===0x51,'Initiator not at native B');press();s=advance(273,0x52);}if(turn===3){need(state().flags[0]===0xa1,'Receiver not at native B');press();s=advance(33,0xa2);}
  const b=Uint8Array.from(out.slice(begin));need(b.length===sizes[turn]&&eq(decodeGeneratedCobsFrame(b),expected[turn]),'Actual native COBS output mismatch');return b;
 },receive(turn,bytes,{corrupt=false}={}){
  need(turn%2!==lane&&bytes.length===sizes[turn],'Wrong native RX turn');offer(bytes);
  if(turn===0)return advance(16,0x10);if(turn===1)return advance(16,0x51);if(turn===2){const s=advance(16,corrupt?0x10:0xa1);if(corrupt)need(s.flags[5]===0&&s.flags[1]+s.flags[2]+s.flags[3]===1,'Native corrupted packet accepted');else need(eq(s.data,payload),'Native SRAM payload mismatch');return s;}
  const s=advance(273,0xa3);need(eq(s.data.slice(0,7),reply),'Native reply SRAM mismatch');return s;
 },finish(success,saved=null){need(!finished,'Native lane already closed');finished=true;try{const s=state();need(s.zeroFlash,'Native generated COBS flash changed');if(success){need(s.flags[0]===(lane===0?0xa3:0xa2)&&g.wire_pending().every(x=>x===0)&&checkParadiseNativeSession(g,pre).consumed===offered,'Native COBS not quiet');const displaced=snap();g.free();g=null;if(saved)need(same(saved.baseline,base)&&same(saved.displaced,displaced),'Exact generated role cold oracle mismatch');return {baseline:restore(saved?.baseline??base),displaced:restore(saved?.displaced??displaced),state:s,capture:{baseline:base,displaced}};}g.wire_clear();g.free();g=null;return {baseline:restore(base),displaced:false,state:s};}finally{if(g){g.free();g=null;}rom.fill(0);}}});
}
// Cold evaluation reruns actual two native endpoints in the same fixed
// full-frame schedule without any WebRTC, compares bytes before admitting the
// network-run checkpoint to fresh native restore. No retail save input.
export async function verifyGeneratedCobsSignedCold({js,wasm,programs,lane,saved}){
 need([0,1].includes(lane)&&Array.isArray(programs)&&programs.length===2&&saved&&Object.keys(saved).sort().join(',')==='baseline,displaced','Generated cold role only');
 const own=s=>{need(s?.raw instanceof Uint8Array&&s.raw.length>0&&s.raw.length<32*1024*1024&&s.lcd instanceof Uint8Array&&s.lcd.length>0&&s.lcd.length<400000&&typeof s.cycles==='string'&&Number.isInteger(s.pc),'Bounded native generated cold state');return {raw:s.raw.slice(),lcd:s.lcd.slice(),cycles:s.cycles,pc:s.pc};};
 const retained={baseline:own(saved.baseline),displaced:own(saved.displaced)},guests=[],ownedPrograms=programs.map(p=>{need(p instanceof Uint8Array,'Generated program only');return p.slice();});
 try{for(let i=0;i<2;i++)guests.push(await nativeLane({js,wasm,program:ownedPrograms[i],lane:i}));
  for(let turn=0;turn<4;turn++)guests[1-turn%2].receive(turn,guests[turn%2].take(turn));
  const result=guests[lane].finish(true,retained);guests[1-lane].finish(true);return {baseline:result.baseline,displaced:result.displaced,stockVerified:false,unlocks:false};
 }finally{for(const g of guests)try{g.finish(false);}catch{}for(const s of Object.values(retained)){s.raw.fill(0);s.lcd.fill(0);}for(const p of ownedPrograms)p.fill(0);}
}
export function createCobsPeer({lane,room,send,close=()=>{},guest,variant='normal'}){
 need([0,1].includes(lane)&&guest.lane===lane&&typeof send==='function'&&typeof close==='function'&&/^[0-9a-f-]{36}$/.test(room)&&['normal','corrupt-test'].includes(variant),'Wrong generated signed COBS lane');
 let localReady=false,peerReady=false,localStart=false,peerStart=false,step=0,pending=null,closed=false,reason='',lastCycle=null,wall=null,mono=null,timer=null;
 const meta={v:14,model:'paradise',profile:'generated-wave3-cobs-native-pair-50us',room,lane,variant};const emit=(kind,body={})=>send(JSON.stringify({...meta,kind,...body}));
 const stop=why=>{if(!closed){closed=true;reason=why;clearTimeout(timer);close(why);}return false;};
 const lease=()=>{if(wall!==null)return;wall=Date.now();mono=performance.now();timer=setTimeout(()=>stop('Generated COBS expired'),60000);};
 const guard=()=>{if(closed)return false;if(wall!==null){const w=Date.now()-wall,m=performance.now()-mono;if(w<0||m<0||w>=60000||m>=60000)return stop('Generated COBS expired');}return true;};
 const active=()=>guard()&&localReady&&peerReady&&localStart&&peerStart;const local=fn=>{try{return fn();}catch(e){stop(e.message);throw e;}};
 return Object.freeze({ready:()=>local(()=>{need(guard()&&!localReady&&guest.ready(),'Native readiness missing');lease();localReady=true;emit('ready');}),start:()=>local(()=>{need(guard()&&localReady&&peerReady&&!localStart&&guest.ready(),'Both current Ready required');localStart=true;emit('start');}),sendTurn:()=>local(()=>{need(active()&&!pending&&step%2===lane&&step<4,'Wrong signed native turn');const bytes=guest.take(step),cycle=guest.cycle();need(cycle===txCycles[step],'Actual native TX clock mismatch');lastCycle=cycle;pending={ack:true};emit('frame',{turn:step,cycle,bytes:[...bytes]});}),deliver:(corrupt=false)=>local(()=>{need(active()&&pending?.bytes&&step%2!==lane,'No signed native frame');need(corrupt===(variant==='corrupt-test'&&step===2),'Wrong generated corruption eligibility');const {bytes,cycle}=pending,result=guest.receive(step,bytes,{corrupt});need(guest.cycle()===(corrupt?'273604':rxCycles[step]),'Actual native RX clock mismatch');pending=null;emit('ack',{turn:step,cycle,receivedCycle:guest.cycle()});step++;if(step===4)clearTimeout(timer);return result;}),receive(raw){try{need(guard()&&typeof raw==='string'&&raw.length<2048,'Closed/oversize');const m=JSON.parse(raw);need(JSON.stringify(m)===raw&&m.v===14&&m.model==='paradise'&&m.profile===meta.profile&&m.room===room&&m.lane===1-lane&&m.variant===variant,'Wrong signed COBS identity');const keys=(...extra)=>Object.keys(m).sort().join(',')===['v','model','profile','room','lane','variant','kind',...extra].sort().join(',');
 if(m.kind==='ready'){need(keys()&&!peerReady,'Repeated Ready');lease();peerReady=true;return;}
 if(m.kind==='start'){need(keys()&&localReady&&peerReady&&!peerStart&&guest.ready(),'Wrong signed Start');peerStart=true;return;}
 need(active()&&step===m.turn&&step<4&&m.cycle===txCycles[step],'Wrong signed turn/clock');
 if(m.kind==='frame'){need(keys('turn','cycle','bytes')&&step%2!==lane&&!pending&&Array.isArray(m.bytes)&&m.bytes.length===sizes[step]&&m.bytes.every(x=>Number.isInteger(x)&&x>=0&&x<256),'Malformed signed COBS frame');const reference=generatedCobsFrame(expected[step]);if(variant==='corrupt-test'&&step===2)reference[31]^=1;need(eq(reference,m.bytes),'Wrong fixed generated signed COBS bytes');pending={bytes:Uint8Array.from(m.bytes),cycle:m.cycle};return;}
 if(m.kind==='ack'){need(keys('turn','cycle','receivedCycle')&&pending?.ack&&step%2===lane&&m.cycle===lastCycle&&guest.cycle()===lastCycle&&(variant==='corrupt-test'&&step===2?m.receivedCycle==='273604':m.receivedCycle===rxCycles[step]),'Wrong signed ACK/clock');pending=null;step++;if(step===4)clearTimeout(timer);return;}
 throw Error('Unknown signed COBS message');
 }catch(e){stop(e.message);throw e;}},cancel:()=>stop('Explicit native cancel'),get readyBoth(){return localReady&&peerReady&&!closed;},get active(){return active();},get step(){return step;},get pending(){return !!pending;},get closed(){return closed;},get reason(){return reason;}});
}
