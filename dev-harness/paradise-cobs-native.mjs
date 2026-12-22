// Isolated generated wave-three connectionless transport. Source-backed wire
// layout, no stock mode negotiation, game menu, guest inventory, or lock lift.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {inspectParadiseNativeWire,checkParadiseNativeSession} from './paradise-link-quiet.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const PIN='3f67bac002d82a429dd6ef4d48dd2d962913d88ceadfb1ddf8ebe1f76cf6643a',SESSION=0x13572468,RAM=0x5000;
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const sum=b=>b.reduce((s,x)=>(s+x)&65535,0);
const data=()=>Uint8Array.from({length:247},(_,i)=>(i*37+23)&255);
const echo=s=>new TextEncoder().encode(s);
export function generatedCobsFrame(payload,{session=SESSION,checksumFlip=false,padding=0}={}){
 if(nativeByteLength(payload)<1||nativeByteLength(payload)>247||!Number.isInteger(session)||session<1||session>0xffffffff||typeof checksumFlip!=='boolean'||!Number.isInteger(padding)||padding<0||padding>65535)throw Error('Generated bounded COBS only');
 const p=new Uint8Array(payload),raw=new Uint8Array(p.length+8),v=new DataView(raw.buffer);v.setUint32(0,session,true);v.setUint16(4,sum(p)^(checksumFlip?1:0),true);v.setUint16(6,padding,true);raw.set(p,8);
 const out=[0];let at=0,code=1;for(const b of raw){if(!b){out[at]=code;at=out.length;out.push(0);code=1;}else{out.push(b);if(++code===255){out[at]=code;at=out.length;out.push(0);code=1;}}}
 out[at]=code;out.push(0);return Uint8Array.from(out);
}
export function decodeGeneratedCobsFrame(input){
 if(nativeByteLength(input)<2||nativeByteLength(input)>258)throw Error('COBS length');
 const b=new Uint8Array(input);if(b.at(-1)!==0)throw Error('COBS delimiter');
 const out=[];let i=0;
 while(i<b.length-1){const code=b[i++];if(!code||i+code-1>b.length-1)throw Error('COBS block');for(let j=1;j<code;j++){if(!b[i])throw Error('COBS embedded delimiter');out.push(b[i++]);}if(code!==255&&i<b.length-1)out.push(0);}
 if(out.length<8||out.length>255)throw Error('COBS decoded length');
 const d=Uint8Array.from(out),v=new DataView(d.buffer),p=d.slice(8);
 if(v.getUint32(0,true)!==SESSION||v.getUint16(6,true)!==0||v.getUint16(4,true)!==sum(p))throw Error('COBS header');
 return p;
}
function machine(bytes){const d=new TextDecoder(),p=JSON.parse(d.decode(bytes));return JSON.parse(d.decode(Uint8Array.from(p.payload))).machine;}
async function runGeneratedParadiseCobs(input={},mode=null,saved=null){
 if(!input||Reflect.ownKeys(input).some(k=>!['js','wasm','program','fault'].includes(k))||!['js','wasm','program'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated COBS files only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||nativeByteLength(d.program.value)!==902)throw Error('Fixed generated COBS program only');
 const fault=d.fault?.value??'none';if(!['none','checksum','session','padding','malformed','oversize','wrong-body','cancel-partial','cancel-reviewed'].includes(fault))throw Error('Unknown COBS fault');
 const program=new Uint8Array(d.program.value),{BrowserCore}=await openCompiledLinkRoomRuntime({js:d.js.value,wasm:d.wasm.value}),rom=new Uint8Array(16*1024*1024);
 const guests=new Set(),snaps=[],need=(x,m)=>{if(!x)throw Error('Native COBS: '+m);};
 try{
  need(await sha(program)===PIN,'program pin');rom.set(program);
  function open(){const g=new BrowserCore();guests.add(g);g.load(0,rom,0,false);return g;}
  function close(g){if(guests.delete(g))g.free();}
  function snap(g){const bytes=g.save(),lcd=new Uint8Array(g.frame()),cycles=String(g.execution_cycles()),pc=g.program_counter();snaps.push(bytes,lcd);return {bytes,lcd,cycles,pc};}
  function fresh(s){const x=open();x.restore(s.bytes);const a=snap(x);need(eq(a.bytes,s.bytes)&&eq(a.lcd,s.lcd)&&a.cycles===s.cycles&&a.pc===s.pc,'cold native state differs');return x;}
  const g=open(),base=snap(g),pre=inspectParadiseNativeWire(g),out=[];let offered=0,cursor=0;
  function tick(){g.tick(50);checkParadiseNativeSession(g,pre);out.push(...g.wire_take());}
  function send(bytes){for(let i=0;i<bytes.length;i+=8){const b=bytes.slice(i,i+8);need(g.wire_rx(b),'UART offer');offered+=b.length;for(let t=0;t<20&&g.wire_pending()[0]+g.wire_pending()[1];t++)tick();}}
  function receive(payload){const expected=generatedCobsFrame(payload);for(let t=0;t<2000&&out.length-cursor<expected.length;t++)tick();const actual=Uint8Array.from(out.slice(cursor,cursor+expected.length));need(eq(actual,expected)&&eq(decodeGeneratedCobsFrame(actual),payload),'native response mismatch '+JSON.stringify([...actual]));cursor+=actual.length;}
  function state(g){const s=snap(g),m=machine(s.bytes);return {s,m,flags:m.sram.slice(RAM,RAM+6),data:m.sram.slice(RAM+0x700,RAM+0x700+247)};}
  send(generatedCobsFrame(echo('ECHORQ')));receive(echo('ECHORP'));tick();
  const good=generatedCobsFrame(data());need(good.length<=258,'fixture limit');
  const wrong=data();wrong[5]^=1;
  const bad={checksum:generatedCobsFrame(data(),{checksumFlip:true}),session:generatedCobsFrame(data(),{session:SESSION+1}),padding:generatedCobsFrame(data(),{padding:1}),malformed:Uint8Array.of(5,1,0),oversize:Uint8Array.from({length:260},(_,i)=>i===259?0:1),'wrong-body':generatedCobsFrame(wrong)}[fault];
  if(bad){send(bad);for(let t=0;t<5;t++)tick();const q=state(g);need(q.flags[0]===0x10&&q.flags[5]===0&&out.length===cursor&&Object.keys(q.m.pages_flash).length===0,'invalid frame mutated/answered '+JSON.stringify(q.flags));need(q.flags[fault==='session'?2:['checksum','padding','wrong-body'].includes(fault)?3:1]===1,'wrong rejection path');}
  if(fault==='cancel-partial'){send(good.slice(0,128));for(let t=0;t<3;t++)tick();const q=state(g);need(q.flags[5]===0&&out.length===cursor&&Object.keys(q.m.pages_flash).length===0,'partial frame accepted');g.wire_clear();close(g);close(fresh(base));return {stamp:'SYNTHETIC TEST ONLY',fault,partial:true,rollbackExact:true,stockVerified:false,unlocks:false};}
  send(good);for(let t=0;t<5;t++)tick();
  const ready=state(g);need(ready.flags[0]===0xa1&&ready.flags[4]===1&&ready.flags[5]===1&&eq(ready.data,data())&&out.length===cursor&&Object.keys(ready.m.pages_flash).length===0,'native admission '+JSON.stringify(ready.flags));
  if(fault==='cancel-reviewed'){close(g);close(fresh(base));return {stamp:'SYNTHETIC TEST ONLY',fault,reviewed:true,rollbackExact:true,stockVerified:false,unlocks:false};}
  g.input(2,0);g.tick(50);g.input(0,0);tick();receive(Uint8Array.of(0x47,0,0x49,0x46,0x54,0,0xff));tick();
  const end=state(g),w=checkParadiseNativeSession(g,pre);need(end.flags[0]===0xa2&&out.length===cursor&&w.consumed===offered&&w.rxFifo+w.rxHost+w.txFifo+w.txHost===0&&Object.keys(end.m.pages_flash).length===0,'native end not quiet');
  close(g);const displaced=fresh(end.s),rolled=fresh(base);need(eq(state(displaced).s.bytes,end.s.bytes),'displaced lost');close(displaced);close(rolled);
  if(mode==='export')return {baseline:base.bytes.slice(),displaced:end.s.bytes.slice()};
  if(mode==='verify'){
    need(eq(saved.baseline,base.bytes)&&eq(saved.displaced,end.s.bytes),'exact fixed generated COBS cold oracle mismatch');
    const d=fresh({...end.s,bytes:saved.displaced}),b=fresh({...base,bytes:saved.baseline});
    need(eq(state(d).data,data())&&state(b).flags[0]===0,'COBS cold actual native state differs');close(d);close(b);
    return {stamp:'SYNTHETIC TEST ONLY',profile:'generated-wave3-cobs',coldBaseline:true,coldDisplaced:true,stockVerified:false,unlocks:false};
  }
  return {stamp:'SYNTHETIC TEST ONLY',model:'paradise',profile:'generated-wave3-cobs',fault,actualNativePayloadBytes:247,actualRx:offered,actualTx:cursor,nativeFlags:end.flags,nativePayloadSha256:await sha(Uint8Array.from(end.data)),terminalCycles:end.s.cycles,terminalPC:end.s.pc,actualNativeEcho:true,localBRequired:true,rollbackExact:true,displacedRetained:true,flashUnchanged:true,stockVerified:false,unlocks:false};
 }finally{for(const g of guests)g.free();for(const s of snaps)s.fill(0);program.fill(0);rom.fill(0);}
}

export async function proveGeneratedParadiseCobs(input={}){return runGeneratedParadiseCobs(input);}
async function cold(input,verify){
 const names=verify?['js','wasm','program','saved']:['js','wasm','program'];
 if(!input||Reflect.ownKeys(input).length!==names.length||!names.every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated COBS cold input only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated COBS cold input only');
 let saved,owned={};
 try{
  if(verify){
   const s=d.saved.value;if(!s||Reflect.ownKeys(s).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(s,k)))throw Error('Fixed generated COBS cold checkpoint only');
   const q=Object.getOwnPropertyDescriptors(s);if(Object.values(q).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)<1||nativeByteLength(x.value)>32*1024*1024))throw Error('Fixed generated COBS cold checkpoint size');
   saved={baseline:new Uint8Array(q.baseline.value),displaced:new Uint8Array(q.displaced.value)};
  }
  for(const [k,max] of [['js',65536],['wasm',2*1024*1024],['program',32768]]){if(nativeByteLength(d[k].value)<1||nativeByteLength(d[k].value)>max)throw Error('Exact generated COBS cold software only');owned[k]=new Uint8Array(d[k].value);}
  return await runGeneratedParadiseCobs(owned,verify?'verify':'export',saved);
 }finally{saved?.baseline.fill(0);saved?.displaced.fill(0);Object.values(owned).forEach(s=>s.fill(0));}
}
export async function generatedParadiseCobsColdFixture(input){return cold(input,false);}
export async function verifyGeneratedParadiseCobsCold(input){return cold(input,true);}
