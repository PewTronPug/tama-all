// SYNTHETIC TEST ONLY. Actual original Tama-Go 6502 figure/SPI validation
// and native I2C EEPROM bit-banging. No retail figure data or save intake.
import {nativeByteLength} from './native-byte-length.mjs';
const PIN='89321e81e0d71da03485844b3ed859bc5931bcbd00f2db1675a3b9149938dcc8',HEAD=36,BATTERY=4098,LIVE=2398,WRAM=64+256,LEN=16,OFFSET=0x1f8;
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const shaBytes=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>hex(await shaBytes(b));
function record(type,fault='none'){
 const b=Uint8Array.of(0x54,0x37,0x46,0x31,type,0x10,0x82,0x33,0x94,0x75,0x16,0xb7,0x58,0xd9,0x3a,0);
 b[15]=b.subarray(0,15).reduce((s,x)=>s+x,0)&255;
 if(fault==='checksum'||fault==='body')b[6]^=0x80;
 if(fault==='body')b[15]=b.subarray(0,15).reduce((s,x)=>s+x,0)&255;
 return b;
}
async function run(input={},kind='receipt',saved=null){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','figureType','fault'].includes(k))||!Object.hasOwn(input,'binary'))throw Error('Only fixed generated Tama-Go figure EEPROM software/type/fault.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated plain Tama-Go values.');
 const binary=d.binary.value,figureType=d.figureType?.value??1,fault=d.fault?.value??'none';
 if(nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024||![1,2,3].includes(figureType)||!['none','checksum','body','wrong-type','cancel-read','cancel-validated','cancel-halfway','cancel-busy'].includes(fault))throw Error('Invalid fixed generated Tama-Go EEPROM diagnostic.');
 if(kind!=='receipt'&&fault!=='none')throw Error('Exact positive generated cold fixture only.');
 const mode=fault==='checksum'?1:fault==='body'?2:fault==='cancel-read'?3:fault==='cancel-busy'?4:fault==='wrong-type'?6:0,
  wasm=new Uint8Array(binary),bytes=record(figureType,fault),good=record(figureType),guests=new Set(),snapshots=[];
 const need=(x,msg)=>{if(!x)throw Error('Generated native Tama-Go EEPROM: '+msg);};
 const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n),call=(e,name,...a)=>e['t7_generated_'+name](...a);
 const close=e=>{if(guests.delete(e))new Uint8Array(e.memory.buffer).fill(0);};
 const same=(a,b)=>eq(a.raw,b.raw)&&eq(a.lcd,b.lcd);
 function batteryMatches(base,q,n){
  const expect=base.battery.slice();expect[0]=n===8?2:n===16?6:0;expect[1]=0;expect.set(good.subarray(0,n),2+OFFSET);
  const ok=eq(q.battery,expect);expect.fill(0);return ok;
 }
 try{
  need(await sha(wasm)===PIN,'wrong generated Tama-Go figure EEPROM binary pin');
  const mod=await WebAssembly.compile(wasm);need(!WebAssembly.Module.imports(mod).length&&WebAssembly.Module.exports(mod).every(x=>x.name==='memory'||x.name==='_initialize'||x.name.startsWith('t7_generated_')),'unexpected generated native ABI');
  async function open(restoring=0){const {exports:e}=await WebAssembly.instantiate(mod);guests.add(e);e._initialize();need(call(e,'open',figureType,mode,restoring)===1,'native generated boot failed');return e;}
  async function snap(e){
   need(call(e,'capture')===1,'quiet native T7P1/battery capture refused');
   const battery=view(e,call(e,'battery'),BATTERY).slice(),live=view(e,call(e,'rtc'),LIVE).slice(),lcd=view(e,call(e,'frame'),48*31*4).slice();
   need(String.fromCharCode(...live.subarray(0,4))==='T7L4'&&live[8]===0,'wrong native Tama-Go checkpoint family');
   const raw=new Uint8Array(HEAD+BATTERY+LIVE);raw.set([84,55,80,49]);raw.set(battery,HEAD);raw.set(live,HEAD+BATTERY);raw.set(await shaBytes(raw.subarray(HEAD)),4);
   const q={battery,live,lcd,raw,pc:new DataView(live.buffer).getUint16(44,true),identity:hex(live.subarray(12,44)),rx:live.slice(WRAM+0x80,WRAM+0x90),marker:live[WRAM+0x90],nativeSum:live[WRAM+0x91],ack:live[WRAM+0x92],id:live[WRAM+0x93],readback:live.slice(WRAM+0xa0,WRAM+0xb0)};snapshots.push(q);return q;
  }
  async function fresh(s){
   const e=await open(1);view(e,call(e,'battery'),BATTERY).set(s.raw.subarray(HEAD,HEAD+BATTERY));view(e,call(e,'rtc'),LIVE).set(s.raw.subarray(HEAD+BATTERY));
   need(call(e,'restore')===1,'fresh original native battery/slice restore refused');const q=await snap(e);
   need(same(q,s)&&!call(e,'restore')&&!call(e,'insert',call(e,'revision'))&&!call(e,'keys',2)&&!call(e,'tick',100),'fresh exact battery/slice/LCD or restore guard differs');return e;
  }
  const e=await open();need(call(e,'keys',0)===1&&call(e,'tick',500)===1,'native baseline tick failed');const base=await snap(e);
  need(base.pc>=49178&&base.pc<=49185&&base.marker===0&&base.rx.every(x=>x===0)&&base.readback.every(x=>x===0)&&base.battery.every(x=>x===0),'native baseline not quiet/empty');
  const revision=call(e,'revision');
  need(!call(e,'insert',revision+1)&&call(e,'insert',revision)===1&&!call(e,'insert',call(e,'revision'))&&call(e,'media_matches',0)===1&&!call(e,'capture')&&!call(e,'keys',2),'native slot mount/occupied/approval gate mismatch');
  need(call(e,'tick',2000)===1&&call(e,'media_matches',0)===1,'native mounted SPI test failed');
  if(fault==='cancel-read'){
   need(!call(e,'eject',call(e,'revision'))&&!call(e,'capture')&&call(e,'dirty')===0&&call(e,'eeprom_state')===0,'native unquiet SPI did not refuse eject/checkpoint');
   close(e);close(await fresh(base));
   return {stamp:'SYNTHETIC TEST ONLY',model:'tamago',figureType,fault,refused:true,nativeSpiEjectRefused:true,nativeProgrammingNotAdmitted:true,batteryUnchangedAfterRollback:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  const expected=fault==='checksum'?225:fault==='body'?227:fault==='wrong-type'?226:161;
  need(call(e,'marker')===expected&&!call(e,'eject',revision)&&call(e,'eject',call(e,'revision'))===1&&call(e,'media_matches',1)===1&&!call(e,'insert',call(e,'revision')),'native validation/quiet slot eject mismatch');
  const pre=await snap(e);
  need(pre.marker===expected&&pre.id===(fault==='wrong-type'?(figureType%3+1)<<5:figureType<<5)&&eq(pre.rx,fault==='wrong-type'?new Uint8Array(16):bytes)&&eq(pre.battery,base.battery)&&pre.ack===0&&pre.readback.every(x=>x===0),'actual native received/ID/untouched EEPROM mismatch');
  if(fault!=='wrong-type')need(pre.nativeSum===(bytes.subarray(0,15).reduce((a,b)=>a+b,0)&255),'native checksum register mismatch');
  const common={stamp:'SYNTHETIC TEST ONLY',model:'tamago',profile:'T7P1-generated-figure-eeprom',figureType,fault,actualGuestCpu:true,nativeFigureReadBytes:fault==='wrong-type'?0:16,nativeSlotSignal:pre.id,nativeValidationMarker:pre.marker,nativeValidationPC:pre.pc,nativeRecordSha256:await sha(pre.rx),nativeSum:pre.nativeSum,receivedChecksum:pre.rx[15],generatedFirmwareSha256:pre.identity,nativeFigureMediaUnchanged:true,slotEjectedBeforeEeprom:true,batteryUnchangedBeforeApproval:true,stockVerified:false,unlocks:false};
  if(expected!==161||fault==='cancel-validated'){
   if(expected!==161)need(!call(e,'keys',2),'invalid native validation admitted approval');
   close(e);close(await fresh(pre));close(await fresh(base));
   return {...common,acceptedDiagnostic:false,nativeEepromProgrammedBytes:0,batteryUnchanged:true,rollbackExact:true,displacedRetained:true,lcdExact:true};
  }
  need(call(e,'keys',2)===1&&call(e,'tick',5000)===1&&call(e,'keys',0)===1&&call(e,'tick',100)===1,'native B/I2C first phase failed');
  if(fault==='cancel-busy'){
   need(call(e,'marker')===178&&call(e,'eeprom_state')===4&&call(e,'dirty')===2&&!call(e,'capture')&&call(e,'dirty')===2&&!call(e,'keys',4)&&eq(view(e,call(e,'battery'),BATTERY),base.battery),'actual live EEPROM write/dirty and no-flush gate mismatch');
   close(e);close(await fresh(base));
   return {...common,acceptedDiagnostic:false,nativeEepromState:4,nativeDirtyPageMask:2,activeEepromCheckpointRefused:true,batteryUnchangedAfterRollback:true,rollbackExact:true};
  }
  need(call(e,'marker')===177&&call(e,'eeprom_state')===0&&call(e,'dirty')===2,'actual EEPROM first-page dirty/STOP mismatch');
  const half=await snap(e);
  need(call(e,'dirty')===0&&half.ack===11&&batteryMatches(base,half,8)&&half.readback.every(x=>x===0),'actual first-page flush/battery bytes mismatch');
  if(fault==='cancel-halfway'){
   close(e);close(await fresh(base));return {...common,acceptedDiagnostic:false,nativePartialBatteryBytes:8,persistedPageMask:2,nativeAckCount:11,batteryUnchangedAfterRollback:true,rollbackExact:true};
  }
  need(call(e,'keys',4)===1&&call(e,'tick',5000)===1&&call(e,'keys',0)===1&&call(e,'tick',100)===1&&call(e,'marker')===162&&call(e,'eeprom_state')===0&&call(e,'dirty')===4,'native C/I2C second phase/readback failed');
  const end=await snap(e);
  need(call(e,'dirty')===0&&end.ack===26&&batteryMatches(base,end,LEN)&&eq(end.readback,good)&&eq(end.rx,good),'actual native EEPROM persisted bytes/readback mismatch');
  close(e);const displaced=await fresh(end),rolled=await fresh(base);need(same(await snap(displaced),end),'displaced state changed during rollback');close(displaced);close(rolled);
  const receipt={...common,acceptedDiagnostic:true,nativeEepromProgrammedBytes:LEN,nativeEepromReadbackBytes:LEN,nativeEepromOffset:OFFSET,nativeEepromReadbackSha256:await sha(end.readback),nativeAckCount:end.ack,persistedPageMask:6,nativeFirstPageMask:2,nativeFirstDirtyPageMask:2,nativeSecondDirtyPageMask:4,nativeFlushQuietOnly:true,baselineSliceUs:500,figureSliceUs:2000,eachWritePhaseUs:5000,eachReleaseSliceUs:100,nativeTerminalPC:end.pc,nativeBaselinePC:base.pc,freshNativeExact:true,rollbackExact:true,displacedRetained:true,lcdExact:true};
  if(kind==='export')return {receipt,baseline:base.raw.slice(),displaced:end.raw.slice()};
  if(kind==='verify'){
   need(eq(saved.baseline,base.raw)&&eq(saved.displaced,end.raw),'exact generated cold checkpoints only');
   close(await fresh({...base,raw:saved.baseline}));close(await fresh({...end,raw:saved.displaced}));
   return {stamp:'SYNTHETIC TEST ONLY',model:'tamago',figureType,coldBaseline:true,coldDisplaced:true,baselineSha256:await sha(saved.baseline),displacedSha256:await sha(saved.displaced),stockVerified:false,unlocks:false};
  }
  return receipt;
 }finally{for(const e of guests)close(e);for(const s of snapshots){s.raw.fill(0);s.battery.fill(0);s.live.fill(0);s.lcd.fill(0);s.rx.fill(0);s.readback.fill(0);}wasm.fill(0);bytes.fill(0);good.fill(0);}
}
export function proveGeneratedTamaGoFigureEeprom(input){return run(input);}
export function generatedTamaGoFigureEepromColdFixture(input){return run(input,'export');}
export async function verifyGeneratedTamaGoFigureEepromCold(input){
 if(!input||Reflect.ownKeys(input).length!==3||!['binary','figureType','saved'].every(k=>Object.hasOwn(input,k)))throw Error('Exact generated cold checkpoints only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Exact generated cold checkpoints only');
 const s=d.saved.value;if(!s||Reflect.ownKeys(s).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(s,k)))throw Error('Exact generated cold checkpoints only');
 const f=Object.getOwnPropertyDescriptors(s);if(Object.values(f).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)!==HEAD+BATTERY+LIVE))throw Error('Exact generated cold checkpoints only');
 const owned={baseline:new Uint8Array(f.baseline.value),displaced:new Uint8Array(f.displaced.value)};
 try{return await run({binary:d.binary.value,figureType:d.figureType.value},'verify',owned);}finally{owned.baseline.fill(0);owned.displaced.fill(0);}
}
