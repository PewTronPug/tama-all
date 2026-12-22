// Actual generated Cortex-M receiver: native UART command, SHA-256 mask,
// reflected CRC16, sequence and session checks, explicit local B to flash.
// Never any real stock key/ROM, game menu, item installation or lock lift.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {inspectParadiseNativeWire,checkParadiseNativeSession} from './paradise-link-quiet.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
import {DEMO_SESSION,generatedTcpChunk,generatedTcpCommand,syntheticLabData,crc16Arc} from './paradise-tcp-reference.mjs';
const PIN='e431126e61c51597b5c3760e2aff405aca40dcf7a2ea32a8d127c460f460859d',RAM=0x4000,FLASH=0x100ff0;
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function machine(bytes){const d=new TextDecoder(),p=JSON.parse(d.decode(bytes));return JSON.parse(d.decode(Uint8Array.from(p.payload))).machine;}
async function runGeneratedParadiseTcp(input={},coldMode=null,coldSaved=null){
 if(!input||Reflect.ownKeys(input).some(k=>!['js','wasm','program','fault'].includes(k))||!['js','wasm','program'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated Paradise TCP diagnostic only.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||nativeByteLength(d.program.value)!==1684)throw Error('Fixed generated Paradise TCP program only.');
 const fault=d.fault?.value??'none';if(!['none','crc-retry','sequence-retry','session-retry','cancel-partial','cancel-reviewed'].includes(fault))throw Error('Unknown generated TCP fault.');
 const program=new Uint8Array(d.program.value),{BrowserCore}=await openCompiledLinkRoomRuntime({js:d.js.value,wasm:d.wasm.value}),rom=new Uint8Array(16*1024*1024);
 const guests=new Set(),snapshots=[],need=(x,msg)=>{if(!x)throw Error('Generated TCP native: '+msg);};
 try{
  need(await sha(program)===PIN,'generated native program pin mismatch');rom.set(program);
  function open(){const g=new BrowserCore();guests.add(g);g.load(0,rom,0,false);return g;}
  function close(g){if(guests.delete(g))g.free();}
  function snap(g){const bytes=g.save(),lcd=new Uint8Array(g.frame()),cycles=String(g.execution_cycles()),pc=g.program_counter();snapshots.push(bytes,lcd);return {bytes,lcd,cycles,pc};}
  function fresh(s){const x=open();x.restore(s.bytes);const again=snap(x);need(eq(s.bytes,again.bytes)&&eq(s.lcd,again.lcd)&&s.cycles===again.cycles&&s.pc===again.pc,'fresh native checkpoint/LCD differs');return x;}
  const g=open(),base=snap(g),pre=inspectParadiseNativeWire(g),sent=[],replies=[];
  let offered=0;
  function tick(){g.tick(50);checkParadiseNativeSession(g,pre);const out=g.wire_take();if(out.length)sent.push(...out);}
  function send(bytes){
   for(let off=0;off<bytes.length;off+=8){const b=bytes.slice(off,off+8);need(g.wire_rx(b),'native host UART offer refused');offered+=b.length;
    // CPU may still be executing SHA or writing a reply at previous boundary.
    for(let i=0;i<20&&g.wire_pending()[0]+g.wire_pending()[1];i++)tick();
   }
  }
  function reply(word){
   const wanted=new TextEncoder().encode(word+'\r\n'),start=sent.length;
   // Replies may already be partly or fully drained by send().
   const consumed=replies.reduce((s,x)=>s+x.length+2,0);
   for(let i=0;i<2000&&sent.length-consumed<wanted.length;i++)tick();
   if(!eq(sent.slice(consumed),wanted)){const m=machine(g.save());throw Error('Native response '+word+' got '+JSON.stringify(sent.slice(consumed))+' PC '+g.program_counter()+' at '+g.execution_cycles()+' regs '+JSON.stringify(m.regs.r)+' SRAM '+JSON.stringify(m.sram.slice(RAM,RAM+10))+' raw '+JSON.stringify(m.sram.slice(RAM+0x100,RAM+0x120))+' queue '+JSON.stringify([...g.wire_pending()]));}
   replies.push(word);
  }
  function state(g){const s=snap(g),m=machine(s.bytes);return {s,m,marker:m.sram[RAM],enq:m.sram[RAM+1],nak:m.sram[RAM+2],acks:m.sram[RAM+3],crc:m.sram[RAM+8]|m.sram[RAM+9]<<8,data:m.sram.slice(RAM+0x220,RAM+0x220+36),readback:m.sram.slice(RAM+0x280,RAM+0x280+36)};}
  send(generatedTcpCommand(2));reply('ACK');
  send(await generatedTcpChunk({nonce:0x90123456,type:0x13,payload:Uint8Array.of(0x67,0x89)}));reply('ACK');
  const sessionState=state(g);need(sessionState.marker===0x51&&sessionState.acks===1&&Object.keys(sessionState.m.pages_flash).length===0,'native session setup missing');
  const data=syntheticLabData(),correct=await generatedTcpChunk({nonce:0x10293847,type:0x03,payload:data});
  send(generatedTcpCommand(36));reply('ACK');
  if(fault==='cancel-partial'){
   send(correct.slice(0,20));for(let i=0;i<3;i++)tick();const q=state(g);need(q.acks===1&&Object.keys(q.m.pages_flash).length===0,'partial packet programmed');g.wire_clear();close(g);close(fresh(base));
   return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,offered,partial:true,rollbackExact:true,flashUnchanged:true,stockVerified:false,unlocks:false};
  }
  if(fault==='crc-retry'){send(await generatedTcpChunk({nonce:0x10293847,type:0x03,payload:data,crcFlip:true}));reply('NAK');}
  if(fault==='sequence-retry'){send(await generatedTcpChunk({nonce:0x10293847,type:0x03,index:1,payload:data}));reply('ENQ 0');}
  if(fault==='session-retry'){send(await generatedTcpChunk({nonce:0x10293847,type:0x03,session:DEMO_SESSION+1,payload:data}));reply('NAK');}
  if(fault.endsWith('-retry')){const q=state(g);need(q.acks===1&&Object.keys(q.m.pages_flash).length===0,'native retransmission negative wrote flash');}
  send(correct);reply('ACK');tick();
  const ready=state(g);need(ready.marker===0xa1&&ready.acks===2&&ready.crc===crc16Arc(data)&&eq(ready.data,data)&&Object.keys(ready.m.pages_flash).length===0,'native SHA/CRC decoded payload before approval differs '+JSON.stringify({mark:ready.marker,crc:ready.crc,data:ready.data,acks:ready.acks}));
  const w=checkParadiseNativeSession(g,pre);need(w.consumed===offered&&w.rxFifo+w.rxHost+w.txFifo+w.txHost===0,'native UART bytes not all consumed/quiet');
  if(fault==='cancel-reviewed'){close(g);close(fresh(base));return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,offered,actualNativeValidated:true,flashUnchanged:true,rollbackExact:true,stockVerified:false,unlocks:false};}
  // Confirm actual native wait B in stable CPU state before approving.
  g.tick(50);const parked=state(g);need(parked.marker===0xa1&&Object.keys(parked.m.pages_flash).length===0,'native write without B');
  g.input(2,0);g.tick(50);g.input(0,0);for(let i=0;i<5;i++)tick();
  const end=state(g),pages=end.m.pages_flash,first=pages[FLASH>>12],second=pages[(FLASH+35)>>12];
  need(end.marker===0xa2&&Object.keys(pages).length===2&&eq([...first.slice(0xff0),...second.slice(0,20)],data)&&eq(end.readback,data)&&first.slice(0,0xff0).every(x=>x===0)&&second.slice(20).every(x=>x===0),'native decrypted scratch NOR or readback differs');
  close(g);const displaced=fresh(end.s),rolled=fresh(base);need(eq(state(displaced).s.bytes,end.s.bytes),'displaced state lost after rollback');close(displaced);close(rolled);
  if(coldMode==='export')return {baseline:base.bytes.slice(),displaced:end.s.bytes.slice()};
  if(coldMode==='verify'){
   need(eq(coldSaved.baseline,base.bytes)&&eq(coldSaved.displaced,end.s.bytes),'exact fixed generated Lab TCP cold oracle mismatch');
   const d=fresh({...end.s,bytes:coldSaved.displaced}),b=fresh({...base,bytes:coldSaved.baseline});
   need(eq(state(d).readback,data)&&Object.keys(state(b).m.pages_flash).length===0,'Lab TCP cold native flash mismatch');close(d);close(b);
   return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',profile:'generated-lab-tcp',coldBaseline:true,coldDisplaced:true,stockVerified:false,unlocks:false};
  }
  return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,actualNativeValidated:true,actualNativeSha256:true,actualNativeCrc16:ready.crc,actualNativeUartBytes:offered,nativeAck:replies,nativeEnq:ready.enq,nativeNak:ready.nak,nativeProgrammedBytes:36,nativeReadbackSha256:await sha(Uint8Array.from(end.readback)),terminalCycles:end.s.cycles,terminalPC:end.s.pc,zeroFlashBeforeB:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{for(const g of guests)g.free();for(const s of snapshots)s.fill(0);program.fill(0);rom.fill(0);}
}

// The same native crypto/CRC receiver and actual native UART transmitter
// implement the documented generated toy Gift negotiation. Items 123/456
// are inert diagnostic values; no actual inventory/state writer is invoked.
async function runGeneratedParadiseGiftTcp(input={},coldMode=null,coldSaved=null){
 if(!input||Reflect.ownKeys(input).some(k=>!['js','wasm','program','fault'].includes(k))||!['js','wasm','program'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated Paradise gift TCP diagnostic only.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||nativeByteLength(d.program.value)!==2512)throw Error('Fixed generated Paradise gift program only.');
 const fault=d.fault?.value??'none';if(!['none','session-retry','wrong-echo','cancel-before-b'].includes(fault))throw Error('Unknown generated Gift fault.');
 const program=new Uint8Array(d.program.value),{BrowserCore}=await openCompiledLinkRoomRuntime({js:d.js.value,wasm:d.wasm.value}),rom=new Uint8Array(16*1024*1024),expectedPin='ac019809b7527ca7085e3e603b67d3b555ba42ef8e12d889630323d55470de1c';
 const guests=new Set(),snapshots=[],need=(x,msg)=>{if(!x)throw Error('Generated gift TCP native: '+msg);};
 const enc=new TextEncoder(),ascii=s=>enc.encode(s+'\r\n');
 try{
  need(await sha(program)===expectedPin,'native gift program pin mismatch');rom.set(program);
  function open(){const g=new BrowserCore();guests.add(g);g.load(0,rom,0,false);return g;}
  function close(g){if(guests.delete(g))g.free();}
  function snap(g){const bytes=g.save(),lcd=new Uint8Array(g.frame()),cycles=String(g.execution_cycles()),pc=g.program_counter();snapshots.push(bytes,lcd);return {bytes,lcd,cycles,pc};}
  function fresh(s){const x=open();x.restore(s.bytes);const again=snap(x);need(eq(s.bytes,again.bytes)&&eq(s.lcd,again.lcd)&&s.cycles===again.cycles&&s.pc===again.pc,'fresh native checkpoint/LCD differs');return x;}
  const g=open(),base=snap(g),pre=inspectParadiseNativeWire(g),sent=[],ops=[];
  let offered=0,cursor=0;
  function tick(){g.tick(50);checkParadiseNativeSession(g,pre);const out=g.wire_take();sent.push(...out);}
  function offer(bytes){for(let off=0;off<bytes.length;off+=8){const b=bytes.slice(off,off+8);need(g.wire_rx(b),'native host UART offer refused');offered+=b.length;for(let i=0;i<20&&g.wire_pending()[0]+g.wire_pending()[1];i++)tick();}}
  function receive(wanted,desc){for(let i=0;i<2000&&sent.length-cursor<wanted.length;i++)tick();need(eq(sent.slice(cursor,cursor+wanted.length),wanted),'actual native '+desc+' differs at PC '+g.program_counter()+' bytes '+JSON.stringify(sent.slice(cursor)));cursor+=wanted.length;ops.push(desc);}
  const readLine=word=>receive(ascii(word),word);
  function inspect(g){const s=snap(g),m=machine(s.bytes);return {s,m,marker:m.sram[RAM],acks:m.sram[RAM+3],nak:m.sram[RAM+2],peerCaps:m.sram.slice(RAM+0x2c0,RAM+0x2c4),peerItem:m.sram.slice(RAM+0x2c4,RAM+0x2c6)};}
  const hostCaps=Uint8Array.of(2,0,0,0),hostItem=Uint8Array.of(123,0),nativeItem=Uint8Array.of(0xc8,1);
  offer(generatedTcpCommand(2));readLine('ACK');offer(await generatedTcpChunk({nonce:0xab123456,type:0x12,payload:Uint8Array.of(0x12,0x34)}));readLine('ACK');
  offer(generatedTcpCommand(4));readLine('ACK');
  if(fault==='session-retry'){offer(await generatedTcpChunk({nonce:0xab123457,type:2,session:DEMO_SESSION+1,payload:hostCaps}));readLine('NAK');}
  offer(await generatedTcpChunk({nonce:0xab123457,type:2,payload:hostCaps}));readLine('ACK');
  receive(generatedTcpCommand(4),'actual native PKT capability');offer(ascii('ACK'));
  receive(await generatedTcpChunk({nonce:0x10293848,type:2,payload:hostCaps}),'actual native encrypted capabilities');offer(ascii('ACK'));
  offer(generatedTcpCommand(2));readLine('ACK');offer(await generatedTcpChunk({nonce:0xab123458,type:2,payload:hostItem}));readLine('ACK');
  if(fault==='wrong-echo'){
   offer(ascii('ECHO BAD'));for(let i=0;i<5;i++)tick();const q=inspect(g);need(q.marker===0xf1&&sent.length===cursor&&Object.keys(q.m.pages_flash).length===0,'wrong echo incorrectly admitted');close(g);close(fresh(base));
   return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,refused:true,flashUnchanged:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  offer(ascii('ECHO REQ'));readLine('ECHO REP');tick();
  const ready=inspect(g);need(ready.marker===0x62&&ready.acks===3&&eq(ready.peerCaps,hostCaps)&&eq(ready.peerItem,hostItem)&&Object.keys(ready.m.pages_flash).length===0,'actual generated native gift received semantic bytes differ');
  if(fault==='cancel-before-b'){close(g);close(fresh(base));return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,actualNativeReview:true,flashUnchanged:true,rollbackExact:true,stockVerified:false,unlocks:false};}
  g.tick(50);const parked=inspect(g);need(parked.marker===0x62&&sent.length===cursor,'native selected item sent before B');
  g.input(2,0);g.tick(50);g.input(0,0);tick();
  receive(generatedTcpCommand(2),'actual native PKT item');offer(ascii('ACK'));receive(await generatedTcpChunk({nonce:0x10293849,type:2,payload:nativeItem}),'actual native encrypted item');offer(ascii('ACK'));tick();
  const end=inspect(g),w=checkParadiseNativeSession(g,pre);
  need(end.marker===0xa3&&end.acks===3&&sent.length===cursor&&w.consumed===offered&&w.rxFifo+w.rxHost+w.txFifo+w.txHost===0&&Object.keys(end.m.pages_flash).length===0,'genuine generated native Gift endpoint not quiet');
  close(g);const displaced=fresh(end.s),rolled=fresh(base);need(eq(inspect(displaced).s.bytes,end.s.bytes),'native displaced lost');close(displaced);close(rolled);
  if(coldMode==='export')return {baseline:base.bytes.slice(),displaced:end.s.bytes.slice()};
  if(coldMode==='verify'){
   need(eq(coldSaved.baseline,base.bytes)&&eq(coldSaved.displaced,end.s.bytes),'exact fixed generated Gift TCP cold oracle mismatch');
   const d=fresh({...end.s,bytes:coldSaved.displaced}),b=fresh({...base,bytes:coldSaved.baseline});
   need(inspect(d).marker===0xa3&&eq(inspect(d).peerItem,hostItem)&&inspect(b).marker===0,'Gift TCP cold native state mismatch');close(d);close(b);
   return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',profile:'generated-gift-tcp',coldBaseline:true,coldDisplaced:true,stockVerified:false,unlocks:false};
  }
  return{stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,actualNativeSha256BothDirections:true,actualNativeCrc16BothDirections:true,actualGuestRxBytes:offered,actualGuestTxBytes:cursor,nativeOps:ops,peerCapabilities:2,localCapabilities:2,peerItemDiagnostic:123,localItemDiagnostic:456,nativeNak:end.nak,terminalCycles:end.s.cycles,terminalPC:end.s.pc,flashUnchanged:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{for(const g of guests)g.free();for(const s of snapshots)s.fill(0);program.fill(0);rom.fill(0);}
}

export async function proveGeneratedParadiseTcp(input={}){return runGeneratedParadiseTcp(input);}
export async function proveGeneratedParadiseGiftTcp(input={}){return runGeneratedParadiseGiftTcp(input);}
async function tcpCold(input,verify){
 const names=verify?['js','wasm','program','profile','saved']:['js','wasm','program','profile'];
 if(!input||Reflect.ownKeys(input).length!==names.length||!names.every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated TCP cold input only.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||!['generated-lab-tcp','generated-gift-tcp'].includes(d.profile.value))throw Error('Fixed generated TCP cold input only.');
 let saved,owned={};
 try{
  if(verify){
   const s=d.saved.value;if(!s||Reflect.ownKeys(s).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(s,k)))throw Error('Fixed generated TCP cold checkpoint only.');
   const f=Object.getOwnPropertyDescriptors(s);if(Object.values(f).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)<1||nativeByteLength(x.value)>32*1024*1024))throw Error('Fixed generated TCP cold checkpoint size.');
   saved={baseline:new Uint8Array(f.baseline.value),displaced:new Uint8Array(f.displaced.value)};
  }
  for(const [key,max] of [['js',65536],['wasm',2*1024*1024],['program',32768]]){if(nativeByteLength(d[key].value)<1||nativeByteLength(d[key].value)>max)throw Error('Exact generated TCP cold software only.');owned[key]=new Uint8Array(d[key].value);}
  const run=d.profile.value==='generated-lab-tcp'?runGeneratedParadiseTcp:runGeneratedParadiseGiftTcp;
  return await run(owned,verify?'verify':'export',saved);
 }finally{saved?.baseline.fill(0);saved?.displaced.fill(0);Object.values(owned).forEach(x=>x.fill(0));}
}
export async function generatedParadiseTcpColdFixture(input){return tcpCold(input,false);}
export async function verifyGeneratedParadiseTcpCold(input){return tcpCold(input,true);}
