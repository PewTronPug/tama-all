// Fixed generated Plus Color CPU decoder of an explicitly synthetic waveform.
// Physical carrier, stock IR framing and transmitter are not modeled here.
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const RAM=0x800,BASE=0x00c00400,values=[0xa5,0x3c,0x81,0x6e],EDGE_SHORT=1000n,EDGE_LONG=3000n,HIGH_GAP=1200n,US=20;
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function program(){
 const bytes=new Uint8Array(0x400000),v=new DataView(bytes.buffer),code=[];
 v.setUint32(0,BASE,true);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const branch=(op,target)=>code.push(op|((target-code.length)&255));
 imm(1,0x301900);imm(2,0);st(1,2);
 code.push(0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412);
 imm(1,0x300380);imm(5,RAM);
 const firstWait=BASE+2*(code.length+3);
 for(let n=0;n<values.length;n++){
  imm(6,0);
  for(let bit=0;bit<8;bit++){
   const wait=code.length;ld(1,2);code.push(0x7202);branch(0x1a00,wait); // original GPIO bit5 low
   imm(4,0);
   const low=code.length;ld(1,2);code.push(0x7202);branch(0x1a00,low+5); // high exits count loop
   code.push(0x6014);branch(0x1e00,low); // add r4,1
   code.push(0xc006,0x6904); // cmp r4,400
   const skip=code.length;branch(0x1400,skip+4); // unsigned short pulse -> no bit
   const bitmask=1<<(7-bit);
   code.push(0xc000|((bitmask>>>19)&0x1fff),0xc000|((bitmask>>>6)&0x1fff),0x7400|((bitmask&63)<<4)|6);
  }
  code.push(0x3556); // actual CPU store to guest A0RAM with post-increment
 }
 const terminal=BASE+code.length*2;code.push(0x1e00);
 code.forEach((op,i)=>v.setUint16(0x400+i*2,op,true));return {bytes,terminal,firstWait};
}
function edges(base,pair,corrupt=false){
 let at=base+200n;const schedule=[];
 for(let n=0;n<pair.length;n++)for(let bit=7;bit>=0;bit--){
  let value=(pair[n]>>bit)&1;if(corrupt&&n===0&&bit===7)value^=1;
  schedule.push({at,high:false});at+=value?EDGE_LONG:EDGE_SHORT;schedule.push({at,high:true});at+=HIGH_GAP;
 }
 return schedule;
}
// Fixed generated receiver only. A signed host may supply two groups of
// two diagnostic bytes, not a native transmitter or arbitrary waveform.
export async function openGeneratedPlusColorGpioReceiver(input={}){
 if(!input||Reflect.ownKeys(input).length!==1)throw Error('Only fixed generated Plus Color receiver software accepted.');
 const d=Object.getOwnPropertyDescriptor(input,'binary');
 if(!d||!Object.hasOwn(d,'value')||nativeByteLength(d.value)<1||nativeByteLength(d.value)>1024*1024)throw Error('Invalid generated Plus Color receiver software.');
 return buildReceiver(new Uint8Array(d.value),new WeakMap());
}
async function buildReceiver(binary,lineage,restore=null){
 const {bytes,terminal}=program();let g,firmwareSha256,traceSha256;
 try{
  firmwareSha256=await sha(bytes);traceSha256=await sha(new TextEncoder().encode('synthetic-gpio-width-v1:1000/3000/1200:plus-color-only'));
  g=await openDisposablePlusGpio({binary,firmware:bytes,review:{model:'pluscolor',firmwareSha256,traceSha256},disposableConsent:true});
 }finally{bytes.fill(0);}
 let live=true,started=false,aborted=false,pending=false,completed=restore?.kind==='terminal'?2:0,slices=0;
 const active=()=>{if(!live)throw Error('Generated Plus Color receiver closed.');};
 const diagnose=()=>{
  active();
  if(aborted||pending||g.state()!=='idle')throw Error('Generated Plus Color diagnostic requires quiet nonfailed receiver.');
  const raw=g.capture(),v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),cycles=g.cycles(),pc=v.getUint32(148,true),received=[...raw.subarray(8648,8652)];
  const valid=String.fromCharCode(...raw.subarray(0,4))==='CCP1'&&v.getUint32(8,true)===15&&v.getUint32(16,true)===98064&&v.getUint32(20,true)===0&&v.getUint32(24,true)===0;
  const kind=valid&&completed===0&&cycles===400n&&pc===12583992&&received.every(x=>x===0)?'baseline':
   valid&&completed===2&&pc===terminal&&v.getUint32(80,true)===RAM+values.length?'terminal':'incomplete';
  const exact=kind==='baseline'||kind==='terminal'&&cycles===99200n&&eq(received,values);
  return {raw,kind,exact,pc,cycles:String(cycles),received,nativeCcp1:valid};
 };
 const canonical=()=>{
  const r=diagnose();if(!r.exact||r.kind==='baseline'&&started){r.raw.fill(0);throw Error('Generated Plus Color exact synthetic native byte checkpoint mismatch.');}return r;
 };
 try{
  if(restore)g.restore(restore.raw);else g.tick(US);
  const actual=canonical();try{if(restore?(actual.kind!==restore.kind||!eq(actual.raw,restore.raw)):actual.kind!=='baseline')throw Error('Generated Plus Color baseline/restore mismatch.');}finally{actual.raw.fill(0);}
 }catch(e){g.free();throw e;}
 return Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',profile:'plus-color-synthetic-gpio-width-v1',firmwareSha256,traceSha256,terminal,
  start(){active();if(started||aborted||completed!==0||g.cycles()!==400n||g.state()!=='idle')throw Error('Generated Plus Color requires explicit fresh receiver readiness.');started=true;},
  scheduleGroup(index,bytes){active();if(!started||aborted||pending||index!==completed||completed>=2||nativeByteLength(bytes)!==2||g.state()!=='idle')throw Error('Generated Plus Color requires one ordered two-byte synthetic waveform group.');const owned=new Uint8Array(bytes);try{const expected=values.slice(index*2,index*2+2);if(!eq(owned,expected)&&!(index===0&&eq(owned,[0x25,0x3c])))throw Error('Only fixed generated Plus Color group or designated corrupt diagnostic allowed.');const ok=g.schedule(edges(g.cycles(),owned));if(ok){pending=true;slices=0;}return ok;}finally{owned.fill(0);}},
  tick(us=US){active();if(!pending||aborted||us!==US||++slices>200)throw Error('Generated Plus Color exact bounded 20us pending receive required.');
   g.tick(us);if(g.state()==='discard-required'){pending=false;aborted=true;}else if(g.state()==='idle'){if(g.observed()!==32){aborted=true;pending=false;throw Error('Generated Plus Color incomplete native waveform group.');}pending=false;completed++;}},
  abort(){active();if(aborted||completed===2)return false;if(pending&&!g.abort())return false;pending=false;aborted=true;return true;},
  state(){active();return aborted?'discard-required':g.state();},observed(){active();return g.observed();},cycles(){active();return g.cycles();},frame(){active();return g.frame();},completedGroups(){active();return completed;},
  inspect(){const r=canonical();try{const {raw,...out}=r;return out;}finally{r.raw.fill(0);}},
  inspectDiagnostic(){const r=diagnose();try{const {raw,...out}=r;return out;}finally{r.raw.fill(0);}},
  checkpoint(){const r=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY',kind:r.kind});lineage.set(token,r);return token;},
  releaseCheckpoint(token){const r=lineage.get(token);if(r){r.raw.fill(0);lineage.delete(token);}},
  async rebuild(token){if(live&&(pending||aborted))throw Error('Discard pending or canceled generated receiver before restore.');const r=lineage.get(token);if(!r)throw Error('Unknown, released or different generated Plus Color checkpoint.');const copy=new Uint8Array(r.raw);try{const fresh=await buildReceiver(binary,lineage,{kind:r.kind,raw:copy});if(lineage.get(token)!==r){fresh.free();throw Error('Generated Plus Color checkpoint released during rebuild.');}return fresh;}finally{copy.fill(0);}},
  matchesCheckpoint(token){const r=lineage.get(token);if(!r)throw Error('Unknown, released or different generated Plus Color checkpoint.');const actual=canonical();try{return actual.kind===r.kind&&eq(actual.raw,r.raw);}finally{actual.raw.fill(0);}},
  free(){if(live){live=false;g.free();}}
 });
}
export async function proveGeneratedPlusColorGpioPacket(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated Plus Color software and diagnostic fault accepted.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(!Object.hasOwn(d.binary,'value')||d.fault&&!Object.hasOwn(d.fault,'value'))throw Error('Generated Plus Color diagnostic fields must be plain values.');
 const binary=d.binary.value,fault=d.fault?.value??'none';
 if(!['none','cancel','corrupt','unsampled'].includes(fault)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)throw Error('Invalid generated Plus Color diagnostic.');
 const wasm=new Uint8Array(binary),{bytes,terminal,firstWait}=program(),guests=[],snapshots=[];
 try{
  const firmwareSha256=await sha(bytes),traceSha256=await sha(new TextEncoder().encode('synthetic-gpio-width-v1:1000/3000/1200:plus-color-only'));
  const open=async()=>{const g=await openDisposablePlusGpio({binary:wasm,firmware:bytes,review:{model:'pluscolor',firmwareSha256,traceSha256},disposableConsent:true});guests.push(g);return g;};
  const g=await open();g.tick(US);const start=g.cycles(),baseline=g.capture(),baselineFrame=g.frame();snapshots.push(baseline);
  const baseView=new DataView(baseline.buffer,baseline.byteOffset,baseline.byteLength),baselinePc=baseView.getUint32(148,true);
  if(start!==400n||baselinePc<firstWait||baselinePc>=firstWait+6||baseView.getUint32(8,true)!==15||baseView.getUint32(16,true)!==98064||baseView.getUint32(20,true)!==0||baseView.getUint32(24,true)!==0||!eq([...baseline.subarray(8648,8652)],[0,0,0,0]))throw Error('Generated Plus Color baseline invalid: '+JSON.stringify({baselinePc,firstWait}));
  const rollbackBaseline=async()=>{g.free();const rolled=await open();rolled.restore(baseline);const actual=rolled.capture();snapshots.push(actual);if(!eq(actual,baseline)||!eq(rolled.frame(),baselineFrame)||rolled.cycles()!==start)throw Error('Generated Plus Color rollback mismatch.');};
  const stats=[];
  for(let group=0;group<2;group++){
   const b=g.cycles(),schedule=edges(b,values.slice(group*2,group*2+2),fault==='corrupt'&&group===0);
   if(fault==='unsampled'&&group===0){schedule[0].at=b+1n;schedule[1].at=b+2n;}
   if(!g.schedule(schedule))throw Error('Generated Plus Color waveform refused.');
   let pendingRefused=false;try{g.capture();}catch{pendingRefused=true;}if(!pendingRefused)throw Error('Pending Plus Color admitted checkpoint.');
   if(fault==='cancel'&&group===0){
    g.tick(US);if(g.observed()!==1||g.state()!=='pending')throw Error('Generated cancellation did not reach partial native GPIO state.');
    const at=g.cycles();if(!g.abort()||g.state()!=='discard-required'||g.cycles()!==at)throw Error('Generated Plus Color abort failed.');
    let rejected=false;try{g.capture();}catch{rejected=true;}if(!rejected)throw Error('Canceled native Plus Color admitted checkpoint.');
    await rollbackBaseline();
    return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',fault,refused:true,quarantined:true,partialObserved:1,rollbackExact:true,stockVerified:false,unlocks:false};
   }
   let slices=0;
   while(g.state()==='pending'&&slices<200){g.tick(US);slices++;}
   if(fault==='unsampled'&&group===0){
    if(g.state()!=='discard-required')throw Error('Unsampled native Plus Color edge not quarantined.');
    let refused=false;try{g.capture();}catch{refused=true;}
    if(!refused)throw Error('Unsampled native Plus Color admitted checkpoint.');
    await rollbackBaseline();return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',fault,refused:true,quarantined:true,rollbackExact:true,stockVerified:false,unlocks:false};
   }
   if(g.state()!=='idle'||g.observed()!==32)throw Error('Generated native GPIO edges not fully observed: '+JSON.stringify({group,state:g.state(),observed:g.observed(),cycles:String(g.cycles())}));
   stats.push({edges:g.observed(),slices,cycles:String(g.cycles())});
  }
  const state=g.capture(),frame=g.frame();snapshots.push(state);
  const v=new DataView(state.buffer,state.byteOffset,state.byteLength),actual=[...state.subarray(8648,8652)],pc=v.getUint32(60+88,true);
  const expected=[...values];if(fault==='corrupt')expected[0]^=0x80;
  if(!eq(actual,expected)||v.getUint32(60+5*4,true)!==RAM+values.length||pc!==terminal||v.getUint32(20,true)!==0||v.getUint32(24,true)!==0)throw Error('Generated Plus Color CPU decoded data mismatch: '+JSON.stringify({actual,expected,pc,terminal,r5:v.getUint32(80,true),firstWait,stats}));
  if(fault==='corrupt'){await rollbackBaseline();return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',fault,refused:true,nativeRamMismatch:true,rollbackExact:true,stockVerified:false,unlocks:false};}
  const cycles=g.cycles();g.free();
  const fresh=await open();fresh.restore(state);const restored=fresh.capture();snapshots.push(restored);
  const rolled=await open();rolled.restore(baseline);const recovered=rolled.capture();snapshots.push(recovered);
  const retained=fresh.capture();snapshots.push(retained);
  if(!eq(restored,state)||!eq(retained,state)||!eq(recovered,baseline)||!eq(fresh.frame(),frame)||!eq(rolled.frame(),baselineFrame)||fresh.cycles()!==cycles||rolled.cycles()!==start)throw Error('Generated Plus Color exact native restore mismatch.');
  return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',waveform:'synthetic-width-not-retail-IR',decoded:actual,nativePc:pc,baselinePc,baselineCycles:String(start),terminalCycles:String(cycles),stats,freshExactNativeRestore:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{guests.forEach(g=>g.free());snapshots.forEach(s=>s.fill(0));bytes.fill(0);wasm.fill(0);}
}
