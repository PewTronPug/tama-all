// Actual native u'nSP generated CPU on isolated fixed volatile Smart card.
// No stock firmware/media, active-pet data or usage/ownership manipulation.
import {nativeByteLength} from './native-byte-length.mjs';
import {instantiateSmartCardLab} from './smart-card-browser-runtime.mjs';
const PIN='290ab5eea21a84793f8c97f7541eb0e3024c49cd942f9c880c9d93f6f451887f',SIZE=16*1024*1024;
const EXPECTED=[0,255,255,255,255,2,0,60,165,48,5,0,255,5,255];
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function words(raw){const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 if(d.getUint32(0,true)!==0x31544352||d.getUint32(24,true)!==0x32545353)throw Error('Generated Smart native RTC/SST2 format mismatch.');
 return Array.from({length:15},(_,i)=>d.getUint16(32+(0x800+i)*2,true));}
export async function proveGeneratedSmartMutableCpu(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated Smart mutable CPU diagnostic.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated mutable Smart values only.');
 const binary=d.binary.value,fault=d.fault?.value??'none';
 if(!['none','cancel'].includes(fault)||nativeByteLength(binary)<1||nativeByteLength(binary)>2*1024*1024)throw Error('Invalid generated-only mutable Smart diagnostic.');
 const wasm=new Uint8Array(binary),guests=new Set(),snapshots=[];
 const need=(x,msg)=>{if(!x)throw Error(msg);};
 const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
 const close=e=>{if(guests.has(e)){guests.delete(e);try{e.smart_mut_cpu_discard();}finally{new Uint8Array(e.memory.buffer).fill(0);}}};
 try{
  need(await sha(wasm)===PIN,'Wrong fixed generated Smart mutable CPU pin.');
  const mod=await WebAssembly.compile(wasm);
  need(WebAssembly.Module.exports(mod).every(x=>x.name==='memory'||x.name==='_initialize'||x.name.startsWith('smart_mut_cpu_')),'Unexpected Smart mutable CPU ABI or raw firmware/media input.');
  async function open(){const {exports:e}=await instantiateSmartCardLab(mod);guests.add(e);need(e.smart_mut_cpu_open(fault==='cancel'?1:0)===1,'Generated Smart CPU open refused.');return e;}
  function snap(e){
   const n=e.smart_mut_cpu_rtc(),at=e.smart_mut_cpu_nor();need(n&&at,'Quiet detached Smart native RTC/NOR checkpoint refused.');
   const rtc=view(e,e.smart_mut_cpu_rtc_slot(),n).slice(),nor=view(e,at,SIZE).slice(),p=e.smart_mut_cpu_frame();
   const q={rtc,nor,lcd:p?view(e,p,32768).slice():null,cycles:String(e.smart_mut_cpu_cycles())};snapshots.push(q);return q;
  }
  async function fresh(s){const e=await open();view(e,e.smart_mut_cpu_rtc_slot(),s.rtc.length).set(s.rtc);
   need(e.smart_mut_cpu_restore(s.rtc.length)===1,'Native generated Smart restore refused.');
   const q=snap(e);need(eq(q.rtc,s.rtc)&&eq(q.nor,s.nor)&&q.cycles===s.cycles&&Boolean(q.lcd)===Boolean(s.lcd)&&(!q.lcd||eq(q.lcd,s.lcd))&&e.smart_mut_cpu_flags()===0&&!e.smart_mut_cpu_mount(e.smart_mut_cpu_revision()),'Fresh Smart native RTC/NOR or restore slot guard differs.');return e;}
  const e=await open();need(e.smart_mut_cpu_run(100)===1&&e.smart_mut_cpu_flags()===0,'Native CPU did not initialize released CS.');
  const base=snap(e),rev=e.smart_mut_cpu_nor_revision();
  need(base.cycles==='12023'&&words(base.rtc).every(x=>x===0),'Generated Smart native baseline differs.');
  need(!e.smart_mut_cpu_mount(e.smart_mut_cpu_revision()+1)&&e.smart_mut_cpu_mount(e.smart_mut_cpu_revision())===1&&!e.smart_mut_cpu_mount(e.smart_mut_cpu_revision())&&e.smart_mut_cpu_media_matches(0)===1&&!e.smart_mut_cpu_rtc()&&!e.smart_mut_cpu_nor(),'Generated Smart slot admission/occupied/snapshot guard mismatch.');
  e.smart_mut_cpu_keys(16);need(e.smart_mut_cpu_run(100)===1,'Generated Smart native CPU card run failed.');
  if(fault==='cancel'){
   need((e.smart_mut_cpu_flags()&7)===7&&e.smart_mut_cpu_writes()===0&&e.smart_mut_cpu_media_matches(0)===1&&!e.smart_mut_cpu_eject(e.smart_mut_cpu_revision())&&!e.smart_mut_cpu_rtc()&&!e.smart_mut_cpu_nor()&&e.smart_mut_cpu_nor_revision()===rev&&!e.smart_mut_cpu_nor_phase(),'Pending original CPU CS/FIFO cancel was not quarantined.');
   close(e);const rolled=await fresh(base);close(rolled);
   return {model:'smart',stamp:'SYNTHETIC TEST ONLY',fault,refused:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  e.smart_mut_cpu_keys(0);need(e.smart_mut_cpu_run(100)===1,'Generated Smart release failed.');
  const reads=e.smart_mut_cpu_reads(),writes=e.smart_mut_cpu_writes();
  need(e.smart_mut_cpu_flags()===1&&reads===11&&writes===5&&e.smart_mut_cpu_media_matches(1)===1&&e.smart_mut_cpu_nor_revision()===rev&&!e.smart_mut_cpu_nor_phase(),'Actual CPU media/NOR counters mismatch.');
  need(!e.smart_mut_cpu_eject(e.smart_mut_cpu_revision()-1)&&e.smart_mut_cpu_eject(e.smart_mut_cpu_revision())===1&&e.smart_mut_cpu_media_matches(2)===1&&!e.smart_mut_cpu_mount(e.smart_mut_cpu_revision()),'Native generated card clean eject/wipe or remount guard failed.');
  const end=snap(e),actual=words(end.rtc);need(eq(actual,EXPECTED)&&eq(end.nor,base.nor)&&end.cycles==='36027','Actual Smart CPU native readback or full NOR differs.');
  close(e);const reload=await fresh(end),rolled=await fresh(base),retained=snap(reload);
  need(eq(retained.rtc,end.rtc)&&eq(retained.nor,end.nor),'Native displaced RTC/NOR changed during rollback.');
  close(reload);close(rolled);
  const independent=await open();need(independent.smart_mut_cpu_run(100)===1&&independent.smart_mut_cpu_mount(independent.smart_mut_cpu_revision())===1&&independent.smart_mut_cpu_media_matches(0)===1,'Independent generated card inherited previous changes.');
  return {model:'smart',stamp:'SYNTHETIC TEST ONLY',fault,actualCpuProgramErase:true,nativeReadback:actual,reads,writes,baselineCycles:base.cycles,terminalCycles:end.cycles,
   noWelIgnored:true,programBitsOnlyClear:true,eraseSectorExact:true,adjacentSectorUnchanged:true,mediaWipedAfterEject:true,freshMediaIsolated:true,internalNorUnchanged:true,
   exactFreshRestore:true,rollbackExact:true,displacedRetained:true,lcdCompared:Boolean(base.lcd&&end.lcd),stockVerified:false,unlocks:false};
 }finally{for(const e of guests)close(e);for(const s of snapshots){s.rtc.fill(0);s.nor.fill(0);s.lcd?.fill(0);}wasm.fill(0);}
}
