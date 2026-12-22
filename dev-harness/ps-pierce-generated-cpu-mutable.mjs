// Actual S1C33 CPU program/erase on fixed *volatile generated* chip only.
// Not the read-only stock operator, no external card, ROM or owner-usage data.
import {nativeByteLength} from './native-byte-length.mjs';
const PIN='19c7c6bcd1b64388d255b74a82dcf5c79b879e2dbc7ca4c376fb52eca6d1997a';
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const EXPECTED=[0,173,82,81,2,1,1,0,0,2,81,1,0,0,1,1,0,255,255,67];
export async function proveGeneratedPsMutableCpu(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated P’s mutable CPU diagnostic.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated mutable P’s values only.');
 const binary=d.binary.value,fault=d.fault?.value??'none';
 if(!['none','cancel','no-wel'].includes(fault)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)throw Error('Invalid generated-only mutable P’s diagnostic.');
 const owned=new Uint8Array(binary),guests=new Set(),snapshots=[];
 const need=(ok,msg)=>{if(!ok)throw Error(msg);};
 const v=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
 const close=e=>{if(guests.has(e)){guests.delete(e);new Uint8Array(e.memory.buffer).fill(0);}};
 try{
  need(await sha(owned)===PIN,'Wrong generated mutable P’s CPU runtime pin.');
  const mod=await WebAssembly.compile(owned),exports=WebAssembly.Module.exports(mod);
  need(!WebAssembly.Module.imports(mod).length&&exports.every(x=>x.name==='memory'||x.name==='_initialize'||x.name.startsWith('ps_mut_cpu_')),'Unexpected generated P’s CPU ABI/direct SIO route.');
  async function open(){const {exports:e}=await WebAssembly.instantiate(mod);guests.add(e);e._initialize();need(e.ps_mut_cpu_open(fault==='no-wel'?2:0)===1,'Fixed mutable generated P’s CPU boot refused.');return e;}
  function snap(e){const n=e.ps_mut_cpu_save(),p=e.ps_mut_cpu_blob();need(n===98128&&p,'Detached generated P’s native checkpoint refused.');
   const raw=v(e,p,n).slice(),lcd=v(e,e.ps_mut_cpu_frame(),65536).slice(),h=new DataView(raw.buffer);
   need(String.fromCharCode(...raw.subarray(0,4))==='CCP1'&&h.getUint32(8,true)===13&&h.getUint32(20,true)===0&&h.getUint32(24,true)===0,'Native generated P’s internal NOR changed.');
   const q={raw,lcd,cycles:String(e.ps_mut_cpu_cycles()),pc:e.ps_mut_cpu_pc(),data:[...raw.subarray(8648,8668)]};snapshots.push(q);return q;}
  async function fresh(s){const e=await open(),p=e.ps_mut_cpu_blob();need(p,'Fresh generated checkpoint slot missing.');v(e,p,s.raw.length).set(s.raw);need(e.ps_mut_cpu_restore(s.raw.length)===1,'Generated P’s native restore refused.');
   const q=snap(e);need(eq(q.raw,s.raw)&&eq(q.lcd,s.lcd)&&q.cycles===s.cycles&&q.pc===s.pc,'Fresh generated native CPU/LCD/CCP1 differ.');return e;}
  const e=await open();
  need(e.ps_mut_cpu_tick(20)===1,'Native generated P’s CPU init failed.');const baseline=snap(e);
  need(baseline.cycles==='368'&&baseline.pc===33555526&&baseline.data.every(x=>x===0),'Native baseline not quiet.');
  need(e.ps_mut_cpu_attach()===1&&!e.ps_mut_cpu_attach()&&e.ps_mut_cpu_media_matches(0)===1&&!e.ps_mut_cpu_save(),'Generated native mutable chip admission failed.');
  const tick=n=>{for(let i=0;i<n;i++)need(e.ps_mut_cpu_tick(20)===1,'Native generated mutable P’s CPU stopped.');};
  e.ps_mut_cpu_keys(1);
  if(fault==='no-wel'){
   need(e.ps_mut_cpu_tick(20)===0&&(e.ps_mut_cpu_flags()&4)!==0&&e.ps_mut_cpu_media_matches(0)===1&&!e.ps_mut_cpu_save()&&!e.ps_mut_cpu_detach(),'Native program without WEL was not quarantined.');
   close(e);const rolled=await fresh(baseline);close(rolled);
   return {model:'ps',stamp:'SYNTHETIC TEST ONLY',fault,refused:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  tick(5);
  need(e.ps_mut_cpu_flags()===9&&e.ps_mut_cpu_media_matches(0)===1&&!e.ps_mut_cpu_save(),'Actual CPU program busy not witnessed; card must remain unchanged.');
  if(fault==='cancel'){
   need(!e.ps_mut_cpu_detach()&&!e.ps_mut_cpu_save()&&e.ps_mut_cpu_media_matches(0)===1,'Busy generated card cancel mutated media or admitted snapshot.');
   close(e);const rolled=await fresh(baseline);close(rolled);
   return {model:'ps',stamp:'SYNTHETIC TEST ONLY',fault,refused:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  const stage=(advance,ticks)=>{
   e.ps_mut_cpu_keys(0);tick(1);
   need(e.ps_mut_cpu_advance(advance)===1,'Synthetic component clock refused at native CS-high gate.');
   e.ps_mut_cpu_keys(1);tick(ticks);
  };
  stage(1,1);need(e.ps_mut_cpu_flags()===9&&e.ps_mut_cpu_media_matches(0)===1,'Partial synthetic program changed media or WIP.');
  stage(1,5);need(e.ps_mut_cpu_flags()===9&&e.ps_mut_cpu_media_matches(1)===1,'Native CPU page-wrap program did not clear exact generated bits.');
  stage(2,5);need(e.ps_mut_cpu_flags()===9&&e.ps_mut_cpu_media_matches(1)===1,'Native 0→1 reprogram changed generated NOR or erase not pending.');
  stage(3,1);need(e.ps_mut_cpu_flags()===9&&e.ps_mut_cpu_media_matches(1)===1,'Partial generated erase mutated media.');
  stage(1,5);e.ps_mut_cpu_keys(0);tick(1);
  need(e.ps_mut_cpu_pc()===e.ps_mut_cpu_terminal()&&e.ps_mut_cpu_flags()===1&&e.ps_mut_cpu_media_matches(2)===1,'Native CPU generated erase/terminal boundary differs.');
  need(e.ps_mut_cpu_detach()===1&&e.ps_mut_cpu_media_matches(2)===1,'Generated volatile card did not retain same in-instance media on quiet eject.');
  const end=snap(e);need(eq(end.data,EXPECTED)&&end.cycles==='10690'&&end.pc===33556794,'Actual native CPU readback/terminal mismatch '+JSON.stringify(end.data));
  // Same generated card reseat retains its volatile medium; clean detach.
  need(e.ps_mut_cpu_attach()===1&&e.ps_mut_cpu_media_matches(2)===1&&e.ps_mut_cpu_detach()===1,'Generated volatile same-card reseat data changed.');
  close(e);const restored=await fresh(end),rolled=await fresh(baseline),retained=snap(restored);
  need(eq(retained.raw,end.raw)&&eq(retained.lcd,end.lcd)&&rolled.ps_mut_cpu_attach()===1&&rolled.ps_mut_cpu_media_matches(0)===1&&rolled.ps_mut_cpu_detach()===1,'Native guest rollback or fresh generated-card isolation mismatch.');
  close(restored);close(rolled);
  return {model:'ps',stamp:'SYNTHETIC TEST ONLY',fault,actualCpuProgramErase:true,nativeReadback:end.data,baselineCycles:baseline.cycles,terminalCycles:end.cycles,terminalPC:end.pc,
   pageWrapExact:true,programBitsOnlyClear:true,eraseSectorExact:true,adjacentSectorUnchanged:true,volatileSameInstanceReseat:true,freshMediaIsolated:true,
   internalNorUnchanged:true,exactFreshRestore:true,lcdExact:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{for(const e of guests)close(e);for(const p of snapshots){p.raw.fill(0);p.lcd.fill(0);}owned.fill(0);}
}
