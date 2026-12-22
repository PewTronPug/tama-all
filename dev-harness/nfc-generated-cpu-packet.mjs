// Fixed generated native S1C33 CPU programs through the distinct current
// 4U/4U+ paced PN512 candidates. No physical RF or retail protocol inferred.
import {openDisposablePacedNfcPane} from './nfc-pane-paced-stock.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const US=20,RAM=0x800,BASE=0x02000200;
const requests=[[0x31,0x52,0xa7,0x00],[0x82,0x44,0xfe,0x65]];
const responses=[[0x16,0x35,0x98,0x22,0x01,0x61,0x90,0xfd,0x45,0xc3,0x73,0x84],[0xd1,0x8c,0xf2,0x0e,0x57,0x9a,0x68,0x7b,0xc0,0x17,0x69,0x2f]];
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const format=model=>model==='fouru'?'4UQ1':'CCP1';
function crc(bytes){let c=0;for(const b of bytes){c^=b;for(let n=0;n<8;n++)c=(c&1)?(c>>>1)^0x8408:c>>>1;}return [c&255,c>>>8];}
function generatedProgram(){
 const bytes=new Uint8Array(0x800000),v=new DataView(bytes.buffer),code=[];
 v.setUint32(0x400000,BASE,true);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const branch=(op,target)=>code.push(op|((target-code.length)&255));
 // Valid archived RTC calendar and ordinary native button gate before
 // PN512 host interface. Baseline can be captured with pane detached.
 imm(4,0x100);code.push(0xa041); // actual CPU initializes native SP for 4UQ1 preflight
 imm(1,0x300270);imm(2,0);st(1,2); // native IRQ recalculation via original MMIO
 imm(1,0x301900);code.push(0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412);
 imm(1,0x300380);const wait=code.length;ld(1,2);code.push(0x7012);branch(0x1a00,wait);
 // S1C33 CPU, not a host-side test probe, drives UART registers.
 imm(1,0x300b15);imm(2,1);st(1,2);
 imm(1,0x300b12);imm(3,0x300b11);imm(4,0x300b10);imm(5,RAM);imm(7,0x900);
 const receive=()=>{const p=code.length;ld(1,2);code.push(0x7012);branch(0x1800,p);ld(3,6);};
 const send=b=>{imm(2,b);st(4,2);};
 const write=(a,b)=>{send(a);send(b);receive();};
 const read=a=>{send(a|128);receive();};
 for(const req of requests){
  write(4,0x7f); // native ComIrq clear
  for(const b of req)write(9,b); // actual CPU write FIFODataReg and read reply
  write(1,12);write(13,128); // actual CPU Transceive and StartSend
  for(let i=0;i<14;i++){
   const p=code.length;read(10);code.push(0x6806);branch(0x1800,p); // cmp FIFOLevel,0; wait if empty
   read(9);code.push(0x3556); // actual FIFO read and store into A0RAM
  }
  const irq=code.length;read(4);code.push(0x7206);branch(0x1800,irq);code.push(0x3576); // actual CPU TX+RX high IRQ flags witness
  write(1,0);write(4,0x7f);
 }
 imm(1,0x300b15);imm(2,0);st(1,2);
 const terminal=BASE+code.length*2;code.push(0x1e00);
 code.forEach((op,i)=>v.setUint16(0x200+i*2,op,true));return {bytes,terminal,idlePc:BASE+wait*2};
}
function witness(s,expected){const hits=[];for(let i=0;i+expected.length<=s.length-4;i++)if(s[i]===expected[0]&&eq([...s.subarray(i,i+expected.length)],expected))hits.push(i);return hits;}
// Generated native receiver only. Separate signed host responder may return
// the two fixed diagnostic responses; no arbitrary payload/CRC/timing.
export async function openGeneratedNfcCpuReceiver(input={}){
 if(!input||Reflect.ownKeys(input).length!==2)throw Error('Only generated PN512 software and exact model accepted.');
 const d=Object.getOwnPropertyDescriptors(input);
 if(!d.binary||!d.model||!Object.hasOwn(d.binary,'value')||!Object.hasOwn(d.model,'value'))throw Error('Generated PN512 receiver fields must be plain values.');
 const {binary,model}={binary:d.binary.value,model:d.model.value};
 if(!['fouru','fouruplus'].includes(model)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)throw Error('Invalid generated PN512 model or software.');
 return buildNfcReceiver(new Uint8Array(binary),model,new WeakMap());
}
async function buildNfcReceiver(binary,model,lineage,restore=null){
 const {bytes,terminal,idlePc}=generatedProgram();let g,firmwareSha256,traceSha256;
 try{
  firmwareSha256=await sha(bytes);traceSha256=await sha(new TextEncoder().encode('generated-cpu-pn512-packet-v1:'+model));
  g=await openDisposablePacedNfcPane({binary,firmware:bytes,review:{model,format:format(model),firmwareSha256,traceSha256},disposableConsent:true});
 }finally{bytes.fill(0);}
 let live=true,started=false,aborted=false,ended=restore?.kind==='terminal',pressPending=false,steps=0,offered=0,pending=null,taken=false;
 const active=()=>{if(!live)throw Error('Generated PN512 receiver closed.');};
 const diagnose=()=>{
  active();if(aborted||g.state()!=='detached')throw Error('Generated PN512 checkpoint requires quiet detached receiver.');
  const raw=g.capture(),head=model==='fouru'?32:60,v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),pc=v.getUint32(head+88,true),cycles=g.cycles(),received=[...raw.subarray(head+8588,head+8588+28)],irq=[...raw.subarray(head+8588+0x100,head+8588+0x102)];
  const family=String.fromCharCode(...raw.subarray(0,4))===format(model);
  const expected=responses.flatMap(r=>[...r,...crc(r)]);
  const kind=family&&cycles===600n&&pc>=idlePc&&pc<idlePc+6&&received.every(x=>x===0)?'baseline':
   family&&pc===terminal&&v.getUint32(head+20,true)===RAM+28&&v.getUint32(head+24,true)===4&&v.getUint32(head+28,true)===0x902&&eq(irq,[96,96])?'terminal':'incomplete';
  const exact=kind==='baseline'||kind==='terminal'&&cycles===44401n&&eq(received,expected);
  return {raw,kind,exact,pc,cycles:String(cycles),received,rxIrqWitness:irq,format:format(model)};
 };
 const canonical=()=>{const data=diagnose();if(!data.exact||data.kind==='baseline'&&started){data.raw.fill(0);throw Error('Generated PN512 exact native response checkpoint mismatch.');}return data;};
 try{
  if(restore)g.restore(restore.raw);else g.tick(US);const current=canonical();
  try{if(restore?(current.kind!==restore.kind||!eq(current.raw,restore.raw)):current.kind!=='baseline')throw Error('Generated PN512 exact initial/restore mismatch.');}
  finally{current.raw.fill(0);}
 }catch(e){g.free();throw e;}
 return Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',model,format:format(model),profile:'generated-pn512-cpu-two-turn-v1',firmwareSha256,traceSha256,terminal,
  start(){active();if(started||ended||aborted||g.state()!=='detached'||g.cycles()!==600n||!g.begin())throw Error('Generated PN512 requires fresh explicit receiver start.');started=true;g.input(1);pressPending=true;},
  tick(us=US){active();if(!started||aborted||ended||pending||us!==US||steps>=73)throw Error('Generated PN512 receiver requires exact active 20us slice and no unresolved host response.');
   g.tick(us);steps++;if(pressPending){g.input(0);pressPending=false;}
   if(g.state()==='discard-required'){aborted=true;return;}
   const tx=g.take();
   if(tx){
    if(tx.turn!==offered+1||!eq(tx.bytes,requests[offered])){g.abort();aborted=true;throw Error('Generated PN512 actual CPU TX request mismatch.');}
    pending={turn:tx.turn,bytes:new Uint8Array(tx.bytes)};taken=false;
   }
  },
  take(){active();if(!pending||taken)return null;taken=true;return {turn:pending.turn,bytes:new Uint8Array(pending.bytes)};},
  offer(turn,bytes){active();if(!started||ended||aborted||!pending||!taken||turn!==pending.turn||nativeByteLength(bytes)!==12)throw Error('Generated PN512 requires matching native request and one fixed response.');
   const copy=new Uint8Array(bytes);
   try{
    const expected=responses[turn-1],corrupt=turn===1?[expected[0]^1,...expected.slice(1)]:null;
    if(!eq(copy,expected)&&!(corrupt&&eq(copy,corrupt)))throw Error('Only exact generated PN512 response or designated corrupt bit allowed.');
    if(!g.offer(turn,copy,true,3000))return false;
    pending.bytes.fill(0);pending=null;taken=false;offered++;return true;
   }finally{copy.fill(0);}
  },
  finish(){active();const c=g.consumption();if(!started||ended||aborted||pending||steps!==73||offered!==2||c.completedTurns!==2||c.receiveBytes!==28||!g.finish())return false;ended=true;return true;},
  abort(){active();if(aborted||ended)return false;if(pressPending){g.input(0);pressPending=false;}if(started&&!g.abort())return false;pending?.bytes.fill(0);pending=null;aborted=true;return true;},
  consumption(){active();return g.consumption();},state(){active();return aborted?'discard-required':g.state();},cycles(){active();return g.cycles();},frame(){active();return g.frame();},
  inspect(){const r=canonical();try{const {raw,...out}=r;return out;}finally{r.raw.fill(0);}},
  inspectDiagnostic(){const r=diagnose();try{const {raw,...out}=r;return out;}finally{r.raw.fill(0);}},
  checkpoint(){const r=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY',kind:r.kind,format:format(model)});lineage.set(token,r);return token;},
  releaseCheckpoint(token){const r=lineage.get(token);if(r){r.raw.fill(0);lineage.delete(token);}},
  async rebuild(token){if(live&&(pending||aborted||g.state()!=='detached'))throw Error('Discard active or canceled generated PN512 receiver before restore.');const r=lineage.get(token);if(!r)throw Error('Unknown, released or different generated PN512 checkpoint.');const copy=new Uint8Array(r.raw);try{const fresh=await buildNfcReceiver(binary,model,lineage,{kind:r.kind,raw:copy});if(lineage.get(token)!==r){fresh.free();throw Error('Generated PN512 checkpoint released during rebuild.');}return fresh;}finally{copy.fill(0);}},
  matchesCheckpoint(token){const p=lineage.get(token);if(!p)throw Error('Unknown, released or different generated PN512 checkpoint.');const r=canonical();try{return r.kind===p.kind&&eq(r.raw,p.raw);}finally{r.raw.fill(0);}},
  free(){if(live){live=false;pending?.bytes.fill(0);pending=null;g.free();}}
 });
}
export async function proveGeneratedNfcCpuPacket(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','model','fault'].includes(k))||!Object.hasOwn(input,'binary')||!Object.hasOwn(input,'model'))throw Error('Fixed generated 4U/4U+ native software and model only.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated NFC diagnostic fields must be plain values.');
 const binary=d.binary.value,model=d.model.value,fault=d.fault?.value??'none';
 if(!['fouru','fouruplus'].includes(model)||!['none','cancel','corrupt'].includes(fault)||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)throw Error('Invalid generated NFC model or diagnostic.');
 const wasm=new Uint8Array(binary),{bytes,terminal,idlePc}=generatedProgram(),guests=[],snapshots=[];
 try{
  const firmwareSha256=await sha(bytes),traceSha256=await sha(new TextEncoder().encode('generated-cpu-pn512-packet-v1:'+model));
  const open=async()=>{const g=await openDisposablePacedNfcPane({binary:wasm,firmware:bytes,review:{model,format:format(model),firmwareSha256,traceSha256},disposableConsent:true});guests.push(g);return g;};
  const g=await open();g.tick(US);const baseline=g.capture(),lcd=g.frame(),start=g.cycles();snapshots.push(baseline);
  if(String.fromCharCode(...baseline.subarray(0,4))!==format(model))throw Error('Generated NFC baseline family mismatch.');
  if(!g.begin())throw Error('Generated NFC pane begin refused.');g.input(1);
  let offered=0,steps=0;
  for(;steps<500;steps++){
   g.tick(US);if(steps===0)g.input(0);
   const tx=g.take();
   if(tx){
    if(tx.turn!==offered+1||!eq([...tx.bytes],requests[offered]))throw Error('Native PN512 generated CPU request mismatch: '+JSON.stringify({turn:tx.turn,bytes:[...tx.bytes]}));
    const response=Uint8Array.from(responses[offered]);if(fault==='corrupt'&&offered===0)response[0]^=1;
    if(!g.offer(tx.turn,response,true,3000))throw Error('Native PN512 generated response refused.');offered++;
   }
   if(g.state()==='discard-required')throw Error('Native PN512 generated CPU fault.');
   const c=g.consumption();
   if(fault==='cancel'&&c.receiveBytes>0&&c.receiveBytes<14){
    const at=g.cycles();if(!g.abort()||g.state()!=='discard-required'||g.cycles()!==at)throw Error('Generated PN512 cancellation failed.');
    let refused=false;try{g.capture();}catch{refused=true;}if(!refused)throw Error('Canceled PN512 admitted checkpoint.');
    g.free();const rolled=await open();rolled.restore(baseline);const state=rolled.capture();snapshots.push(state);
    if(!eq(state,baseline)||!eq(rolled.frame(),lcd)||rolled.cycles()!==start)throw Error('Generated PN512 canceled rollback mismatch.');
    return {stamp:'SYNTHETIC TEST ONLY',model,format:format(model),fault,refused:true,quarantined:true,partialConsumed:c.receiveBytes,rollbackExact:true,stockVerified:false,unlocks:false};
   }
   if(c.completedTurns===2&&c.receiveBytes===28)break;
  }
  if(steps===500)throw Error('Native PN512 generated CPU bounded timeout: '+JSON.stringify({offered,consumption:g.consumption(),state:g.state(),cycles:String(g.cycles()),terminal,idlePc}));
  // Complete the guest's explicit native Idle and ComIrq clear commands.
  for(let i=0;i<4;i++)g.tick(US);
  const counters=g.consumption(),cycles=g.cycles();
  if(!g.finish())throw Error('Native PN512 generated terminal not quiet: '+JSON.stringify({offered,counters,cycles:String(cycles)}));
  const terminalState=g.capture(),frame=g.frame();snapshots.push(terminalState);
  const expected=responses.flatMap((r,i)=>{const p=[...r];if(fault==='corrupt'&&i===0)p[0]^=1;return [...p,...crc(p)];});
  const hits=witness(terminalState,expected),head=model==='fouru'?32:60,v=new DataView(terminalState.buffer,terminalState.byteOffset,terminalState.byteLength),pc=v.getUint32(head+88,true);
  if(hits.length!==1||hits[0]!==head+8588||pc!==terminal||v.getUint32(head+20,true)!==RAM+28||v.getUint32(head+24,true)!==4||!eq([...terminalState.subarray(head+8588+0x100,head+8588+0x102)],[96,96])||v.getUint32(head+28,true)!==0x902)throw Error('Native PN512 CPU SRAM witness mismatch: '+JSON.stringify({hits,pc,terminal,r5:v.getUint32(head+20,true),r6:v.getUint32(head+24,true),r7:v.getUint32(head+28,true),irq:[...terminalState.subarray(head+8588+0x100,head+8588+0x102)],cycles:String(cycles),offered,counters}));
  g.free();const rolled=await open();rolled.restore(baseline);const rolledState=rolled.capture();snapshots.push(rolledState);
  if(!eq(rolledState,baseline)||!eq(rolled.frame(),lcd)||rolled.cycles()!==start)throw Error('Native PN512 exact baseline rollback mismatch.');
  if(fault==='corrupt'){
   if(witness(terminalState,responses.flatMap(r=>[...r,...crc(r)])).length)throw Error('Generated corruption not observed.');
   return {stamp:'SYNTHETIC TEST ONLY',model,format:format(model),fault,refused:true,nativeRamMismatch:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  const fresh=await open();fresh.restore(terminalState);const freshState=fresh.capture();snapshots.push(freshState);
  if(!eq(freshState,terminalState)||!eq(fresh.frame(),frame)||fresh.cycles()!==cycles)throw Error('Native PN512 exact terminal restore mismatch.');
  return {stamp:'SYNTHETIC TEST ONLY',model,format:format(model),requests,received:expected,ramWitnessOffset:hits[0],nativePc:pc,rxIrqWitness:[...terminalState.subarray(head+8588+0x100,head+8588+0x102)],baselineCycles:String(start),terminalCycles:String(cycles),steps:steps+5,consumption:counters,freshNativeExact:true,rollbackExact:true,displacedRetained:true,stockVerified:false,unlocks:false};
 }finally{guests.forEach(g=>g.free());snapshots.forEach(s=>s.fill(0));bytes.fill(0);wasm.fill(0);}
}
