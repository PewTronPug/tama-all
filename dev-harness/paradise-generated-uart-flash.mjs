// Actual generated native sender → UART → recipient → original flashctl DMA.
// No proprietary gift/playdate packet, stock firmware, real save, key or
// retail Neon-specific behavior. Scratch addresses exist only in our ROM.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {inspectParadiseNativeWire,checkParadiseNativeSession,proveParadiseNativeQuiet} from './paradise-link-quiet.mjs';
const BASE=0x80,RAM=0x18004000,READBACK=RAM+0x100,FLASH=0x100ff0,SIZE=36,BURST=12,STEP=50;
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const record=()=>{const a=Uint8Array.from({length:SIZE},(_,i)=>(i*37+23)&255),sum=a.subarray(0,SIZE-2).reduce((n,x)=>n+x,0);a[SIZE-2]=sum>>>8;a[SIZE-1]=sum&255;return a;};
function program(side){
 const rom=new Uint8Array(16*1024*1024),v=new DataView(rom.buffer),code=[],lits=[],patches=[];
 v.setUint32(0,0x20005000,true);v.setUint32(4,BASE|1,true);
 const emit=(...ops)=>code.push(...ops);
 const lit=(r,x)=>{lits.push([code.length,r,x]);emit(0);};
 const branch=(op)=>{const slot=code.length;emit(0);return {slot,op};};
 const setBranch=(b,target)=>patches.push({...b,target});
 const receive=()=>emit(0x6942,0x2301,0x421a,0xd0fb,0x6804); // actual UART LSR/RBR
 const send=x=>emit(0x2100|x,0x6001);
 lit(0,0x4000b000);lit(5,RAM);
 if(side===0){
  const data=record();
  for(let j=0;j<SIZE;j+=BURST){
   for(let i=0;i<BURST;i++)send(data[j+i]);
   receive();emit(0x702c|((j/BURST)<<6)); // native ACK bytes to disjoint sender SRAM
  }
 }else{
  emit(0x2700); // actual additive CPU checksum
  for(let j=0;j<SIZE;j+=BURST){
   for(let i=0;i<BURST;i++){
    receive();emit(0x702c|(i<<6));
    const k=j+i;
    if(k<SIZE-2)emit(0x193f); // adds r7,r7,r4
    else if(k===SIZE-2)emit(0x4626,0x0236); // mov r6,r4; lsl r6,#8
    else emit(0x1936); // adds r6,r6,r4
   }
   emit(0x3500|BURST);
   if(j+BURST<SIZE)send(0x06);
  }
  emit(0x42b7);const bad=branch(0xd100); // cmp r7,r6 / bne
  // Actual native flash controller DMA MMIO at 0x40022000+0x100:
  // DMA_MEM, LEN, FLASH, CTRL write=1/read=3. No physical timing claim.
  lit(0,0x40022100);lit(1,RAM);emit(0x6001);emit(0x2100|SIZE,0x6041);
  lit(1,FLASH);emit(0x60c1,0x2101,0x6081);
  lit(1,READBACK);emit(0x6001,0x2103,0x6081);
  lit(0,0x4000b000);send(0xa1);const done=branch(0xe000);
  setBranch(bad,code.length);send(0xe1);
  setBranch(done,code.length);
 }
 const terminal=BASE+2*code.length;emit(0xe7fe);
 if(code.length%2)emit(0x46c0);
 const literalStart=BASE+2*code.length,unique=new Map();
 for(const [at,r,x] of lits){
  let pos=unique.get(x);if(pos===undefined){pos=literalStart+unique.size*4;unique.set(x,pos);v.setUint32(pos,x,true);}
  const index=(pos-((BASE+2*at+4)&~3))/4;
  if(!Number.isInteger(index)||index<0||index>255)throw Error('Native generated flash literal range.');
  code[at]=0x4800|(r<<8)|index;
 }
 for(const {slot,op,target} of patches){const rel=target-(slot+2);if(rel<-128||rel>127)throw Error('Generated flash branch range.');code[slot]=op|(op===0xe000?rel&0x7ff:rel&255);}
 code.forEach((x,i)=>v.setUint16(BASE+i*2,x,true));return {rom,terminal};
}
function decode(bytes){const dec=new TextDecoder(),p=JSON.parse(dec.decode(bytes));return JSON.parse(dec.decode(Uint8Array.from(p.payload))).machine;}
function strict(input){
 if(!input||Reflect.ownKeys(input).some(k=>!['js','wasm','fault'].includes(k))||!Object.hasOwn(input,'js')||!Object.hasOwn(input,'wasm'))throw Error('Only fixed generated Paradise UART/flash diagnostic.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated diagnostic values only.');
 const f=d.fault?.value??'none';if(!['none','checksum','cancel','truncate'].includes(f))throw Error('Unknown generated flash diagnostic fault.');return {js:d.js.value,wasm:d.wasm.value,fault:f};
}
export async function proveGeneratedParadiseUartFlash(input={}){
 const {js,wasm,fault}=strict(input),{BrowserCore}=await openCompiledLinkRoomRuntime({js,wasm});
 const programs=[program(0),program(1)],guests=new Set(),snapshots=[];
 const need=(x,msg)=>{if(!x)throw Error(msg);};
 const open=(side)=>{const g=new BrowserCore();guests.add(g);g.load(0,programs[side].rom,0,false);return g;};
 const close=g=>{if(guests.has(g)){guests.delete(g);g.free();}};
 function snap(g){const bytes=g.save(),lcd=new Uint8Array(g.frame()),cycles=String(g.execution_cycles()),pc=g.program_counter();snapshots.push(bytes,lcd);return {bytes,lcd,cycles,pc};}
 function fresh(side,s){const g=open(side);g.restore(s.bytes);const q=snap(g);need(equal(q.bytes,s.bytes)&&equal(q.lcd,s.lcd)&&q.cycles===s.cycles&&q.pc===s.pc,'Native generated UART/flash fresh checkpoint/LCD differs.');return g;}
 const expected=record(),actual=expected.slice();
 if(fault==='checksum')actual[5]^=1;
 try{
  const a=open(0),b=open(1),base=[snap(a),snap(b)];
  const baselineMachine=decode(base[1].bytes);
  need(Object.keys(baselineMachine.pages_flash).length===0,'Generated flash baseline not clean.');
  const pre=[inspectParadiseNativeWire(a),inspectParadiseNativeWire(b)],gs=[a,b],out=[[],[]];
  let steps=0,maxSkew=0,truncated=false,altered=false;
  for(;steps<120;steps++){
   gs.forEach(g=>g.tick(STEP));
   const skew=Math.abs(Number(a.execution_cycles()-b.execution_cycles()));maxSkew=Math.max(maxSkew,skew);need(skew<=64,'Generated equal-time UART barrier native cycle skew exceeded bound.');
   const chunks=gs.map(g=>g.wire_take());
   for(let i=0;i<2;i++){
    checkParadiseNativeSession(gs[i],pre[i]);
    const chunk=chunks[i];if(!chunk.length)continue;
    need(chunk.length<=BURST,'Generated native UART burst exceeds programmed bound.');
    if(i===0)need(equal(chunk,expected.slice(out[i].length,out[i].length+chunk.length)),'Actual sender native TX differs.');
    const from=out[i].length;out[i].push(...chunk);
    let send=chunk.slice();
    if(i===0&&fault==='checksum'&&!altered&&from<=5&&from+send.length>5){send[5-from]^=1;altered=true;}
    if(i===0&&fault==='truncate'&&!truncated&&from>=24){send=send.slice(0,-1);truncated=true;}
    if(send.length)need(gs[1-i].wire_rx(send),'Actual native receiver queue rejected generated burst.');
   }
   if(fault==='cancel'&&steps===2){
    const cycles=gs.map(g=>String(g.execution_cycles()));need(gs.every(g=>g.wire_clear())&&gs.every((g,i)=>String(g.execution_cycles())===cycles[i]&&g.wire_pending().every(v=>v===0)),'Generated UART cancel did not detach quiet without ticks.');
    for(let i=0;i<2;i++){const now=snap(gs[i]);need(Object.keys(decode(now.bytes).pages_flash).length===0,'Canceled incomplete transfer wrote generated flash.');close(gs[i]);const r=fresh(i,base[i]);close(r);}
    return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,refused:true,cycles,rollbackExact:true,flashUnchanged:true,stockVerified:false,unlocks:false};
   }
   if(gs.every((g,i)=>g.program_counter()===programs[i].terminal)&&out[0].length===SIZE&&out[1].length===3&&gs.every(g=>g.wire_pending().every(v=>v===0)))break;
  }
  if(fault==='truncate'){
   need(steps===120&&truncated&&out[1].length===2,'Truncated generated recipient unexpectedly completed.');
   need(gs.every(g=>g.wire_clear()),'Generated truncate detach refused.');
   for(let i=0;i<2;i++){const now=snap(gs[i]);need(Object.keys(decode(now.bytes).pages_flash).length===0,'Truncated generated UART wrote flash.');close(gs[i]);const r=fresh(i,base[i]);close(r);}
   return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,refused:true,steps,rollbackExact:true,flashUnchanged:true,stockVerified:false,unlocks:false};
  }
  need(steps<120&&out[0].length===SIZE&&equal(out[1],[6,6,fault==='checksum'?0xe1:0xa1]),'Native generated UART recipient did not reach expected status '+JSON.stringify({steps,out,pcs:gs.map(g=>g.program_counter())}));
  const quiet=proveParadiseNativeQuiet({a,b,beforeA:pre[0],beforeB:pre[1],aToB:SIZE,bToA:3}),end=[snap(a),snap(b)],m=decode(end[1].bytes),
   incoming=m.sram.slice(RAM-0x18000000,RAM-0x18000000+SIZE),readback=m.sram.slice(READBACK-0x18000000,READBACK-0x18000000+SIZE),pages=m.pages_flash,
   expectedSum=actual.subarray(0,SIZE-2).reduce((n,x)=>n+x,0),wireSum=(actual[SIZE-2]<<8)|actual[SIZE-1];
  need(equal(incoming,actual)&&m.regs.r[7]===expectedSum&&m.regs.r[6]===wireSum&&equal(decode(end[0].bytes).sram.slice(RAM-0x18000000,RAM-0x18000000+3),out[1]),'Actual generated recipient or native checksum/ACK SRAM differs.');
  if(fault==='checksum'){
   need(altered&&expectedSum!==wireSum&&Object.keys(pages).length===0&&readback.every(x=>x===0),'Wrong checksum caused native flash write.');
  }else{
   const pg1=FLASH>>12,pg2=(FLASH+SIZE-1)>>12,first=pages[pg1],second=pages[pg2];
   need(Object.keys(pages).length===2&&Array.isArray(first)&&Array.isArray(second)&&first.length===4096&&second.length===4096&&
    equal([...first.slice(0xff0),...second.slice(0,SIZE-16)],actual)&&first.slice(0,0xff0).every(x=>x===0)&&second.slice(SIZE-16).every(x=>x===0)&&equal(readback,actual),'Actual generated native flash DMA did not write exactly the two scratch pages and read back.');
   need(JSON.stringify(m.periph.flashctl.transferts)===JSON.stringify([[FLASH,RAM,SIZE,false],[FLASH,READBACK,SIZE,true]]),'Unexpected original native flash DMA operation log '+JSON.stringify(m.periph.flashctl.transferts));
  }
  need(Object.keys(decode(end[0].bytes).pages_flash).length===0,'Native generated sender unexpectedly wrote flash.');
  for(let i=0;i<2;i++){close(gs[i]);const terminal=fresh(i,end[i]),rolled=fresh(i,base[i]),retained=snap(terminal);need(equal(retained.bytes,end[i].bytes)&&equal(retained.lcd,end[i].lcd),'Retained generated native flash checkpoint changed during rollback.');close(terminal);close(rolled);}
  return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,actualNativeUartBytes:SIZE,acceptedDiagnostic:fault==='none',recipientFlashBytes:fault==='none'?SIZE:0,recipientFlashPages:Object.keys(pages).length,
   receiverChecksum:expectedSum,transmittedChecksum:wireSum,nativeAck:out[1],actualNativeFlashDma:fault==='none',nativeCycles:end.map(x=>x.cycles),steps:steps+1,maxNativeCycleSkew:maxSkew,
   quiet,freshNativeExact:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{for(const g of guests)close(g);for(const s of snapshots)s.fill(0);programs.forEach(p=>p.rom.fill(0));expected.fill(0);actual.fill(0);}
}
