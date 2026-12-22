// Actual generated original Tama-Go 6502 CPU figure presence and SPI ROM reads.
// No stock firmware, real figure dump, retail inventory or Friend Bump.
import {openDisposableTamaGoFigure} from './t7-figure-browser-runtime.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const BASE=0xc000,RAM=0x80,LIVE=36+4098,WRAM=LIVE+64+256;
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function generatedRom(fault){
 const bytes=new Uint8Array(655360).fill(0xea),v=new DataView(bytes.buffer),code=[0x78];
 v.setUint16(0x3ffc,BASE,true);
 const imm=a=>code.push(0xa9,a),write=(a,x)=>{imm(x);code.push(0x8d,a&255,a>>>8);},read=a=>code.push(0xad,a&255,a>>>8),save=a=>code.push(0x85,a);
 write(0x3015,7);write(0x3016,0x10);write(0x3011,0x10);write(0x3012,0);
 const wait=code.length;read(0x3012);code.push(0x29,0x60,0xf0,0);code[code.length-1]=(wait-code.length)&255; // relative branch to native ID poll
 save(RAM);write(0x3012,0x10);read(0x3012);code.push(0x29,0x60);save(RAM+1);
 const spi=(b,store=null)=>{write(0x30b3,b);read(0x30b6);if(store!==null)save(store);};
 read(0x30b7);code.push(0x29,4);save(RAM+2);let at=RAM+3;
 if(fault==='cancel'){
  write(0x3016,0);spi(3);spi(0);spi(0);spi(4);write(0x30b3,0);write(0x3016,0x10);
 }else{
  for(const [addr,n] of [[4,8],[0xff8,16]]){
   write(0x3016,0);spi(3);spi(addr>>>16);spi((addr>>>8)&255);spi(addr&255);
   for(let i=0;i<n;i++)spi(0,at++);write(0x3016,0x10);
  }
  write(0x3012,0);read(0x3012);code.push(0x29,0x60);save(at);
 }
 const terminal=BASE+code.length;code.push(0x4c,terminal&255,terminal>>>8);
 bytes.set(code,0);return {bytes,terminal,idle:BASE+wait};
}
export async function proveGeneratedTamaGoCpuFigure(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','figureType','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated Tama-Go figure software and type accepted.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated Tama-Go diagnostic fields must be plain values.');
 const {binary,figureType,fault}={binary:d.binary.value,figureType:d.figureType?.value??1,fault:d.fault?.value??'none'};
 if(![1,2,3].includes(figureType)||!['none','cancel'].includes(fault)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)throw Error('Invalid fixed generated Tama-Go figure diagnostic.');
 const wasm=new Uint8Array(binary),{bytes,terminal,idle}=generatedRom(fault),media=Uint8Array.from({length:0x2000},(_,i)=>(11+i*29)&255),guests=[],states=[];
 try{
  const review={model:'tamago',figureType,firmwareSha256:await sha(bytes),figureSha256:await sha(media),captureSha256:await sha(new TextEncoder().encode('generated-t7-cpu-figure-v1:'+figureType))};
  const open=async()=>{const g=await openDisposableTamaGoFigure({binary:wasm,firmware:bytes,review,disposableConsent:true});guests.push(g);return g;};
  const capture=async g=>{const state=await g.capture();states.push(state);return state;};
  const pc=s=>new DataView(s.buffer,s.byteOffset,s.byteLength).getUint16(LIVE+44,true);
  const a=await open();a.input(0);a.tick(500);const baseline=await capture(a),lcd=a.frame(),empty=a.revision();
  if(pc(baseline)<idle||pc(baseline)>=idle+7||!eq([...baseline.subarray(WRAM+RAM,WRAM+RAM+28)],new Array(28).fill(0)))throw Error('Generated Tama-Go native baseline not waiting: '+JSON.stringify({pc:pc(baseline),idle}));
  if(!await a.insert(media,empty)||await a.insert(media,a.revision()))throw Error('Generated Tama-Go figure mount/occupied isolation failed.');
  if(a.eject(empty))throw Error('Stale generated Tama-Go figure ejection passed.');
  let mountCapture=false;try{await capture(a);mountCapture=true;}catch{}if(mountCapture)throw Error('Mounted generated Tama-Go admitted checkpoint.');
  a.tick(2000);
  if(fault==='cancel'){
   if(a.eject(a.revision()))throw Error('Incomplete native Tama-Go SPI admitted ejection.');
   let refused=false;try{await capture(a);}catch{refused=true;}if(!refused)throw Error('Incomplete native Tama-Go admitted checkpoint.');
   a.free();const rolled=await open();await rolled.restore(baseline);const restored=await capture(rolled);
   if(!eq(restored,baseline)||!eq(rolled.frame(),lcd))throw Error('Generated Tama-Go cancel rollback mismatch.');
   return {stamp:'SYNTHETIC TEST ONLY',model:'tamago',figureType,fault,refused:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  if(!a.eject(a.revision()))throw Error('Generated Tama-Go native CPU not ready for quiet eject.');
  const state=await capture(a),frame=a.frame(),actual=[...state.subarray(WRAM+RAM,WRAM+RAM+28)],expected=[figureType<<5,0,4,...media.slice(4,12),...media.slice(0xff8,0x1008),figureType<<5];
  if(pc(state)!==terminal||!eq(actual,expected)||!eq(state.subarray(36,LIVE),baseline.subarray(36,LIVE)))throw Error('Generated Tama-Go actual native CPU figure readback mismatch: '+JSON.stringify({pc:pc(state),terminal,actual,expected}));
  a.free();const fresh=await open();await fresh.restore(state);const freshState=await capture(fresh);
  const rolled=await open();await rolled.restore(baseline);const restored=await capture(rolled);const retained=await capture(fresh);
  if(!eq(freshState,state)||!eq(retained,state)||!eq(restored,baseline)||!eq(fresh.frame(),frame)||!eq(rolled.frame(),lcd))throw Error('Generated Tama-Go native fresh exact restore/rollback mismatch.');
  return {stamp:'SYNTHETIC TEST ONLY',model:'tamago',figureType,profile:'T7P1-generated-figure',nativeBaselinePc:pc(baseline),nativeTerminalPc:pc(state),nativeReadback:actual,readBytes:24,baselineSliceUs:500,transferSliceUs:2000,
   exactFreshRestore:true,rollbackExact:true,displacedRetained:true,batteryUnchanged:true,lcdExact:true,stockVerified:false,unlocks:false};
 }finally{guests.forEach(g=>g.free());states.forEach(s=>s.fill(0));wasm.fill(0);bytes.fill(0);media.fill(0);}
}
