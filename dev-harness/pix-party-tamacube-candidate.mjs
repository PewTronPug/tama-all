/* Isolated Party-specific Tamacube native ARM/camera candidate.
 * Only the separate generated build supplies any sensor image. Retail Party
 * diagnostics keep camera null and never enable a transfer gate. */
import {nativeByteLength} from './native-byte-length.mjs';
const STOCK='74c799b1a597fba60beedf380e08d8a22a3106543a7ececdd96054f64f11992a';
const GENERATED='1a069d51ce11e22ab9b63fb783e0c0ae4f359ce425e507a86692a4405b4ae250';
const CPU_GENERATED='6f861a0f53fb8f05eb913a7de3b2e30b6d4ee5f0e2a793167ff23e6c45c3298d';
const QR_GENERATED='89527774febf792337162a453863f23192e77bca2f84900d98bfd75959b8a900';
const ROM=8*1024*1024,PARTY_CRC=0x58dbbbd0,MAX_STATE=12*1024*1024;
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const validSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const names=['memory','_initialize','party_flash_input','party_boot','party_model','party_rom_id','party_fault','party_tick','party_buttons','party_picture','party_observe','party_state_ptr','party_state_cap','party_flash_ptr','party_capture','party_restore','party_host_span_count','party_host_span_offset','party_host_span_length','party_trace_start','party_trace_stop','party_trace_dropped','party_trace_field'];
const generatedNames=['party_generated_start','party_generated_check_dma','party_generated_zero_dma','party_generated_clear'];
const wipe=x=>{try{x?.fill(0);}catch{}};
const destroy=e=>{try{new Uint8Array(e.memory.buffer).fill(0);}catch{}};
const owned=(v,n)=>{if(nativeByteLength(v)!==n)throw Error('Exact byte length required.');return new Uint8Array(v);};
const view=(e,ptr,n)=>{if(!Number.isInteger(ptr)||ptr<=0||!Number.isInteger(n)||n<=0||ptr+n>e.memory.buffer.byteLength)throw Error('Invalid native owned memory range.');return new Uint8Array(e.memory.buffer,ptr,n);};

async function pinnedModule(input,generated=false,cpuGenerated=false,qrGenerated=false){
 const n=nativeByteLength(input);if(n<=0||n>1024*1024)throw Error('Bounded pinned Party WASM required.');
 const bytes=new Uint8Array(input);
 if(await sha(bytes)!==(qrGenerated?QR_GENERATED:cpuGenerated?CPU_GENERATED:generated?GENERATED:STOCK))throw Error('Party native binary pin mismatch.');
 const module=await WebAssembly.compile(bytes);
 const expected=[...names,...(generated?generatedNames:[]),...(cpuGenerated?['party_generated_cpu_sensor','party_generated_cpu_copy']:[]),...(qrGenerated?['party_generated_qr_sensor','party_generated_qr_native_pixels']:[])].sort().join(',');
 if(WebAssembly.Module.imports(module).length||WebAssembly.Module.exports(module).map(x=>x.name).sort().join(',')!==expected)throw Error('Party native binary exports are not the reviewed ABI.');
 return module;
}
async function instance(module){
 const {exports:e}=await WebAssembly.instantiate(module,{});
 try{e._initialize();if(e.party_state_cap()!==MAX_STATE)throw Error('Unexpected Party native state bound.');return e;}catch(err){destroy(e);throw err;}
}
function diagnostics(e){
 if(e.party_fault())throw Error('Party native guest faulted.');
 const read=i=>{const v=e.party_observe(i);if(v===-1n||v===0xffffffffffffffffn)throw Error('Party native observation unavailable.');return v;};
 const bool=i=>{const v=read(i);if(v!==0n&&v!==1n)throw Error('Malformed native camera flag.');return v===1n;};
 const d={guestCycles:String(read(0)),clockTicks:String(read(1)),captureConfigured:bool(2),captureTriggered:bool(3),
  completedCaptureFrames:String(read(4)),captureLine:Number(read(5)),ramPagesLost:String(read(6)),guestFrames:String(read(7)),
  guestPowerOn:bool(8),sensorImageAttached:bool(9),hostShortcutsEnabled:bool(10),
  opticalScanStateConfirmed:false,stockScanVerified:false,guestVerified:false,unlocks:false};
 if(d.ramPagesLost!=='0'||d.hostShortcutsEnabled||d.captureLine<0||d.captureLine>10000)throw Error('Party native capture/host invariants failed.');
 return Object.freeze(d);
}
const traceLabels=new Set(['Idle / no camera','Normal photography (operator label)','QR scan menu (operator label)','Native return / cancel','Generated CAP exercise']);
function traceStart(e,label){if(!traceLabels.has(label)||e.party_trace_start()!==1)throw Error('Native Party CAP trace unavailable.');}
function traceFinish(e,label){
 const n=e.party_trace_stop(),dropped=e.party_trace_dropped();if(n>2048||!Number.isInteger(n)||n<0||!Number.isInteger(dropped)||dropped<0)throw Error('Invalid CAP trace length.');
 const records=[];let last=-1n;for(let i=0;i<n;i++){const cycle=e.party_trace_field(i,0),address=Number(e.party_trace_field(i,1)),kind=Number(e.party_trace_field(i,2));if(cycle<last||cycle===-1n||address<0x40025000||address>=0x40026000||![1,2,3].includes(kind))throw Error('Invalid CAP trace record.');last=cycle;records.push(Object.freeze({cycle:String(cycle),address:'0x'+address.toString(16),event:['','read','write','capture-complete'][kind]}));}
 return Object.freeze({label,count:n,dropped,truncated:dropped!==0,records:Object.freeze(records),operatorLabelOnly:true,guestVerified:false,opticalScanStateConfirmed:false,unlocks:false});
}
function normalize(e,raw){
 const bytes=raw.slice(),header=new DataView(bytes.buffer);
 if(bytes.length<36||header.getUint32(0,true)!==0x31535850)throw Error('Unexpected native Party state header.');
 const machineStart=32+header.getUint32(16,true),machineEnd=machineStart+header.getUint32(12,true);
 if(machineStart<32||machineEnd>bytes.length-4||e.party_host_span_count()!==13)throw Error('Unexpected native Party normalization layout.');
 let last=machineStart;
 for(let i=0;i<e.party_host_span_count();i++){
  const start=e.party_host_span_offset(i),length=e.party_host_span_length(i);
  if(start<last||length<=0||start+length>machineEnd)throw Error('Invalid native host-only span.');
  bytes.fill(0,start,start+length);last=start+length;
 }
 // Native CRC protects the original full stream at restore. After removing
 // explicitly documented host-only spans, that CRC is deliberately excluded
 // from the *separate* guest-state comparison, never from native restore.
 bytes.fill(0,bytes.length-4);return bytes;
}
function clearSnapshot(s){if(s){wipe(s.flash);wipe(s.state);wipe(s.normalized);}}
async function snapshot(e){
 const d=diagnostics(e);
 if(d.sensorImageAttached)throw Error('Detach sensor image before native checkpoint.');
 const n=e.party_capture();if(n<36||n>MAX_STATE)throw Error('Native Party checkpoint refused (release controls).');
 const state=view(e,e.party_state_ptr(),n).slice(),flash=view(e,e.party_flash_ptr(),ROM).slice();
 let normalized;
 try{normalized=normalize(e,state);const [rawStateSha256,guestStateSha256,flashSha256]=await Promise.all([sha(state),sha(normalized),sha(flash)]);
  return {state,flash,normalized,receipt:Object.freeze({rawStateSha256,guestStateSha256,flashSha256,stateBytes:n,flashBytes:ROM,diagnostics:d})};
 }catch(err){wipe(state);wipe(flash);wipe(normalized);throw err;}
}
function checkFresh(a,b){
 const r=a.receipt,f=b.receipt;
 if(r.guestStateSha256!==f.guestStateSha256||r.flashSha256!==f.flashSha256||r.stateBytes!==f.stateBytes||
    Object.keys(r.diagnostics).some(k=>r.diagnostics[k]!==f.diagnostics[k]))
  throw Error('Fresh native Party guest state/full flash/observations differ.');
 return Object.freeze({canonicalGuestStateExact:true,fullFlashExact:true,nativeObservationsExact:true,rawStateByteIdentical:r.rawStateSha256===f.rawStateSha256,guestVerified:false,unlocks:false});
}
function loadNative(e,s){
 if(s.state.length>MAX_STATE||s.flash.length!==ROM)throw Error('Unbound Party native state.');
 view(e,e.party_state_ptr(),s.state.length).set(s.state);
 if(e.party_restore(s.state.length)!==1)throw Error('Native Party state/CRC restore refused.');
 diagnostics(e);
}
function stockBoot(e,flash,seconds){
 view(e,e.party_flash_input(),ROM).set(flash);
 if(e.party_boot(BigInt(seconds))!==1||e.party_model()!==1||e.party_rom_id()!==PARTY_CRC)throw Error('Authorized 8 MiB input is not the upstream-recognized Pix Party revision.');
 if(diagnostics(e).sensorImageAttached)throw Error('Stock Party sensor must remain detached.');
}

export async function openPixPartyTamacube({binary,firmware,firmwareSha256,revision,authorized,clockSeed=1700000000}={}){
 if(authorized!==true||!validSha(firmwareSha256)||typeof revision!=='string'||!revision.trim()||revision.length>100||
    !Number.isSafeInteger(clockSeed)||clockSeed<0||clockSeed>4102444800)throw Error('Exact authorized Party firmware and reviewed SHA/revision required.');
 const binaryLength=nativeByteLength(binary);if(binaryLength<=0||binaryLength>1024*1024)throw Error('Bounded pinned Party WASM required.');
 const runtime=new Uint8Array(binary),flash=owned(firmware,ROM);let e=null,module;
 try{if(await sha(flash)!==firmwareSha256)throw Error('Party firmware SHA mismatch.');
  module=await pinnedModule(runtime);e=await instance(module);stockBoot(e,flash,clockSeed);
 }catch(err){destroy(e);throw err;}finally{wipe(flash);wipe(runtime);}
 let dead=false,busy=false,baseline=null,displaced=null,epoch=0,traceLabel=null;
 function current(){if(dead||busy)throw Error('Party diagnostic closed or busy.');}
 function alive(token){if(dead||epoch!==token)throw Error('Party diagnostic canceled.');}
 async function fresh(saved,token){
  let candidate=null,checked=null;
  try{candidate=await instance(module);alive(token);stockBoot(candidate,saved.flash,clockSeed);loadNative(candidate,saved);
   checked=await snapshot(candidate);alive(token);const receipt=checkFresh(saved,checked);return {candidate,receipt};
  }catch(err){destroy(candidate);throw err;}finally{clearSnapshot(checked);}
 }
 return Object.freeze({
  identity:Object.freeze({model:'pixparty',revision:revision.trim(),firmwareSha256,upstreamRomId:PARTY_CRC,guestVerified:false,unlocks:false}),
  tick(){current();const why=e.party_tick();if(why)throw Error('Native Party CPU fault '+why);return diagnostics(e);},
  input(mask){current();if(!Number.isInteger(mask)||mask<0||mask>15||e.party_buttons(mask)!==1)throw Error('Native Party button input refused.');},
  observe(){current();return diagnostics(e);},
  frame(){current();const raw=view(e,e.party_picture(),128*128*2),out=new Uint8ClampedArray(128*128*4);
   for(let i=0,j=0;i<raw.length;i+=2,j+=4){const v=raw[i]|(raw[i+1]<<8);out[j]=Math.round(((v>>11)&31)*255/31);out[j+1]=Math.round(((v>>5)&63)*255/63);out[j+2]=Math.round((v&31)*255/31);out[j+3]=255;}return out;},
  startCaptureTrace(label){current();if(traceLabel)throw Error('Finish current trace first.');traceStart(e,label);traceLabel=label;},
  finishCaptureTrace(){current();if(!traceLabel)throw Error('No active CAP trace.');const label=traceLabel;traceLabel=null;return traceFinish(e,label);},
  async captureBaseline(){current();if(traceLabel)throw Error('Finish CAP trace before checkpoint.');busy=true;const token=epoch;let next=null;try{next=await snapshot(e);alive(token);clearSnapshot(baseline);clearSnapshot(displaced);baseline=next;next=null;displaced=null;return baseline.receipt;}finally{clearSnapshot(next);busy=false;}},
  async rollback(){current();if(traceLabel)throw Error('Finish CAP trace before rollback.');if(!baseline)throw Error('Capture baseline first.');busy=true;const token=epoch;let after=null,candidate=null,afterGuest=null;
   try{after=await snapshot(e);alive(token);
    // Verify both the displaced state and baseline on independent instances
    // before replacing the current disposable guest.
    const verifyAfter=await fresh(after,token);afterGuest=verifyAfter.candidate;alive(token);destroy(afterGuest);afterGuest=null;
    const verifyBase=await fresh(baseline,token);candidate=verifyBase.candidate;alive(token);
    const old=e;e=candidate;candidate=null;destroy(old);clearSnapshot(displaced);displaced=after;after=null;
    return Object.freeze({baseline:baseline.receipt,displaced:displaced.receipt,rollback:verifyBase.receipt,displacedFresh:verifyAfter.receipt,guestVerified:false,unlocks:false});
   }finally{clearSnapshot(after);destroy(candidate);destroy(afterGuest);busy=false;}
  },
  async recoverDisplaced(){current();if(traceLabel)throw Error('Finish CAP trace before restore.');if(!displaced)throw Error('No retained displaced diagnostic checkpoint.');busy=true;const token=epoch;let candidate=null;
   try{const result=await fresh(displaced,token);candidate=result.candidate;alive(token);const old=e;e=candidate;candidate=null;destroy(old);return result.receipt;}finally{destroy(candidate);busy=false;}
  },
  close(){if(dead)return;dead=true;epoch++;clearSnapshot(baseline);clearSnapshot(displaced);baseline=displaced=null;destroy(e);e=null;}
 });
}

/* Generated CPU exercises the independent optical hardware, but not the
 * scanner. It is structurally unable to boot arbitrary retail flash. */
export async function runPixPartyTamacubeGenerated(binary){
 const module=await pinnedModule(binary,true);let base=null,nul=null,sensor=null;
 const guests=new Set();let untracedState=null;
 function dispose(e){if(e){guests.delete(e);destroy(e);}}
 async function open(withSensor){const e=await instance(module);guests.add(e);if(e.party_flash_input()!==0||e.party_boot(0n)!==0||e.party_generated_start(withSensor)!==1||e.party_model()!==0)throw Error('Generated Party fixture isolation failed.');return e;}
 async function restore(saved){const e=await open(0);loadNative(e,saved);const now=await snapshot(e);try{return {e,receipt:checkFresh(saved,now)};}finally{clearSnapshot(now);}}
 try{
  let a=await open(0);base=await snapshot(a);if(a.party_tick()!==0)throw Error('Generated null sensor CPU did not run.');
  const nullDiag=diagnostics(a);
  if(nullDiag.completedCaptureFrames!=='1'||nullDiag.sensorImageAttached||a.party_generated_zero_dma()!==64)throw Error('Null sensor capture semantics differ.');
  nul=await snapshot(a);dispose(a);a=null;let freshNull=await restore(nul);const nullRestore=freshNull.receipt;dispose(freshNull.e);freshNull=null;
  let b=await open(1);traceStart(b,'Generated CAP exercise');if(b.party_tick()!==0||b.party_generated_check_dma()!==64)throw Error('Generated actual Thumb CPU did not receive exact 64 YUYV bytes.');
  const capTrace=traceFinish(b,'Generated CAP exercise');
  if(capTrace.truncated||capTrace.records.filter(v=>v.event==='write').map(v=>v.address).join(',')!=='0x40025000,0x40025004,0x40025010,0x40025114,0x40025118'||capTrace.records.at(-1)?.event!=='capture-complete')throw Error('Generated actual CAP trace sequence differs.');
  const sensorDiag=diagnostics(b);
  if(sensorDiag.completedCaptureFrames!=='1'||!sensorDiag.sensorImageAttached||sensorDiag.hostShortcutsEnabled)throw Error('Generated capture evidence differs.');
  b.party_generated_clear();sensor=await snapshot(b);dispose(b);b=null;let freshSensor=await restore(sensor);
  if(freshSensor.e.party_generated_check_dma()!==64)throw Error('Fresh Party generated sensor RAM differs.');const sensorRestore=freshSensor.receipt;dispose(freshSensor.e);freshSensor=null;
  let untraced=await open(1);if(untraced.party_tick()!==0||untraced.party_generated_check_dma()!==64)throw Error('Untraced CAP control failed.');untraced.party_generated_clear();untracedState=await snapshot(untraced);const traceNonInterference=checkFresh(sensor,untracedState);dispose(untraced);untraced=null;clearSnapshot(untracedState);untracedState=null;
  let noisy=await open(2);traceStart(noisy,'Generated CAP exercise');if(noisy.party_tick()!==0)throw Error('Generated native CAP read loop failed.');const overflowTrace=traceFinish(noisy,'Generated CAP exercise');if(overflowTrace.count!==2048||overflowTrace.dropped===0||!overflowTrace.truncated||!overflowTrace.records.some(v=>v.event==='read'))throw Error('CAP native overflow/read trace was not bounded.');
  const traceOverflow=Object.freeze({records:overflowTrace.count,dropped:overflowTrace.dropped,truncated:overflowTrace.truncated,readObserved:true});dispose(noisy);noisy=null;
  const rollback=await restore(base);
  if(rollback.e.party_tick()!==0||rollback.e.party_generated_zero_dma()!==64)throw Error('Rolled-back null sensor CPU differs.');
  const replayed=await snapshot(rollback.e);let replayProof;try{replayProof=checkFresh(nul,replayed);}finally{clearSnapshot(replayed);}
  return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model:'pixparty',candidate:'Tamacube independent ARM',generatedUnknownRom:true,
   cameraWidth:320,cameraHeight:240,originalPixDmaUsed:false,guestProgramNative:true,exactYuyvBytes:64,nullSensorBytesWritten:0,
   nullSensorCaptureCompleted:true,capTrace,traceNonInterference,traceOverflow,nullDiagnostics:nullDiag,sensorDiagnostics:sensorDiag,
   freshNull:nullRestore,freshSensor:sensorRestore,rollback:rollback.receipt,replayed:replayProof,
   opticalScanStateConfirmed:false,stockScanVerified:false,guestVerified:false,unlocks:false});
 }finally{clearSnapshot(base);clearSnapshot(nul);clearSnapshot(sensor);clearSnapshot(untracedState);for(const e of guests)destroy(e);}
}

// Uses only the generated ABI and synthetic labels; firmware input is impossible.
export async function observeGeneratedPartyOpticalWindows(binary,{signal,overflow=false}={}){
 const live=()=>{if(signal?.aborted)throw Error('Generated Party observation canceled.');};
 live();const mod=await pinnedModule(binary,true);live();
 const {runPairedPartyWindows}=await import('./pix-party-paired-windows.mjs');live();
 let aa,bb;
 const wrap=e=>({
  startCaptureTrace:label=>traceStart(e,label),
  finishCaptureTrace:()=>traceFinish(e,'Generated CAP exercise'),
  input(mask){if(e.party_buttons(mask)!==1)throw Error('Generated Party buttons unavailable.');},
  tick(){if(e.party_tick()!==0)throw Error('Generated Party CPU unavailable.');},
  frame(){return view(e,e.party_picture(),128*128*2).slice();},
  async captureBaseline(){const s=await snapshot(e);try{return s.receipt;}finally{clearSnapshot(s);}}
 });
 try{
  aa=await instance(mod);live();bb=await instance(mod);live();
  for(const e of [aa,bb])
   if(e.party_flash_input()!==0||e.party_boot(0n)!==0||e.party_generated_start(overflow?2:0)!==1||e.party_model()!==0)
    throw Error('Generated-only Party fixture refused.');
  const windows=Array.from({length:4},()=>({label:'Generated CAP exercise',masks:[0],frameSha256:null}));
  const traces=await runPairedPartyWindows(wrap(aa),wrap(bb),windows,live);live();
  return {stamp:'SYNTHETIC TEST ONLY',exactCuts:traces.length,nativeEvents:traces.map(t=>t.count),
   rawFrameFormat:'native RGB565',stockScanVerified:false,unlocks:false};
 }finally{destroy(aa);destroy(bb);}
}

// This separate generated-only ARM program reads native CAP output itself.
// No arbitrary firmware, optic, user photo, actual QR or stock mode.
export async function proveGeneratedPartyCpuCapture(options={}){
 const {binary,caseId='normal'}=options;
 if(Object.keys(options).some(k=>!['binary','caseId'].includes(k))||!['normal','null-sensor','corrupt','cancel'].includes(caseId))
  throw Error('Require generated-only Party CPU capture options.');
 const module=await pinnedModule(binary,true,true),guests=new Set(),saved=[];
 const dispose=e=>{if(e){guests.delete(e);destroy(e);}};
 async function open(){const e=await instance(module);guests.add(e);
  if(e.party_flash_input()!==0||e.party_boot(0n)!==0||e.party_generated_start(3)!==1||e.party_model()!==0)throw Error('Generated Party CPU isolation failed.');
  return e;}
 const frame=e=>view(e,e.party_picture(),128*128*2).slice();
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const observe=(e,v)=>[e.party_generated_cpu_copy(v,0),e.party_generated_cpu_copy(v,1)];
 async function snap(e){const d=diagnostics(e);
  if(d.captureConfigured||d.captureTriggered||d.sensorImageAttached)throw Error('Refuse pending Party CAP / attached sensor checkpoint.');
  const native=await snapshot(e),lcd=frame(e),value={native,lcd};saved.push(value);return value;
 }
 async function fresh(old){
  const e=await open();loadNative(e,old.native);const now=await snap(e),r=checkFresh(old.native,now.native);
  if(!same(old.lcd,now.lcd))throw Error('Fresh Party native LCD differs.');
  return {e,receipt:r};
 }
 try{
  let e=await open(),base=await snap(e);
  if(caseId!=='null-sensor'&&e.party_generated_cpu_sensor(caseId==='corrupt'?1:0)!==1)throw Error('Attach fixed generated sensor refused.');
  if(e.party_tick()!==0)throw Error('Party actual ARM did not start CAP.');
  const partial=diagnostics(e),pendingWitness=observe(e,caseId==='null-sensor'?1:0);
  if(!partial.captureConfigured||!partial.captureTriggered||partial.captureLine!==7||partial.completedCaptureFrames!=='0'||
    caseId==='normal'&&(pendingWitness[0]!==224||pendingWitness[1]!==1))throw Error('Expected actual intermediate seven-line native capture.');
  if(e.party_capture()!==0)throw Error('Native pending CAP checkpoint admitted.');
  if(caseId==='cancel'){
   e.party_generated_clear();
   if(e.party_capture()!==0||!diagnostics(e).captureTriggered)throw Error('Sensor clear bypassed native pending CAP guard.');
   dispose(e);const x=await fresh(base);
   return Object.freeze({model:'pixparty',stamp:'SYNTHETIC TEST ONLY',caseId,partialLines:7,canceledCycles:partial.guestCycles,pendingCheckpointRejected:true,
    rollbackExact:true,rollbackNative:x.receipt,rollbackLcdExact:true,stockScanVerified:false,opticalScanStateConfirmed:false,unlocks:false});
  }
  if(e.party_tick()!==0)throw Error('Party actual ARM did not complete CAP.');
  const done=diagnostics(e),wanted=caseId==='null-sensor'?1:caseId==='corrupt'?2:0,
   terminalWitness=observe(e,wanted),originalWitness=observe(e,0);
  if(done.captureConfigured||done.captureTriggered||done.completedCaptureFrames!=='1'||!terminalWitness.every(n=>n===256)||
    caseId==='corrupt'&&!originalWitness.every(n=>n===255)||caseId==='null-sensor'&&!originalWitness.every(n=>n===1))
    throw Error('Native Party CAP input and actual CPU-copy SRAM differ.');
  e.party_generated_clear();const displaced=await snap(e);
  if(base.native.receipt.guestStateSha256===displaced.native.receipt.guestStateSha256||
    base.native.receipt.flashSha256!==displaced.native.receipt.flashSha256)throw Error('Native Party state/flash invariants failed.');
  dispose(e);const reload=await fresh(displaced);
  if(!observe(reload.e,wanted).every(n=>n===256))throw Error('Fresh actual CPU-copied Party SRAM differs.');
  dispose(reload.e);const rollback=await fresh(base);
  if(!observe(rollback.e,1).every(n=>n===256))throw Error('Party rollback native SRAM differs.');
  const retained=await fresh(displaced);if(!observe(retained.e,wanted).every(n=>n===256))throw Error('Retained displaced actual CPU data differs.');
  return Object.freeze({model:'pixparty',stamp:'SYNTHETIC TEST ONLY',caseId,actualGuestCpuCopiedBytes:256,actualNativeCaptureLines:8,
   nativeTerminalWitness:terminalWitness,originalWitness,originalPixDmaUsed:false,cameraConsentRequested:false,baselineCycles:base.native.receipt.diagnostics.guestCycles,
   terminalCycles:done.guestCycles,pendingCheckpointRejected:true,freshNativeLcdExact:true,freshNativeStateExact:reload.receipt.canonicalGuestStateExact,
   rawNativeCheckpointExact:reload.receipt.rawStateByteIdentical,rollbackExact:rollback.receipt.canonicalGuestStateExact,displacedRetained:true,fullFlashExact:true,
   stockScanVerified:false,opticalScanStateConfirmed:false,unlocks:false});
 }finally{for(const e of guests)dispose(e);for(const q of saved){clearSnapshot(q.native);wipe(q.lcd);}}
}

// The separate generated-only Party executable has no stock boot entry and
// accepts no caller images. Its C sensor has a fixed binary QR matrix; the
// actual ARM guest captures all native YUYV lines and copies every word.
async function runGeneratedPartyTamaCode(options={},coldMode=null,coldSaved=null){
 if(!options||Reflect.ownKeys(options).some(k=>!['binary','caseId'].includes(k))||!Object.hasOwn(options,'binary'))throw Error('Fixed generated Party QR diagnostic only.');
 const d=Object.getOwnPropertyDescriptors(options);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated Party QR plain values only.');
 const caseId=d.caseId?.value??'intact';
 if(!['intact','finder-damaged','cancel'].includes(caseId))throw Error('Fixed generated Party QR case only.');
 const {generatedPartyYuyv}=await import('./pixparty-tamacode-reference.mjs');
 const module=await pinnedModule(d.binary.value,true,true,true),reference=await generatedPartyYuyv(caseId==='finder-damaged'?caseId:'intact'),guests=new Set(),saved=[];
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const dispose=e=>{if(e){guests.delete(e);destroy(e);}};
 async function open(){const e=await instance(module);guests.add(e);if(e.party_flash_input()!==0||e.party_boot(0n)!==0||e.party_generated_start(4)!==1||e.party_model()!==0)throw Error('Fixed Party QR CPU isolation refused.');return e;}
 const frame=e=>view(e,e.party_picture(),128*128*2).slice();
 const read=e=>view(e,e.party_generated_qr_native_pixels(),320*240*2).slice();
 async function snap(e){const q=diagnostics(e);if(q.captureConfigured||q.captureTriggered||q.sensorImageAttached)throw Error('Refuse active Party QR checkpoint.');const native=await snapshot(e),lcd=frame(e),s={native,lcd};saved.push(s);return s;}
 async function fresh(old){const e=await open();loadNative(e,old.native);const now=await snap(e),r=checkFresh(old.native,now.native);if(!same(now.lcd,old.lcd))throw Error('Party QR exact fresh native LCD mismatch.');return {e,receipt:r};}
 try{
  let e=await open(),base=await snap(e);
  if(e.party_generated_qr_sensor(caseId==='finder-damaged'?1:0)!==1)throw Error('Fixed Party QR sensor refused.');
  if(e.party_tick()!==0)throw Error('Native Party capture CPU fault.');
  const partial=diagnostics(e);
  if(!partial.captureConfigured||!partial.captureTriggered||partial.captureLine<1||partial.completedCaptureFrames!=='0'||e.party_capture()!==0)throw Error('Native Party QR initial CAP not pending.');
  if(caseId==='cancel'){
   e.party_generated_clear();if(e.party_capture()!==0||!diagnostics(e).captureTriggered)throw Error('Clearing sensor bypasses native pending capture.');
   dispose(e);const {receipt}=await fresh(base);
   return {stamp:'SYNTHETIC TEST ONLY',model:'pixparty',caseId,partialLines:partial.captureLine,pendingCheckpointRejected:true,rollbackExact:receipt.canonicalGuestStateExact,stockScanVerified:false,opticalScanStateConfirmed:false,unlocks:false};
  }
  let ticks=1,done;
  do{if(ticks++>120||e.party_tick()!==0)throw Error('Actual Party native QR CAP did not finish.');done=diagnostics(e);}while(done.captureConfigured||done.captureTriggered);
  if(done.completedCaptureFrames!=='1')throw Error('Original Party native CAP completion mismatch.');
  e.party_generated_clear();const native=read(e);
  if(!same(native,reference.frame))throw Error('Native Party CPU-copied YUYV differs at '+native.findIndex((x,i)=>x!==reference.frame[i]));
  const displaced=await snap(e);
  if(displaced.native.receipt.flashSha256!==base.native.receipt.flashSha256||displaced.native.receipt.guestStateSha256===base.native.receipt.guestStateSha256)throw Error('Party QR flash/state invariant.');
  dispose(e);const reloaded=await fresh(displaced);
  if(!same(read(reloaded.e),native))throw Error('Fresh native Party QR RAM differs.');
  dispose(reloaded.e);const rolled=await fresh(base);
  if(rolled.e.party_generated_qr_native_pixels()!==0)throw Error('Original native baseline falsely has completed capture.');
  const retained=await fresh(displaced);if(!same(read(retained.e),native))throw Error('Retained native Party QR RAM differs.');
  if(coldMode==='export')return {baseline:base.native.state.slice(),displaced:displaced.native.state.slice()};
  if(coldMode==='verify'){
   const cold=async (name,want)=>{
    const e=await open(),raw=coldSaved[name];let normalized;
    try{
     normalized=normalize(e,raw);
     if(!same(normalized,want.native.normalized))throw Error('Exact fixed generated Party QR cold canonical mismatch.');
     // Native restore verifies the untouched raw stream CRC; host field
     // normalization is for comparison ONLY and is never passed to restore.
     loadNative(e,{...want.native,state:raw});const now=await snap(e);checkFresh(want.native,now.native);
     if(!same(now.lcd,want.lcd))throw Error('Cold Party native LCD mismatch.');
     if(name==='displaced'?!same(read(e),native):e.party_generated_qr_native_pixels()!==0)throw Error('Cold Party native CPU RAM mismatch.');
    }finally{normalized?.fill(0);dispose(e);}
   };
   await cold('displaced',displaced);await cold('baseline',base);
   return {stamp:'SYNTHETIC TEST ONLY',model:'pixparty',coldBaseline:true,coldDisplaced:true,fullFlashExact:true,stockScanVerified:false,unlocks:false};
  }
  return {stamp:'SYNTHETIC TEST ONLY',model:'pixparty',caseId,actualNativeYuyvBytes:native.length,actualNativeCaptureLines:240,
   nativeRamSha256:await sha(native),generatedPayload:reference.payload.slice(),nativeOpticalReference:native,
   terminalCycles:done.guestCycles,nativeFrameTicks:ticks,pendingCheckpointRejected:true,fullFlashExact:true,
   freshNativeStateExact:reloaded.receipt.canonicalGuestStateExact,freshNativeLcdExact:true,rollbackExact:rolled.receipt.canonicalGuestStateExact,displacedRetained:true,
   originalPixDmaUsed:false,stockScanVerified:false,opticalScanStateConfirmed:false,unlocks:false};
 }finally{for(const e of guests)dispose(e);for(const s of saved){clearSnapshot(s.native);wipe(s.lcd);}wipe(reference.frame);wipe(reference.payload);}
}

export async function proveGeneratedPartyTamaCode(options={}){return runGeneratedPartyTamaCode(options);}
async function runPartyQrCold(options,verify){
 const fields=verify?['binary','saved']:['binary'];
 if(!options||Reflect.ownKeys(options).length!==fields.length||!fields.every(k=>Object.hasOwn(options,k)))throw Error('Fixed generated Party QR cold input only.');
 const d=Object.getOwnPropertyDescriptors(options);
 if(Object.values(d).some(x=>!Object.hasOwn(x,'value'))||nativeByteLength(d.binary.value)<1||nativeByteLength(d.binary.value)>1024*1024)throw Error('Fixed generated Party QR cold input only.');
 const binary=new Uint8Array(d.binary.value);let saved;
 try{
  if(verify){
   const s=d.saved.value;if(!s||Reflect.ownKeys(s).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(s,k)))throw Error('Fixed generated Party QR checkpoints only.');
   const f=Object.getOwnPropertyDescriptors(s);
   if(Object.values(f).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)<36||nativeByteLength(x.value)>MAX_STATE))throw Error('Fixed generated Party QR checkpoint size.');
   saved={baseline:new Uint8Array(f.baseline.value),displaced:new Uint8Array(f.displaced.value)};
  }
  return await runGeneratedPartyTamaCode({binary,caseId:'intact'},verify?'verify':'export',saved);
 }finally{binary.fill(0);saved?.baseline.fill(0);saved?.displaced.fill(0);}
}
export async function generatedPartyQrColdFixture(options){return runPartyQrCold(options,false);}
export async function verifyPartyQrCold(options){return runPartyQrCold(options,true);}
