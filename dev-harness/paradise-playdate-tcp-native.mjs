// Fixed synthetic phase-1 type1 receive only. Original native Cortex-M
// reads UART, validates SHA mask/CRC/index and fixed data, no stock assets.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {inspectParadiseNativeWire,checkParadiseNativeSession} from './paradise-link-quiet.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
import {generatedTcpChunk,generatedTcpCommand,crc16Arc,DEMO_SESSION} from './paradise-tcp-reference.mjs';
const PIN='320f347579d9407dfaede5875bac4c1cab18f96120657e37a3106b11cbe60be1',RAM=0x4000;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const PHASES_PIN='db4f95502b9c8bb69e55c5d374a4d429d30476bafa83308f07de1b1668580a42';
const RECIPROCAL_PIN='3aba58bfc32a762d5b069c3124a7f161e1b8602d70cb75b762d7b69f4e9bf48e';
const outtail=Uint8Array.of(0,0,2,0,0x78,0x56,0x34,0x12,0x12,0x34,0x56,0x78,3,0,0,0,5,15,0,0);
function outchunk(i){return i===32?outtail.slice():Uint8Array.from({length:4096},(_,j)=>{const off=i*4096+j;return(off*53+(off>>>7)+79)&255;});}
const tail=Uint8Array.of(0,0,1,0,0x44,0x33,0x22,0x11,0x88,0x77,0x66,0x55,3,0,0,0,4,12,0,0);
function chunk(i){return i===32?tail.slice():Uint8Array.from({length:4096},(_,j)=>{const off=i*4096+j;return(off*37+(off>>>8)+23)&255;});}
const decode=new TextDecoder(),encode=new TextEncoder();
function machine(bytes){const p=JSON.parse(decode.decode(bytes));return JSON.parse(decode.decode(Uint8Array.from(p.payload))).machine;}
async function run(input={},cold=null,saved=null,reciprocal=false,phases=false){
 if(!input||Reflect.ownKeys(input).some(k=>!['js','wasm','program','fault'].includes(k))||!['js','wasm','program'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated playdate TCP inputs only.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||nativeByteLength(d.program.value)!==(phases?4108:reciprocal?3204:2484))throw Error('Fixed generated playdate TCP program only.');
 const fault=d.fault?.value??'none';if(cold&&Object.hasOwn(input,'fault'))throw Error('Cold generated oracle accepts the fixed successful path only.');if(!(phases?['none','decline','no-breed','wrong-sync','wrong-result','cancel-choice','ambiguous-choice','peer-decline']:reciprocal?['none','tx-retry','cancel-transmit','cancel-reviewed']:['none','retry','body-altered','cancel-partial','cancel-reviewed']).includes(fault))throw Error('Unknown diagnostic fault.');
 const program=new Uint8Array(d.program.value),rom=new Uint8Array(16*1024*1024),guests=new Set(),snaps=[];
 const need=(v,m)=>{if(!v)throw Error('Native generated playdate TCP: '+m);};
 try{
  need(await sha(program)===(phases?PHASES_PIN:reciprocal?RECIPROCAL_PIN:PIN),'program pin mismatch');rom.set(program);
  const {BrowserCore}=await openCompiledLinkRoomRuntime({js:d.js.value,wasm:d.wasm.value});
  function open(){const g=new BrowserCore();guests.add(g);g.load(0,rom,0,false);return g;}
  function close(g){if(guests.delete(g))g.free();}
  function snap(g){const bytes=g.save(),lcd=new Uint8Array(g.frame());snaps.push(bytes,lcd);return{bytes,lcd,cycles:String(g.execution_cycles()),pc:g.program_counter()};}
  function fresh(s){const g=open();g.restore(s.bytes);const a=snap(g);need(eq(a.bytes,s.bytes)&&eq(a.lcd,s.lcd)&&a.cycles===s.cycles&&a.pc===s.pc,'exact native fresh restore mismatch');return g;}
  const g=open(),base=snap(g),pre=inspectParadiseNativeWire(g),sent=[];
  let offered=0,cursor=0,fold=2166136261,validBytes=0,expectedCrc=[];
  function tick(us=50){g.tick(us);const out=g.wire_take();sent.push(...out);}
  function offer(b){
   for(let off=0;off<b.length;off+=64){const slice=b.slice(off,off+64);need(g.wire_rx(slice),'native UART offer refused');offered+=slice.length;
    let i=0;while(g.wire_pending()[0]+g.wire_pending()[1]){tick(200);need(++i<1000,'native UART receive timeout');}
   }
  }
  function receive(wanted,label){
   for(let i=0;i<5000&&sent.length-cursor<wanted.length;i++)tick(reciprocal?200:50);
   need(eq(sent.slice(cursor,cursor+wanted.length),wanted),'native '+label+' differs '+JSON.stringify(sent.slice(cursor,cursor+32))+' PC '+g.program_counter());cursor+=wanted.length;checkParadiseNativeSession(g,pre);
  }
  function reply(word){receive(encode.encode(word+'\r\n'),word);}
  function state(){const s=snap(g),m=machine(s.bytes),r=m.sram.slice(RAM,RAM+(phases?0x5ad:reciprocal?0x594:0x494));return{s,m,r,marker:r[0],chunks:r[4],fold:(r[0x450]|r[0x451]<<8|r[0x452]<<16|r[0x453]<<24)>>>0};}
  function cancel(label,count){const a=state();need(a.marker!==0xa4&&Object.keys(a.m.pages_flash).length===0&&a.chunks===count,'cancel admitted write/invalid chunk');g.wire_clear();close(g);close(fresh(base));return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,label,validChunks:count,validBytes,...(reciprocal?{nativeTxAcknowledgedChunks:a.r[5],nativeTxBytes:cursor}:{}),nativeUartBytes:offered,rollbackExact:true,flashUnchanged:true,stockVerified:false,unlocks:false};}
  offer(generatedTcpCommand(2));reply('ACK');offer(await generatedTcpChunk({nonce:0x19283746,type:0x11,payload:Uint8Array.of(0x12,0x34)}));reply('ACK');
  offer(generatedTcpCommand(0x20014));reply('ACK');
  for(let i=0;i<33;i++){
   const b=chunk(i),nonce=0x19283800+i;
   if(fault==='retry'&&i===12){
    offer(await generatedTcpChunk({nonce,type:1,index:13,payload:b}));reply('ENQ 12');
    offer(await generatedTcpChunk({nonce,type:1,index:i,crcFlip:true,payload:b}));reply('NAK');
    need(state().chunks===12,'rejected chunk advanced');
   }
   if(fault==='body-altered'&&i===2){const c=b.slice();c[18]^=1;offer(await generatedTcpChunk({nonce,type:1,index:i,payload:c}));reply('CAN');need(state().marker===0xe1,'native exact-body rejection missing');return cancel('native semantic mismatch',2);}
   const wire=await generatedTcpChunk({nonce,type:1,index:i,payload:b});
   if(fault==='cancel-partial'&&i===3){offer(wire.slice(0,257));tick();return cancel('truncated native receive',3);}
   offer(wire);reply('ACK');validBytes+=b.length;expectedCrc.push(crc16Arc(b));for(const v of b)fold=Math.imul(fold^v,16777619)>>>0;
  }
  tick();const ready=state(),w=checkParadiseNativeSession(g,pre);
  need(ready.marker===0x71&&ready.chunks===33&&ready.r[3]===34&&ready.fold===fold&&eq(ready.r.slice(0x480,0x494),tail)&&Object.keys(ready.m.pages_flash).length===0,'native review state differs');
  need(expectedCrc.every((c,i)=>c===(ready.r[0x400+2*i]|ready.r[0x401+2*i]<<8)),'native per-chunk CRC mismatch');
  need(w.consumed===offered&&w.rxFifo+w.rxHost+w.txFifo+w.txHost===0&&sent.length===cursor,'native wire not quiet');
  if(fault==='cancel-reviewed')return cancel('before explicit native B',33);
  tick();need(state().marker===0x71,'approved without B');g.input(2,0);tick();g.input(0,0);tick();
  let txFold=2166136261,txCrc=[],txPayloadBytes=0;
  if(reciprocal){
   receive(generatedTcpCommand(0x20014),'actual reciprocal PKT');offer(encode.encode('ACK\r\n'));
   for(let i=0;i<33;i++){
    const b=outchunk(i),wire=await generatedTcpChunk({nonce:0x91827300+i,type:1,index:i,payload:b});
    receive(wire,'actual native encrypted reciprocal chunk '+i);
    if(fault==='cancel-transmit'&&i===3){need(state().r[5]===3,'unacknowledged native TX advanced');return cancel('native TX fourth chunk before peer ACK',33);}
    if(fault==='tx-retry'&&i===12){offer(encode.encode('NAK\r\n'));receive(wire,'actual identical native TX retry');need(state().r[5]===12,'NAK advanced native TX');}
    offer(encode.encode('ACK\r\n'));txPayloadBytes+=b.length;txCrc.push(crc16Arc(b));for(const v of b)txFold=Math.imul(txFold^v,16777619)>>>0;
   }
   tick();const t=state(),rx=checkParadiseNativeSession(g,pre);
   need(t.r[5]===33&&eq(t.r.slice(0x580,0x594),outtail)&&((t.r[0x550]|t.r[0x551]<<8|t.r[0x552]<<16|t.r[0x553]<<24)>>>0)===txFold&&txCrc.every((c,i)=>c===(t.r[0x500+2*i]|t.r[0x501+2*i]<<8)),'actual native transmit witnesses differ');
   need(rx.consumed===offered&&rx.rxFifo+rx.rxHost+rx.txFifo+rx.txHost===0&&sent.length===cursor,'native reciprocal wire not quiet');
  }
  let later=null;
  if(phases){
   const s=state();need(s.marker===0x73,'phase1 native completion boundary missing');
   const packet=async (nonce,b)=>{offer(generatedTcpCommand(b.length));reply('ACK');offer(await generatedTcpChunk({nonce,type:1,payload:b}));reply('ACK');tick();};
   await packet(0x33910001,Uint8Array.of(7,0));
   await packet(0x33910002,Uint8Array.of(0,0,fault==='no-breed'?0:1,0));
   const p=state();need(eq(p.r.slice(0x5a0,0x5a6),[7,0,0,0,fault==='no-breed'?0:1,0]),'native friendship/result bytes differ');
   if(fault==='no-breed'){need(p.marker===0xa5&&sent.length===cursor,'no-breed emitted additional commands');later={friendship:7,result:0,canBreed:false,localChoice:null,sync1:false,sync2:false};}
   else {
    need(p.marker===0x74&&sent.length===cursor,'native breeding approval not parked');
    if(fault==='cancel-choice')return cancel('cancel at native breeding choice',33);
    const decline=fault==='decline'||fault==='wrong-result';
    g.input(fault==='ambiguous-choice'?6:decline?4:2,0);tick();g.input(0,0);tick();
    if(fault==='ambiguous-choice'){need(state().marker===0xe5&&sent.length===cursor,'ambiguous native local buttons accepted');return cancel('ambiguous local choice refused',33);}
    reply(decline?'BREED 0':'BREED 1');reply('SYNC 1');
    if(fault==='wrong-sync'){offer(encode.encode('SYNC 2\r\n'));tick();need(state().marker===0xe5,'wrong sync accepted');return cancel('wrong phase sync',33);}
    offer(encode.encode('SYNC 1\r\n'));tick();
    const result=(decline&&fault!=='wrong-result')||fault==='peer-decline'?0:4;
    await packet(0x33910003,Uint8Array.of(result,0,1,0));
    if(fault==='wrong-result'){need(state().marker===0xe5,'breed result after decline accepted');return cancel('declined breeding result4 refused',33);}
    if(result===4){need(state().marker===0x75&&sent.length===cursor,'native SYNC2 issued before other peer');offer(encode.encode('SYNC 2\r\n'));reply('SYNC 2');tick();}
    const after=state();need(after.marker===0xa6&&eq(after.r.slice(0x5a6,0x5ad),[decline?1:2,1,result,0,1,0,result===4?1:0]),'native consequential control witnesses differ');
    later={friendship:7,result,canBreed:true,localChoice:!decline,sync1:true,sync2:result===4};
   }
   const ws=checkParadiseNativeSession(g,pre);need(ws.consumed===offered&&ws.rxFifo+ws.rxHost+ws.txFifo+ws.txHost===0&&sent.length===cursor,'native later phases not quiet');
  }
  const end=state();need((phases?[0xa5,0xa6].includes(end.marker):end.marker===0xa4)&&end.fold===fold&&Object.keys(end.m.pages_flash).length===0,'approval state differs');
  close(g);const displaced=fresh(end.s),rollback=fresh(base);close(displaced);close(rollback);
  if(cold==='export')return{baseline:base.bytes.slice(),displaced:end.s.bytes.slice()};
  if(cold==='verify'){need(eq(saved.baseline,base.bytes)&&eq(saved.displaced,end.s.bytes),'exact cold generated oracle mismatch');close(fresh({...base,bytes:saved.baseline}));close(fresh({...end.s,bytes:saved.displaced}));}
  return{stamp:'SYNTHETIC TEST ONLY',model:'paradise',fault,validBytes,validChunks:33,nativeUartBytes:offered,nativeTxBytes:cursor,nativeFold:fold,...(reciprocal?{actualNativeReciprocalTx:true,...(phases?{nativeLaterPhases:later}:{}),txPayloadBytes,txChunks:33,txFold,txCRC:txCrc,nativeTxRetry:end.r[6],nativeTxTail:[...outtail]}:{}),nativeTail:[...tail],nativeCRC:expectedCrc,nativeSha256Mask:true,nativeNak:ready.r[2],nativeEnq:ready.r[1],terminalCycles:end.s.cycles,terminalPC:end.s.pc,explicitNativeB:true,flashUnchanged:true,rollbackExact:true,displacedRetained:true,coldVerified:cold==='verify',...(cold==='verify'?{baselineSha256:await sha(base.bytes),displacedSha256:await sha(end.s.bytes)}:{}),stockVerified:false,unlocks:false};
 }finally{for(const g of guests)g.free();for(const b of snaps)b.fill(0);program.fill(0);rom.fill(0);}
}
export const proveGeneratedParadisePlaydateTcp=input=>run(input);
export const generatedParadisePlaydateCold=input=>run(input,'export');
async function verifyCold(input,saved,reciprocal,phases=false){
 const d=Object.getOwnPropertyDescriptors(saved??{});if(Reflect.ownKeys(d).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(d,k)&&Object.hasOwn(d[k],'value')&&nativeByteLength(d[k].value)>0&&nativeByteLength(d[k].value)<=32*1024*1024))throw Error('Fixed generated checkpoint only.');
 const owned={baseline:new Uint8Array(d.baseline.value),displaced:new Uint8Array(d.displaced.value)};try{return await run(input,'verify',owned,reciprocal,phases);}finally{owned.baseline.fill(0);owned.displaced.fill(0);}
}

export const proveGeneratedParadisePlaydateReciprocal=input=>run(input,null,null,true);

export const verifyGeneratedParadisePlaydateCold=(input,saved)=>verifyCold(input,saved,false);
export const generatedParadisePlaydateReciprocalCold=input=>run(input,'export',null,true);
export const verifyGeneratedParadisePlaydateReciprocalCold=(input,saved)=>verifyCold(input,saved,true);

export const proveGeneratedParadisePlaydatePhases=input=>run(input,null,null,true,true);

export const generatedParadisePlaydatePhasesCold=input=>run(input,'export',null,true,true);
export const verifyGeneratedParadisePlaydatePhasesCold=(input,saved)=>verifyCold(input,saved,true,true);
