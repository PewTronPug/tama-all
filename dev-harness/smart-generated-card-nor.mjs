// SYNTHETIC TEST ONLY: actual original u'nSP card reads -> CPU validation
// -> native clean eject -> separate internal NOR program. No stock ROM,
// card header/usage/ownership, Station drop or active-pet replacement.
import {nativeByteLength} from './native-byte-length.mjs';
import {instantiateSmartCardLab} from './smart-card-browser-runtime.mjs';
const PIN='edce2ce8a371ff0827bcc720cd86f347a594311864cd2414c981df3c04893950',SIZE=0x1000000,SCRATCH=0x6000,LEN=16;
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function record(mode=0){
 const bytes=Uint8Array.of(0x53,0x4d,0x44,0x31,0x10,0,0x7a,0x91,0x42,0xc5,0x36,0x68,0xaa,0x5c,0,0),v=new DataView(bytes.buffer);
 v.setUint16(14,bytes.subarray(0,14).reduce((s,x)=>s+x,0));
 if(mode===1||mode===2)bytes[6]^=0x80;
 if(mode===2)v.setUint16(14,bytes.subarray(0,14).reduce((s,x)=>s+x,0));
 return bytes;
}
function stateWords(raw,at,count){
 const v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 if(v.getUint32(0,true)!==0x31544352||v.getUint32(24,true)!==0x32545353)throw Error('Generated Smart native RTC/SST2 format mismatch');
 return Array.from({length:count},(_,i)=>v.getUint16(32+(at+i)*2,true));
}
async function run(input={},kind='receipt',saved=null){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated Smart card NOR software/fault.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated Smart card NOR plain values only.');
 const binary=d.binary.value,fault=d.fault?.value??'none';
 if(nativeByteLength(binary)<1||nativeByteLength(binary)>2*1024*1024||!['none','checksum','body','cancel-read','cancel-validated','cancel-halfway','cancel-busy','forbidden-card-write','second-read-mismatch'].includes(fault))throw Error('Invalid fixed generated Smart card NOR diagnostic.');
 if(kind!=='receipt'&&fault!=='none')throw Error('Exact positive generated cold fixture only.');
 const mode=fault==='checksum'?1:fault==='body'?2:fault==='cancel-read'?3:fault==='cancel-busy'?4:fault==='forbidden-card-write'?5:fault==='second-read-mismatch'?6:0,wasm=new Uint8Array(binary),bytes=record(mode),good=record(),guests=new Set(),snapshots=[];
 const need=(x,msg)=>{if(!x)throw Error('Generated native Smart card NOR: '+msg);};
 const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
 const call=(e,name,...args)=>e['smart_card_nor_'+name](...args);
 const close=e=>{if(guests.delete(e)){try{call(e,'discard');}finally{new Uint8Array(e.memory.buffer).fill(0);}}};
 const same=(a,b)=>eq(a.rtc,b.rtc)&&eq(a.nor,b.nor)&&a.cycles===b.cycles&&Boolean(a.lcd)===Boolean(b.lcd)&&(!a.lcd||eq(a.lcd,b.lcd));
 function correctNor(before,after,n){
  return eq(before.nor.subarray(0,SCRATCH),after.nor.subarray(0,SCRATCH))&&eq(after.nor.subarray(SCRATCH,SCRATCH+n),good.subarray(0,n))&&eq(before.nor.subarray(SCRATCH+n),after.nor.subarray(SCRATCH+n));
 }
 try{
  need(await sha(wasm)===PIN,'wrong fixed generated native binary pin');
  const module=await WebAssembly.compile(wasm);need(WebAssembly.Module.exports(module).every(x=>x.name==='memory'||x.name==='_initialize'||x.name.startsWith('smart_card_nor_')),'unexpected native generated ABI');
  async function open(restoreKind=0){const {exports:e}=await instantiateSmartCardLab(module);guests.add(e);need(call(e,'open',mode,restoreKind)===1,'native boot refused');return e;}
  function snap(e){
   const n=call(e,'rtc'),p=call(e,'nor');need(n&&p,'quiet detached native RTC/NOR refused');
   const rtc=view(e,call(e,'rtc_slot'),n).slice(),nor=view(e,p,SIZE).slice(),lcdP=call(e,'frame');
   const q={rtc,nor,lcd:lcdP?view(e,lcdP,32768).slice():null,cycles:String(call(e,'cycles'))};snapshots.push(q);return q;
  }
  async function fresh(s,restoreKind){
   const e=await open(restoreKind);view(e,call(e,'rtc_slot'),s.rtc.length).set(s.rtc);
   need(call(e,'restore',s.rtc.length)===1,'fresh paired native restore refused');
   const q=snap(e);need(same(q,s)&&call(e,'flags')===0&&!call(e,'mount',call(e,'revision'))&&!call(e,'restore',s.rtc.length)&&!call(e,'keys',16)&&!call(e,'run',100),'fresh paired native restore/remount guard differs');return e;
  }
  const e=await open();need(call(e,'run',100)===1&&call(e,'flags')===0&&call(e,'marker')===0,'native baseline CS not released');
  const base=snap(e),rev=call(e,'nor_revision');
  need(base.cycles==='12023'&&stateWords(base.rtc,0x800,16).every(x=>x===0)&&stateWords(base.rtc,0x820,16).every(x=>x===0)&&base.nor.subarray(SCRATCH,SCRATCH+4096).every(x=>x===255),'native baseline not clean');
  need(!call(e,'mount',call(e,'revision')+1)&&call(e,'mount',call(e,'revision'))===1&&!call(e,'mount',call(e,'revision'))&&!call(e,'eject',call(e,'revision'))&&!call(e,'rtc')&&!call(e,'nor')&&call(e,'media_matches',0)===1,'native mounted card/occupied guard mismatch');
  need(call(e,'keys',16)===1&&!call(e,'keys',16),'native first Home rejected');
  const ran=call(e,'run',100);
  if(fault==='forbidden-card-write'){
   need(!ran&&call(e,'fault')===1&&call(e,'writes')===0&&call(e,'nor_revision')===rev&&call(e,'media_matches',0)===1&&!call(e,'rtc')&&!call(e,'nor')&&!call(e,'eject',call(e,'revision')),'native card WREN not quarantined');
   close(e);close(await fresh(base,1));return {stamp:'SYNTHETIC TEST ONLY',model:'smart',fault,refused:true,quarantined:true,nativeCardWrites:0,nativeProgrammingNotAdmitted:true,internalNorUnchangedAfterRollback:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  need(ran===1&&!call(e,'fault'),'native card read failed');
  const readCycles=String(call(e,'cycles'));
  if(fault==='cancel-read'){
   need((call(e,'flags')&7)===7&&!call(e,'eject',call(e,'revision'))&&!call(e,'rtc')&&!call(e,'nor')&&call(e,'nor_revision')===rev&&call(e,'media_matches',0)===1&&call(e,'writes')===0,'native partial SPI/cancel guard failed');
   close(e);close(await fresh(base,1));return {stamp:'SYNTHETIC TEST ONLY',model:'smart',fault,refused:true,quarantined:true,nativeProgrammingNotAdmitted:true,internalNorUnchangedAfterRollback:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  const expectedMarker=fault==='checksum'?225:['body','second-read-mismatch'].includes(fault)?227:161;
  need(call(e,'marker')===expectedMarker&&call(e,'reads')===32&&call(e,'writes')===0&&call(e,'flags')===1&&call(e,'media_matches',0)===1&&call(e,'nor_revision')===rev&&!call(e,'nor_phase'),'two native read/validation/media/NOR mismatch');
  need(call(e,'keys',0)===1&&call(e,'run',100)===1&&!call(e,'keys',16),'native second approval accepted before card eject');
  need(!call(e,'eject',call(e,'revision')-1)&&call(e,'eject',call(e,'revision'))===1&&call(e,'media_matches',1)===1&&!call(e,'mount',call(e,'revision'))&&call(e,'flags')===0&&call(e,'nor_revision')===rev,'native quiet once-only card eject/wipe failed');
  const pre=snap(e),first=stateWords(pre.rtc,0x800,LEN),second=stateWords(pre.rtc,0x820,LEN),id=stateWords(pre.rtc,0x810,3),[nativeSum,nativeReceived,marker]=stateWords(pre.rtc,0x840,3);
  need(eq(id,[0xc8,0x40,17])&&eq(first,bytes)&&eq(second,fault==='second-read-mismatch'?[...bytes.slice(1),255]:bytes)&&nativeSum===bytes.subarray(0,14).reduce((s,x)=>s+x,0)&&nativeReceived===new DataView(bytes.buffer).getUint16(14)&&marker===expectedMarker&&eq(pre.nor,base.nor)&&stateWords(pre.rtc,0x850,8).every(x=>x===0),'native CPU SRAM/JEDEC/checksum or untouched NOR mismatch '+JSON.stringify({first,second,id,nativeSum,nativeReceived,marker}));
  const common={stamp:'SYNTHETIC TEST ONLY',model:'smart',fault,actualGuestCpu:true,nativeCardReads:32,nativeCardWrites:0,nativeCardBytesPerRead:16,recordSha256:await sha(bytes),nativeSecondReadSha256:await sha(Uint8Array.from(second)),nativeBothReadsMatch:eq(first,second),nativeChecksum:nativeSum,nativeReceivedChecksum:nativeReceived,nativeMarker:marker,readCycles,approvedWaitCycles:pre.cycles,cardUnmountedBeforeNor:true,cardMediaWipedAfterCleanEject:true,norUnchangedBeforeApproval:true,stockVerified:false,unlocks:false};
  if(expectedMarker!==161||fault==='cancel-validated'){
   if(expectedMarker!==161)need(!call(e,'keys',16),'rejected native CPU allowed NOR approval');
   close(e);close(await fresh(pre,expectedMarker===161?4:3));close(await fresh(base,1));
   return {...common,acceptedDiagnostic:false,nativeNorProgrammedBytes:0,norUnchanged:true,rollbackExact:true,displacedRetained:true,lcdCompared:Boolean(pre.lcd&&base.lcd)};
  }
  need(call(e,'keys',16)===1&&call(e,'run',100)===1,'native detached NOR first half failed');
  if(fault==='cancel-busy'){
   need(call(e,'marker')===178&&call(e,'nor_phase')===3&&call(e,'nor_revision')-rev===8&&!call(e,'rtc')&&!call(e,'nor')&&!call(e,'mount',call(e,'revision')),'native partial NOR program did not block checkpoints');
   const partialCycles=String(call(e,'cycles'));close(e);close(await fresh(base,1));
   return {...common,acceptedDiagnostic:false,nativeNorRevisionDelta:8,partialCycles,activeNorCheckpointRefused:true,norUnchangedAfterRollback:true,rollbackExact:true};
  }
  need(call(e,'marker')===177&&call(e,'nor_phase')===0&&call(e,'nor_revision')-rev===8&&!call(e,'rtc')&&!call(e,'nor'),'native first half or unreleased checkpoint guard mismatch');
  need(call(e,'keys',0)===1&&call(e,'run',100)===1&&call(e,'marker')===177,'native halfway approval boundary not reached');
  const half=snap(e),halfWords=stateWords(half.rtc,0x850,8),expectedWords=Array.from({length:8},(_,i)=>good[i*2]|(good[i*2+1]<<8));
  need(correctNor(base,half,8)&&eq(halfWords,[...expectedWords.slice(0,4),0,0,0,0]),'native halfway actual NOR or mapped readback differs');
  if(fault==='cancel-halfway'){
   close(e);close(await fresh(base,1));return {...common,acceptedDiagnostic:false,partialChangedBytes:8,partialCycles:half.cycles,internalNorUnchangedAfterRollback:true,rollbackExact:true};
  }
  need(call(e,'keys',16)===1&&call(e,'run',100)===1&&call(e,'marker')===162&&call(e,'nor_phase')===0&&call(e,'nor_revision')-rev===16&&!call(e,'rtc')&&!call(e,'nor'),'native NOR second half or unreleased snapshot guard mismatch');
  need(call(e,'keys',0)===1&&call(e,'run',100)===1&&!call(e,'mount',call(e,'revision')),'native final release/remount failed');
  const end=snap(e),nativeReadback=stateWords(end.rtc,0x850,8);need(correctNor(base,end,LEN)&&eq(nativeReadback,expectedWords),'actual full 16MiB native NOR/mapped readback differs');
  close(e);const displaced=await fresh(end,2),rolled=await fresh(base,1);need(same(snap(displaced),end),'native displaced state changed during baseline rollback');close(displaced);close(rolled);
  const receipt={...common,acceptedDiagnostic:true,nativeNorProgrammedBytes:16,nativeNorReadbackBytes:16,nativeNorScratchOffset:SCRATCH,nativeReadbackSha256:await sha(Uint8Array.from(nativeReadback.flatMap(w=>[w&255,w>>8]))),nativeNorRevisionDelta:16,halfwayCycles:half.cycles,terminalCycles:end.cycles,baselineCycles:base.cycles,freshNativeExact:true,rollbackExact:true,displacedRetained:true,lcdCompared:Boolean(end.lcd&&base.lcd)};
  if(kind==='export')return {receipt,baselineRtc:base.rtc.slice(),baselineNor:base.nor.slice(),displacedRtc:end.rtc.slice(),displacedNor:end.nor.slice()};
  if(kind==='verify'){
   need(eq(saved.baselineRtc,base.rtc)&&eq(saved.baselineNor,base.nor)&&eq(saved.displacedRtc,end.rtc)&&eq(saved.displacedNor,end.nor),'exact generated cold checkpoints only');
   close(await fresh({...base,rtc:saved.baselineRtc,nor:saved.baselineNor},1));close(await fresh({...end,rtc:saved.displacedRtc,nor:saved.displacedNor},2));
   return {stamp:'SYNTHETIC TEST ONLY',model:'smart',coldBaseline:true,coldDisplaced:true,baselineRtcSha256:await sha(saved.baselineRtc),baselineNorSha256:await sha(saved.baselineNor),displacedRtcSha256:await sha(saved.displacedRtc),displacedNorSha256:await sha(saved.displacedNor),stockVerified:false,unlocks:false};
  }
  return receipt;
 }finally{for(const e of guests)close(e);for(const s of snapshots){s.rtc.fill(0);s.nor.fill(0);s.lcd?.fill(0);}wasm.fill(0);bytes.fill(0);good.fill(0);}
}
export function proveGeneratedSmartCardNor(input){return run(input);}
export function generatedSmartCardNorColdFixture(input){return run(input,'export');}
export async function verifyGeneratedSmartCardNorCold(input){
 const keys=['baselineRtc','baselineNor','displacedRtc','displacedNor'];
 if(!input||Reflect.ownKeys(input).length!==2||!['binary','saved'].every(k=>Object.hasOwn(input,k)))throw Error('Exact generated cold checkpoints only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Exact generated cold checkpoints only');
 const s=d.saved.value;if(!s||Reflect.ownKeys(s).length!==4||!keys.every(k=>Object.hasOwn(s,k)))throw Error('Exact generated cold checkpoints only');
 const fields=Object.getOwnPropertyDescriptors(s);
 if(keys.some(k=>!Object.hasOwn(fields[k],'value')||(k.endsWith('Nor')?nativeByteLength(fields[k].value)!==SIZE:nativeByteLength(fields[k].value)<64||nativeByteLength(fields[k].value)>0x40000)))throw Error('Exact generated cold checkpoints only');
 const own=Object.fromEntries(keys.map(k=>[k,new Uint8Array(fields[k].value)]));
 try{return await run({binary:d.binary.value},'verify',own);}finally{Object.values(own).forEach(v=>v.fill(0));}
}
