// SYNTHETIC TEST ONLY. Actual Plus Color native GPIO -> CPU validation
// -> explicit approval -> original native RAM-executed NOR. Pulse widths
// are fixed diagnostic inputs, not retail IR framing or a native TX.
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const RAM=0x800,BASE=0x00c00400,SLOT=0x3d0000,LEN=16,US=20;
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function fixedRecord(){
 const b=Uint8Array.of(0x50,0x43,0x44,0x31,0x10,0,0x82,0xe7,0x19,0xb0,0x6d,0x2f,0xa5,0x3c,0,0);
 new DataView(b.buffer).setUint16(14,b.subarray(0,14).reduce((s,x)=>s+x,0));return b;
}
function program(reference){
 const bytes=new Uint8Array(0x400000),v=new DataView(bytes.buffer),code=[];
 v.setUint32(0,BASE,true);bytes.fill(255,SLOT,SLOT+8192);bytes.set(reference,0x2000);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const branch=(op,target)=>{const delta=target-code.length;if(delta<-128||delta>127)throw Error('Generated GPIO branch range');code.push(op|(delta&255));};
 const patch=(at,to,op)=>{const delta=to-at;if(delta<-128||delta>127)throw Error('Generated GPIO patch range');code[at]=op|(delta&255);};
 // Original CPU clock and native RTC initialization, copied from previous
 // separately verified native Plus Color GPIO generated receiver.
 imm(1,0x301900);imm(2,0);st(1,2);
 code.push(0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412);
 imm(1,0x300380);imm(5,RAM);
 const firstWait=BASE+2*(code.length+3);
 for(let n=0;n<LEN;n++){
  imm(6,0);
  for(let bit=0;bit<8;bit++){
   const wait=code.length;ld(1,2);code.push(0x7202);branch(0x1a00,wait); // native bit5 low
   imm(4,0);
   const low=code.length;ld(1,2);code.push(0x7202);branch(0x1a00,low+5);
   code.push(0x6014);branch(0x1e00,low);
   code.push(0xc006,0x6904); // native low-count compare400
   const skip=code.length;branch(0x1400,skip+4);
   const b=1<<(7-bit);code.push(0xc000|((b>>>19)&0x1fff),0xc000|((b>>>6)&0x1fff),0x7400|((b&63)<<4)|6);
  }
  code.push(0x3556); // postincrement native SRAM write
 }
 // The native guest independently checks the additive checksum, then
 // compares the full generated reference, all before any NOR operation.
 imm(1,RAM);imm(7,0);imm(8,LEN-2);const sum=code.length;
 code.push(0x2516,0x2267,0x6418);branch(0x1a00,sum);
 code.push(0x2516,0x2e68,0x8c88,0x2516,0x2268,0x2e7c,0x2e8b,0x2a87);const badSum=code.length;code.push(0);
 imm(1,RAM);imm(3,0x00c02000);imm(8,LEN);
 const verify=code.length;code.push(0x2516,0x2537,0x2a76);const badExact=code.length;code.push(0);code.push(0x6418);branch(0x1a00,verify);
 const go=code.length;code.push(0);
 const rejectSum=code.length;imm(10,0xe1);const rejectSumPc=BASE+code.length*2;code.push(0x1e00);
 const rejectExact=code.length;imm(10,0xe3);const rejectExactPc=BASE+code.length*2;code.push(0x1e00);
 const accepted=code.length;patch(badSum,rejectSum,0x1a00);patch(badExact,rejectExact,0x1a00);patch(go,accepted,0x1e00);
 // Copy native NOR routine to SRAM, wait explicit native B button.
 imm(1,0x00c02400);imm(5,0x1000);const countPatch=code.length;imm(8,0);
 const copy=code.length;code.push(0x2516,0x3556,0x6418);branch(0x1a00,copy);
 imm(10,0xa1);imm(1,0x300380);const wait=code.length;ld(1,2);code.push(0x7022);branch(0x1a00,wait);
 imm(1,0x1000);code.push(0x0681);const boot=code.slice();code.length=0;
 // Actual native NOR writes from actual received SRAM, no flash fetch
 // or reference reads while flash is busy. Disjoint CPU readback SRAM.
 imm(1,RAM);imm(3,0x00c00000+SLOT);imm(4,0x00c00aaa);imm(7,0x00c00554);imm(5,0xa00);imm(8,LEN);
 const loop=code.length;code.push(0x2516);imm(2,0xaa);st(4,2);imm(2,0x55);st(7,2);imm(2,0xa0);st(4,2);st(3,6);
 ld(3,2);ld(3,2);ld(3,2);code.push(0x2536,0x3556,0x6418);
 // Native transaction stops at an explicit halfway byte boundary. This
 // permits a real partial-overlay diagnostic without reading busy flash
 // or preserving an active partial state. Continue only on native C.
 code.push(0x6888);const skipPause=code.length;code.push(0);
 imm(10,0xb1);imm(9,0x300380);const halfWait=code.length;ld(9,2);code.push(0x7042);branch(0x1a00,halfWait);
 patch(skipPause,code.length,0x1a00);code.push(0x6808);branch(0x1a00,loop);
 imm(10,0xa2);const terminal=0x1000+code.length*2;code.push(0x1e00);const routine=code.slice();
 code.length=0;imm(8,routine.length*2);boot.splice(countPatch,3,...code);
 if(0x400+boot.length*2>=0x2000)throw Error('Generated Plus Color code overlaps reference');
 boot.forEach((op,i)=>v.setUint16(0x400+2*i,op,true));routine.forEach((op,i)=>v.setUint16(0x2400+2*i,op,true));
 return {bytes,terminal,halfWaitPc:0x1000+halfWait*2,firstWait,waitPc:BASE+wait*2,rejectSumPc,rejectExactPc};
}
function edges(base,pair){
 let at=base+200n;const list=[];
 for(const n of pair)for(let bit=7;bit>=0;bit--){list.push({at,high:false});at+=(n>>bit)&1?3000n:1000n;list.push({at,high:true});at+=1200n;}
 return list;
}
async function run(input={},mode="receipt",saved=null){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated Plus Color GPIO NOR software/fault.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated plain software/fault values.');
 const binary=d.binary.value,fault=d.fault?.value??'none';
 if(nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024||!['none','corrupt','body','cancel','truncated','unsampled','cancel-validated','cancel-program'].includes(fault))throw Error('Invalid fixed generated GPIO NOR diagnostic.');
 if(mode!=='receipt'&&fault!=='none')throw Error('Exact positive generated cold fixture only.');
 const wasm=new Uint8Array(binary),reference=fixedRecord(),{bytes,terminal,halfWaitPc,firstWait,waitPc,rejectSumPc,rejectExactPc}=program(reference),payload=reference.slice(),guests=[],snapshots=[];
 if(fault==='corrupt'||fault==='body')payload[6]^=0x80;
 if(fault==='body')new DataView(payload.buffer).setUint16(14,payload.subarray(0,14).reduce((s,x)=>s+x,0));
 const need=(v,msg)=>{if(!v)throw Error('Generated native Plus Color GPIO NOR: '+msg);};
 try{
  const firmwareSha256=await sha(bytes),traceSha256=await sha(new TextEncoder().encode('synthetic-gpio-width-nor-v1:1000/3000/1200:plus-color-only'));
  need(firmwareSha256==='be661dd66ce6783ddf07713c6f68f86bfc870f062853a2a6f31d947dcb039bdf'&&traceSha256==='56ecaec5cb4e99c21a086e6d97735fb9897c78d1a12159c6d7b2f4bb01e34b28','fixed generated ROM/trace identity mismatch');
  const open=async()=>{const g=await openDisposablePlusGpio({binary:wasm,firmware:bytes,review:{model:'pluscolor',firmwareSha256,traceSha256},disposableConsent:true});guests.push(g);return g;};
  function snap(g){
   const raw=g.capture(),v=new DataView(raw.buffer),frame=g.frame(),start=60+v.getUint32(16,true),dirty=v.getUint32(24,true),overlay=dirty?raw.slice(start+4,start+8196):null;
   need(String.fromCharCode(...raw.subarray(0,4))==='CCP1'&&v.getUint32(8,true)===15&&v.getUint32(12,true)===0x400000&&v.getUint32(16,true)===98064&&v.getUint32(20,true)===0&&(dirty===0||dirty===1),'native 4MiB CCP1 family/overlay mismatch');
   const ovl=60+6472;need(v.getUint32(ovl+64,true)===dirty&&Array.from({length:8},(_,i)=>v.getUint32(ovl+4*i,true)).every((x,i)=>x===(dirty===1&&i===0?SLOT:0xffffffff))&&(!dirty||v.getUint32(start,true)===0),'native CCP1 absolute overlay base mismatch');
   const s={raw,frame,dirty,overlay,digest:raw.slice(28,60),pc:v.getUint32(148,true),marker:v.getUint32(100,true),nativeSum:v.getUint32(108,true),receivedChecksum:v.getUint32(104,true),rx:raw.slice(8648,8648+LEN),readback:raw.slice(8648+0x200,8648+0x200+LEN),cycles:String(g.cycles())};
   snapshots.push(s);return s;
  }
  const same=(a,b)=>eq(a.raw,b.raw)&&eq(a.frame,b.frame)&&a.cycles===b.cycles;
  async function fresh(s){const g=await open();g.restore(s.raw);need(same(snap(g),s),'native fresh CCP1/LCD mismatch');return g;}
  const g=await open();g.tick(US);const base=snap(g);
  need(base.cycles==='400'&&base.pc>=firstWait&&base.pc<firstWait+6&&!base.dirty&&base.rx.every(x=>x===0)&&base.readback.every(x=>x===0),'native baseline not quiet');
  const rollback=async()=>{g.free();const r=await fresh(base);r.free();};
  const groups=[];
  for(let group=0;group<(fault==='truncated'?7:8);group++){
   const b=g.cycles(),schedule=edges(b,payload.subarray(group*2,group*2+2));
   if(fault==='unsampled'&&group===0){schedule[0].at=b+1n;schedule[1].at=b+2n;}
   need(g.schedule(schedule),'generated waveform schedule refused');
   let refused=false;try{g.capture();}catch{refused=true;}need(refused,'native pending snapshot admitted');
   if(fault==='cancel'&&group===0){
    g.tick(US);need(g.observed()===1&&g.state()==='pending'&&g.abort()&&g.state()==='discard-required','actual pending cancel not quarantined');
    refused=false;try{g.capture();}catch{refused=true;}need(refused,'canceled snapshot admitted');
    await rollback();return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',fault,refused:true,quarantined:true,partialObserved:1,nativeProgramNotAdmitted:true,rollbackExact:true,stockVerified:false,unlocks:false};
   }
   let slices=0;while(g.state()==='pending'&&slices<200){g.tick(US);slices++;}
   if(fault==='unsampled'&&group===0){
    need(g.state()==='discard-required','unsampled native GPIO not quarantined');await rollback();return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',fault,refused:true,quarantined:true,nativeProgramNotAdmitted:true,rollbackExact:true,stockVerified:false,unlocks:false};
   }
   need(g.state()==='idle'&&g.observed()===32,'actual native GPIO incomplete group');
   groups.push({edges:32,slices,cycles:String(g.cycles())});
  }
  if(fault==='truncated'){
   const s=snap(g);need(!s.dirty&&eq(s.rx.subarray(0,14),payload.subarray(0,14))&&s.rx.subarray(14).every(x=>x===0)&&s.marker===0,'actual truncated native record mismatch');
   await rollback();return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',fault,refused:true,nativeBytesReceived:14,nativeProgramNotAdmitted:true,norUnchanged:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  const expected=fault==='corrupt'?0xe1:fault==='body'?0xe3:0xa1;
  let pre=null;for(let i=0;i<100;i++){const s=snap(g);if(s.marker===expected&&(expected===0xa1?s.pc>=waitPc&&s.pc<waitPc+6:s.pc===(expected===0xe1?rejectSumPc:rejectExactPc))){pre=s;break;}g.tick(US);}
  need(pre,'native checksum/record validation not reached');
  need(!pre.dirty&&eq(pre.rx,payload)&&pre.readback.every(x=>x===0)&&eq(pre.digest,base.digest),'actual native validation changed NOR');
  need(pre.nativeSum===payload.subarray(0,LEN-2).reduce((s,x)=>s+x,0)&&pre.receivedChecksum===new DataView(payload.buffer).getUint16(LEN-2),'actual native checksum registers mismatch');
  const common={stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',format:'CCP1',fault,waveform:'synthetic-width-not-retail-IR',actualGuestCpu:true,nativeBytesReceived:LEN,nativeRecordSha256:await sha(pre.rx),firmwareSha256,groups,actualNativeChecksum:pre.nativeSum,receivedChecksum:pre.receivedChecksum,nativeValidationMarker:pre.marker,nativeValidationPC:pre.pc,nativeValidationCycles:pre.cycles,norUnchangedBeforeApproval:true,stockVerified:false,unlocks:false};
  if(expected!==0xa1||fault==='cancel-validated'){
   await rollback();const d=await fresh(pre);d.free();return {...common,acceptedDiagnostic:false,nativeProgrammedBytes:0,norUnchanged:true,rollbackExact:true,displacedRetained:true};
  }
  g.input(2);let end=null,partial=null,busyBlocked=0,resumed=false,pendingRelease=false,halfway=null;
  for(let i=0;i<2000;i++){
   g.tick(1);if(!i||pendingRelease){g.input(0);pendingRelease=false;}
   let s;try{s=snap(g);}catch(err){if(!/No native checkpoint/.test(err.message))throw err;busyBlocked++;continue;}
   if(s.marker===0xa2&&s.pc===terminal){end=s;break;}
   if(s.marker===0xb1&&s.pc>=halfWaitPc&&s.pc<halfWaitPc+6&&!resumed){
    need(s.dirty===1&&s.overlay&&eq(s.overlay.subarray(0,8),reference.subarray(0,8))&&s.overlay.subarray(8).every(x=>x===255)&&eq(s.readback.subarray(0,8),reference.subarray(0,8))&&s.readback.subarray(8).every(x=>x===0),'actual native partial checkpoint bytes differ');
    halfway=s.cycles;
    if(fault==='cancel-program'){partial={n:8,cycles:s.cycles};break;}
    resumed=true;g.input(4);pendingRelease=true;
   }
  }
  if(fault==='cancel-program'){need(partial&&!end,'actual partial native NOR unavailable');await rollback();return {...common,acceptedDiagnostic:false,partialChangedBytes:partial.n,partialCycles:partial.cycles,busyBlocked,norUnchangedAfterRollback:true,rollbackExact:true};}
  need(end&&end.dirty===1&&eq(end.overlay.subarray(0,LEN),reference)&&end.overlay.subarray(LEN).every(x=>x===255)&&eq(end.readback,reference)&&eq(end.digest,base.digest),'actual native NOR readback/overlay mismatch '+JSON.stringify(end&&{pc:end.pc,cycles:end.cycles,dirty:end.dirty,readback:[...end.readback],overlay:[...end.overlay?.subarray(0,LEN)??[]]}));
  g.free();const displaced=await fresh(end),rolled=await fresh(base);need(same(snap(displaced),end),'native displaced state changed');displaced.free();rolled.free();
  const receipt={...common,acceptedDiagnostic:true,nativeProgrammedBytes:LEN,nativeReadbackBytes:LEN,nativeReadbackSha256:await sha(end.readback),nativeOverlayOffset:SLOT,nativeOverlayKind:'live-overlay-not-committed',terminalCycles:end.cycles,terminalPC:end.pc,busyBlocked,halfwayCycles:halfway,freshNativeExact:true,rollbackExact:true,displacedRetained:true};
  if(mode==='export')return {receipt,baseline:base.raw.slice(),displaced:end.raw.slice()};
  if(mode==='verify'){
   need(eq(saved.baseline,base.raw)&&eq(saved.displaced,end.raw),'Exact generated cold checkpoints only');
   const coldBase=await fresh({...base,raw:saved.baseline}),coldEnd=await fresh({...end,raw:saved.displaced});coldBase.free();coldEnd.free();
   return {stamp:'SYNTHETIC TEST ONLY',model:'pluscolor',format:'CCP1',coldBaseline:true,coldDisplaced:true,baselineSha256:await sha(saved.baseline),displacedSha256:await sha(saved.displaced),stockVerified:false,unlocks:false};
  }
  return receipt;
 }finally{guests.forEach(g=>g.free());snapshots.forEach(s=>{s.raw.fill(0);s.frame.fill(0);s.overlay?.fill(0);s.digest.fill(0);s.rx.fill(0);s.readback.fill(0);});bytes.fill(0);wasm.fill(0);reference.fill(0);payload.fill(0);}
}

export function proveGeneratedPlusColorGpioNor(input){return run(input);}
export function generatedPlusColorGpioNorColdFixture(input){return run(input,'export');}
export async function verifyGeneratedPlusColorGpioNorCold(input){
 if(!input||Reflect.ownKeys(input).length!==2||!['binary','saved'].every(k=>Object.hasOwn(input,k)))throw Error('Exact generated cold checkpoints only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Exact generated cold checkpoints only');
 const saved=d.saved.value;if(!saved||Reflect.ownKeys(saved).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(saved,k)))throw Error('Exact generated cold checkpoints only');
 const s=Object.getOwnPropertyDescriptors(saved);if(Object.values(s).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)<64||nativeByteLength(x.value)>200000))throw Error('Exact generated cold checkpoints only');
 const fixed={baseline:new Uint8Array(s.baseline.value),displaced:new Uint8Array(s.displaced.value)};
 try{return await run({binary:d.binary.value},'verify',fixed);}finally{fixed.baseline.fill(0);fixed.displaced.fill(0);}
}
