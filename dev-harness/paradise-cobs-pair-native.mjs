// Two independently compiled generated Cortex-M guests; transport forwards
// actual native UART TX only. No retail access, no signed network or real game.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {inspectParadiseNativeWire,checkParadiseNativeSession,proveParadiseNativeQuiet} from './paradise-link-quiet.mjs';
import {decodeGeneratedCobsFrame} from './paradise-cobs-native.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const PINS=['df781c211fa2b57f5230d371d28e0d8824188b775d55af88bd3a9b9a7e69bc6e','3f67bac002d82a429dd6ef4d48dd2d962913d88ceadfb1ddf8ebe1f76cf6643a'],NEGOTIATED_PINS=['8f422a9245ecaea484542c0a9d681d604ef794f97d23f73a1f7e4051fbafe391','f4fecd04c03a78acadc31ba468957cfea719fa72d0ead5d9396751a6f4cb4a2a'],RAM=0x5000;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
async function expectedSession(){
 const nonce=Uint8Array.of(0x46,0x38,0x29,0x10),secret=new TextEncoder().encode('TAMAALL-GENERATED-DIAGNOSTIC-ONLY');
 const material=new Uint8Array(nonce.length+secret.length);material.set(nonce);material.set(secret,4);
 const key=new Uint8Array(await crypto.subtle.digest('SHA-256',material)),body=Uint8Array.of(0x68,0x24,0x57,0x13,84,67,80,0x30,0,255,0,0,0x67,0x89);
 let crc=0;for(const v of body.slice(12)){crc^=v;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0);}body[10]=crc&255;body[11]=crc>>>8;
 const out=new Uint8Array(18);out.set(nonce);for(let i=0;i<body.length;i++){out[i+4]=body[i]^key[i];key[i]=(key[i]*2+1)&255;}return out;
}
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const text=s=>new TextEncoder().encode(s),payload=()=>Uint8Array.from({length:247},(_,i)=>(i*37+23)&255);
function machine(bytes){const d=new TextDecoder(),p=JSON.parse(d.decode(bytes));return JSON.parse(d.decode(Uint8Array.from(p.payload))).machine;}
async function runGeneratedParadiseCobsPair(input={},mode=null,saved=null){
 const keys=['js','wasm','initiator','receiver'];
 if(!input||Reflect.ownKeys(input).some(k=>![...keys,'fault'].includes(k))||!keys.every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated pair inputs only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated pair programs only');
 const sizes=[nativeByteLength(d.initiator.value),nativeByteLength(d.receiver.value)],negotiated=sizes[0]===2020&&sizes[1]===2040;
 if(!negotiated&&(sizes[0]!==874||sizes[1]!==902))throw Error('Fixed generated pair programs only');
 const fault=d.fault?.value??'none';if(!['none','cancel-before-start','cancel-before-reply','corrupt-in-flight',...(negotiated?['corrupt-negotiation','refuse-capability']:[])].includes(fault))throw Error('Unknown generated pair fault');
 const aPrefix=negotiated?25:0,bPrefix=negotiated?12:0;
 const programs=[new Uint8Array(d.initiator.value),new Uint8Array(d.receiver.value)],roms=programs.map(x=>{const y=new Uint8Array(16*1024*1024);y.set(x);return y;});
 const guests=new Set(),snaps=[],need=(x,m)=>{if(!x)throw Error('Native COBS pair: '+m);};
 try{
  const [{BrowserCore},pins]=await Promise.all([openCompiledLinkRoomRuntime({js:d.js.value,wasm:d.wasm.value}),Promise.all(programs.map(sha))]);need(pins.every((x,i)=>x===(negotiated?NEGOTIATED_PINS:PINS)[i]),'program pin');
  function open(i){const g=new BrowserCore();guests.add(g);g.load(0,roms[i],0,false);return g;}
  function close(g){if(guests.delete(g))g.free();}
  function snap(g,keep=true){const bytes=g.save(),lcd=new Uint8Array(g.frame()),cycles=String(g.execution_cycles()),pc=g.program_counter();if(keep)snaps.push(bytes,lcd);return {bytes,lcd,cycles,pc};}
  function fresh(s,i){const g=open(i);g.restore(s.bytes);const a=snap(g);need(eq(a.bytes,s.bytes)&&eq(a.lcd,s.lcd)&&a.cycles===s.cycles&&a.pc===s.pc,'exact role checkpoint differs');return g;}
  function state(g){const s=snap(g),m=machine(s.bytes);return {s,m,flags:m.sram.slice(RAM,RAM+7),data:m.sram.slice(RAM+0x700,RAM+0x700+247)};}
  const a=open(0),b=open(1),base=[snap(a),snap(b)],pre=[inspectParadiseNativeWire(a),inspectParadiseNativeWire(b)],streams=[[],[]],pending=[[],[]],forwarded=[0,0];
  function pump(){
   for(const [i,g] of [a,b].entries()){g.tick(50);checkParadiseNativeSession(g,pre[i]);const out=g.wire_take();for(const byte of out){const pos=streams[i].length;streams[i].push(byte);pending[i].push(fault==='corrupt-in-flight'&&i===0&&pos===aPrefix+47||fault==='corrupt-negotiation'&&i===0&&pos===15||fault==='refuse-capability'&&i===1&&pos===9?(byte^1):byte);}}
   for(const [i,g] of [b,a].entries()){if(pending[i].length){const chunk=Uint8Array.from(pending[i].splice(0,8));need(g.wire_rx(chunk),'virtual cable offer');forwarded[i]+=chunk.length;}}
  }
  function until(aLen,bLen){
   for(let i=0;i<3000;i++){pump();if(streams[0].length===aLen&&streams[1].length===bLen&&pending.every(x=>!x.length)&&[a,b].every(g=>g.wire_pending().every(x=>x===0))){for(let j=0;j<5;j++)pump();return;}}
   throw Error('Native pair deadline '+JSON.stringify(streams.map(x=>x.length)));
  }
  function frozen(){const before=[a,b].map(g=>String(g.execution_cycles()));return {before,after:()=>need([a,b].every((g,i)=>String(g.execution_cycles())===before[i]),'guest advanced while parked')};}
  function cancel(reason){const s=[state(a),state(b)];need(s.every(q=>Object.keys(q.m.pages_flash).length===0),'cancel wrote flash');close(a);close(b);close(fresh(base[0],0));close(fresh(base[1],1));return {stamp:'SYNTHETIC TEST ONLY',fault,reason,actualNativeTx:streams.map(x=>x.length),nativeMarkers:s.map(x=>x.flags[0]),rollbackExact:true,flashUnchanged:true,stockVerified:false,unlocks:false};}
  if(negotiated&&['corrupt-negotiation','refuse-capability'].includes(fault)){
   const target=fault==='corrupt-negotiation'?[25,5]:[25,12];for(let i=0;i<1000;i++){pump();if(streams.every((s,i)=>s.length>=target[i]))break;}
   for(let i=0;i<30;i++)pump();const s=[state(a),state(b)];
   need(streams.every((v,i)=>v.length===target[i])&&s[fault==='corrupt-negotiation'?1:0].flags[0]===0xf3,'bad negotiation reached connectionless mode');
   return cancel('native capability/session refusal before COBS');
  }
  until(aPrefix+16,bPrefix+16);const first=[state(a),state(b)];need(first[0].flags[0]===0x51&&first[1].flags[0]===0x10&&eq(decodeGeneratedCobsFrame(Uint8Array.from(streams[0].slice(aPrefix))),text('ECHORQ'))&&eq(decodeGeneratedCobsFrame(Uint8Array.from(streams[1].slice(bPrefix))),text('ECHORP')),'actual native echo phase');
  if(negotiated){need(first.every(q=>q.flags[6]===1)&&eq(streams[0].slice(0,7),text('PKT 2\r\n'))&&eq(streams[0].slice(7,25),await expectedSession())&&eq(streams[1].slice(0,12),text('ACK\r\nACK 1\r\n')),'native negotiated capability/session transcript differs');}
  const parked1=frozen();await new Promise(r=>setTimeout(r,20));parked1.after();
  if(fault==='cancel-before-start')return cancel('both guests parked before initiator approval');
  a.input(2,0);pump();a.input(0,0);until(aPrefix+273,bPrefix+16);
  const second=[state(a),state(b)];
  if(fault==='corrupt-in-flight'){need(second[0].flags[0]===0x52&&second[1].flags[0]===0x10&&second[1].flags[5]===0&&(second[1].flags[1]+second[1].flags[2]+second[1].flags[3])===1,'corrupt native frame admitted');return cancel('receiver rejected changed native TX');}
  need(second[0].flags[0]===0x52&&second[1].flags[0]===0xa1&&eq(second[1].data,payload())&&eq(decodeGeneratedCobsFrame(Uint8Array.from(streams[0].slice(aPrefix+16))),payload()),'native data phase');
  const parked2=frozen();await new Promise(r=>setTimeout(r,20));parked2.after();
  if(fault==='cancel-before-reply')return cancel('receiver native approval withheld');
  b.input(2,0);pump();b.input(0,0);until(aPrefix+273,bPrefix+33);
  const end=[state(a),state(b)],expected=Uint8Array.of(0x47,0,0x49,0x46,0x54,0,0xff);
  need(end[0].flags[0]===0xa3&&end[1].flags[0]===0xa2&&eq(end[0].data.slice(0,7),expected)&&eq(decodeGeneratedCobsFrame(Uint8Array.from(streams[1].slice(bPrefix+16))),expected)&&end.every(s=>Object.keys(s.m.pages_flash).length===0),'actual native terminal pair mismatch');
  const quiet=proveParadiseNativeQuiet({a,b,beforeA:pre[0],beforeB:pre[1],aToB:forwarded[0],bToA:forwarded[1]});
  close(a);close(b);for(let i=0;i<2;i++){close(fresh(end[i].s,i));close(fresh(base[i],i));}
  if(mode==='export')return {baselineA:base[0].bytes.slice(),baselineB:base[1].bytes.slice(),displacedA:end[0].s.bytes.slice(),displacedB:end[1].s.bytes.slice()};
  if(mode==='verify'){
    for(const [k,s,i] of [['baselineA',base[0],0],['baselineB',base[1],1],['displacedA',end[0].s,0],['displacedB',end[1].s,1]]){
      need(eq(saved[k],s.bytes),'exact native two-role cold oracle mismatch '+k);close(fresh({...s,bytes:saved[k]},i));
    }
    return {stamp:'SYNTHETIC TEST ONLY',profile:'generated-cobs-native-pair',coldBaselineBoth:true,coldDisplacedBoth:true,stockVerified:false,unlocks:false};
  }
  return {stamp:'SYNTHETIC TEST ONLY',fault,actualNativeTx:streams.map(x=>x.length),nativeMarkers:end.map(x=>x.flags[0]),nativePayloadSha256:await sha(Uint8Array.from(end[1].data)),nativeCycles:end.map(x=>x.s.cycles),bothCpuGuest:true,actualNativeEcho:true,actualNativeCapabilityNegotiation:negotiated,bothLocalB:true,bothStationaryWhileWaiting:true,queuesEmpty:quiet.queuesEmpty,rollbackExact:true,displacedRetained:true,flashUnchanged:true,stockVerified:false,unlocks:false};
 }finally{for(const g of guests)g.free();for(const s of snaps)s.fill(0);programs.forEach(p=>p.fill(0));roms.forEach(p=>p.fill(0));}
}

export async function proveGeneratedParadiseCobsPair(input={}){return runGeneratedParadiseCobsPair(input);}
async function cold(input,verify){
 const names=verify?['js','wasm','initiator','receiver','saved']:['js','wasm','initiator','receiver'];
 if(!input||Reflect.ownKeys(input).length!==names.length||!names.every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated pair cold input only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated pair cold input only');
 let saved,owned={};
 try{
  if(verify){
   const s=d.saved.value,keys=['baselineA','baselineB','displacedA','displacedB'];if(!s||Reflect.ownKeys(s).length!==keys.length||!keys.every(k=>Object.hasOwn(s,k)))throw Error('Fixed generated pair checkpoint only');
   const q=Object.getOwnPropertyDescriptors(s);if(Object.values(q).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)<1||nativeByteLength(x.value)>32*1024*1024))throw Error('Fixed generated pair checkpoint size');
   saved=Object.fromEntries(keys.map(k=>[k,new Uint8Array(q[k].value)]));
  }
  for(const [k,max] of [['js',65536],['wasm',2*1024*1024],['initiator',32768],['receiver',32768]]){if(nativeByteLength(d[k].value)<1||nativeByteLength(d[k].value)>max)throw Error('Exact generated pair software only');owned[k]=new Uint8Array(d[k].value);}
  return await runGeneratedParadiseCobsPair(owned,verify?'verify':'export',saved);
 }finally{if(saved)Object.values(saved).forEach(x=>x.fill(0));Object.values(owned).forEach(x=>x.fill(0));}
}
export async function generatedParadiseCobsPairColdFixture(input){return cold(input,false);}
export async function verifyGeneratedParadiseCobsPairCold(input){return cold(input,true);}
