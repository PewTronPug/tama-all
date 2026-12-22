// Actual archived 4U/4U+ S1C33 CPU drives the full fixed generated native
// phone state machine via original UART PN512 MMIO. No physical RF or
// actual Touch Card/app/stock data. Generated non-Tama MIME only.
import {nativeByteLength} from './native-byte-length.mjs';
import {NFC_DEP_SESSION_PINS} from './nfc-pane-dep-session.mjs';
import {openGeneratedDepPhone} from './nfc-dep-phone.mjs';
const PACED_PINS=Object.freeze({fouru:'45f202550ad5c265258970598a5c812c11ce95213ee80ebf7b3c9f999f990247',fouruplus:'361d4a3d61413db55a4a34a90149f982374002e2a02dfb574fda1338716bf653'});
const BASE=0x02000200,RAM=0x800,IRQ_RAM=0xa00,US=20,MIME='application/x-tama-synthetic-diagnostic';
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function crc(bytes){let c=0;for(const b of bytes){c^=b;for(let n=0;n<8;n++)c=(c&1)?(c>>>1)^0x8408:c>>>1;}return [c&255,c>>>8];}
const dep=(pni,pdu)=>[4+pdu.length,0xd4,6,pni,...pdu];
function frames(model){
 const anti=model==='fouru'?[8,81,81,83,91]:[8,81,82,83,88],n3=7+(6+6+MIME.length+300-250);
 return [
  {request:[0x26],n:2,crc:false},
  {request:[0x93,0x20],n:5,crc:false},
  {request:[0x93,0x70,...anti],n:1,crc:true},
  {request:[20,0xd4,0,1,2,3,4,5,6,7,8,9,10,0,0,0,0x32,0x46,0x66,0x6d],n:38,crc:true},
  {request:dep(0,[0,0]),n:6,crc:true},
  {request:dep(1,[0x81,0x84]),n:132,crc:true},
  {request:dep(2,[0x83,4,1,0x10,0x80,0,0,0,0]),n:132,crc:true},
  {request:dep(3,[0x83,0x44,2]),n:n3,crc:true},
  {request:dep(0,[0x83,4,0x13,0x10,0x81,0,0,0,0]),n:7,crc:true}
 ];
}
function program(model){
 const bytes=new Uint8Array(0x800000),v=new DataView(bytes.buffer),code=[];
 v.setUint32(0x400000,BASE,true);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const branch=(op,at)=>{const rel=at-code.length;if(rel<-128||rel>127)throw Error('PN512 native generated branch out of range.');code.push(op|(rel&255));};
 imm(4,0x100);code.push(0xa041); // real native SP
 imm(1,0x300270);imm(2,0);st(1,2);
 imm(1,0x301900);code.push(0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412);
 imm(1,0x300380);const idle=code.length;ld(1,2);code.push(0x7012);branch(0x1a00,idle);
 imm(1,0x300b15);imm(2,1);st(1,2);
 imm(1,0x300b12);imm(3,0x300b11);imm(4,0x300b10);imm(5,RAM);imm(7,IRQ_RAM);
 const receive=()=>{const p=code.length;ld(1,2);code.push(0x7012);branch(0x1800,p);ld(3,6);};
 const send=b=>{imm(2,b);st(4,2);};
 const write=(a,b)=>{send(a);send(b);receive();};
 const read=a=>{send(a|128);receive();};
 for(const f of frames(model)){
  write(4,0x7f);for(const b of f.request)write(9,b);
  write(1,12);write(13,128);
  imm(8,f.n+(f.crc?2:0));
  const loop=code.length,poll=code.length;read(10);code.push(0x6806);branch(0x1800,poll);
  read(9);code.push(0x3556,0x6418);branch(0x1a00,loop);
  const irq=code.length;read(4);code.push(0x7206);branch(0x1800,irq);code.push(0x3576);
  write(1,0);write(4,0x7f);
 }
 imm(1,0x300b15);imm(2,0);st(1,2);
 const terminal=BASE+code.length*2;code.push(0x1e00);
 code.forEach((op,i)=>v.setUint16(0x200+i*2,op,true));return {bytes,terminal,idlePc:BASE+idle*2};
}
function opts(input){
 if(!input||Reflect.ownKeys(input).some(k=>!['hostBinary','phoneBinary','model','fault','transport'].includes(k))||!['hostBinary','phoneBinary','model'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated CPU NFC-DEP model and software only.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated CPU NFC values only.');
 const {model,hostBinary,phoneBinary,fault,transport}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value]));
 if(typeof model!=='string'||!Object.hasOwn(NFC_DEP_SESSION_PINS,model)||!['none','cancel','corrupt',undefined].includes(fault)||!['generated-mode5','paced-mode6',undefined].includes(transport)||nativeByteLength(hostBinary)<1||nativeByteLength(hostBinary)>128*1024||nativeByteLength(phoneBinary)<1||nativeByteLength(phoneBinary)>128*1024)throw Error('Require separate fixed 4U/4U+ long-frame native CPU and phone.');
 return {model,hostBinary:new Uint8Array(hostBinary),phoneBinary:new Uint8Array(phoneBinary),fault:fault??'none',transport:transport??'generated-mode5'};
}
export async function proveGeneratedNfcDepCpu(input={}){
 const {model,hostBinary,phoneBinary,fault,transport}=opts(input),paced=transport==='paced-mode6',plus=model==='fouruplus',family=plus?'CCP1':'4UQ1',head=plus?60:32,
  {bytes,terminal,idlePc}=program(model),guests=new Set(),snapshots=[],trace=frames(model);
 const need=(x,msg)=>{if(!x)throw Error('Generated native NFC CPU: '+msg);};
 const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
 let phone;
 try{
  need(await sha(hostBinary)===(paced?PACED_PINS[model]:NFC_DEP_SESSION_PINS[model]),'model native '+(paced?'paced mode-6':'mode-5')+' pin mismatch');
  const module=await WebAssembly.compile(hostBinary),exports=WebAssembly.Module.exports(module).map(x=>x.name);need(!WebAssembly.Module.imports(module).length,'unexpected host imports');
  if(paced)need(!exports.some(x=>x.startsWith('nfc_ix_'))&&exports.includes('nfc_pane_offer_paced')&&exports.includes('nfc_pane_paced_consumed'),'paced capture ABI has unexpected direct guest probes');
  const hash=Uint8Array.from((await sha(bytes)).match(/../g),x=>parseInt(x,16));
  const api=e=>({tick:plus?e.color_tick:e.fouru_tick,keys:plus?e.color_keys:e.fouru_keys,cycles:plus?e.color_cycles:e.fouru_cycles,frame:plus?e.color_frame:e.fouru_frame,blob:plus?e.color_blob:e.fouru_snap_io,rom:plus?e.color_rom:e.fouru_rom_input,digest:plus?e.color_digest:e.fouru_sha_input});
  async function open(){const {exports:e}=await WebAssembly.instantiate(module);e._initialize();guests.add(e);
   if(!paced)need(e.nfc_ix_model()===(plus?5:4),'model native constructor mismatch');const a=api(e);view(e,a.rom(),bytes.length).set(bytes);view(e,a.digest(),32).set(hash);
   need(e.nfc_pane_open()===1,'native CPU boot refused');return e;}
  function close(e){if(guests.delete(e)){e.nfc_pane_abort();new Uint8Array(e.memory.buffer).fill(0);}}
  function snap(e){const a=api(e),n=e.nfc_pane_save();need(n>64,'native detached checkpoint refused');
   const raw=view(e,a.blob(),n).slice(),lcd=view(e,a.frame(),65536).slice(),v=new DataView(raw.buffer);
   need(String.fromCharCode(...raw.subarray(0,4))===family,'native checkpoint family differs');
   const flash=plus?raw.slice(28,60):raw.slice(32+v.getUint32(8,true),raw.length-4);
   if(plus)need(v.getUint32(20,true)===0&&v.getUint32(24,true)===0,'CCP1 internal NOR mutation');
   else{const f=new DataView(flash.buffer);need(String.fromCharCode(...flash.subarray(0,4))==='4UF4'&&f.getUint32(4,true)===0&&f.getUint32(8,true)===0&&f.getUint32(12,true)===0,'4UQ1 internal NOR mutation');}
   const q={raw,lcd,flash,cycles:String(a.cycles()),pc:v.getUint32(head+88,true),cursor:v.getUint32(head+20,true),irqCursor:v.getUint32(head+28,true),
    data:[...raw.subarray(head+8588,head+8588+445)],irq:[...raw.subarray(head+8588+0x200,head+8588+0x209)]};snapshots.push(q);return q;}
  async function fresh(s){const e=await open(),a=api(e);view(e,a.blob(),s.raw.length).set(s.raw);need(e.nfc_pane_restore(s.raw.length)===1,'native fresh restore refused');
   const q=snap(e);need(eq(q.raw,s.raw)&&eq(q.lcd,s.lcd)&&q.cycles===s.cycles&&q.pc===s.pc,'native fresh exact checkpoint/LCD differs');return e;}
  const e=await open(),a=api(e);a.tick(US);const base=snap(e);
  need(base.cycles==='600'&&base.pc>=idlePc&&base.pc<idlePc+6&&base.data.every(x=>x===0),'native baseline not quiet');
  phone=await openGeneratedDepPhone({model,binary:phoneBinary});need(e.nfc_pane_begin()===1&&!e.nfc_pane_save(),'native active pane admission mismatch');
  a.keys(1);
  let steps=0,turn=0,pending=null,maxDeliveryOvershoot=0,lastDeliveryAt=0,corrupted=false,finishedPhone=false;
  const expectedFrames=[],expectedRaw=[];
  for(;steps<2000;steps++){
   a.tick(US);if(steps===0)a.keys(0);
   need(e.nfc_pane_state()===1,'native CPU/PN512 state fault '+JSON.stringify({turn,steps,cycles:String(a.cycles())}));
   const cycle=Number(a.cycles());
   if(pending&&cycle<pending.at+9000)need(phone.advance(cycle)===1&&phone.delivery()===null,'native phone early delivery accepted');
   if(pending&&cycle>=pending.at+9000){
    const when=pending.at+9000;need(phone.advance(when-1)===1&&phone.delivery()===null,'native phone one-cycle early delivery');need(phone.advance(when)===2,'phone native deadline missed');
    const actual=phone.delivery();need(eq(actual,pending.bytes),'phone delivered different plan');
    maxDeliveryOvershoot=Math.max(maxDeliveryOvershoot,cycle-when);need(cycle===when,'native generated phone/host deadline skew');lastDeliveryAt=when;pending=null;
   }
   const n=e.nfc_pane_take();
   if(n){
    need(n<=64&&!pending&&turn<9,'native TX arrived before prior phone delivery or exceeded session');
    turn++;const f=trace[turn-1],tx=view(e,e.nfc_pane_io(),n).slice();
    need(e.nfc_pane_turn()===turn&&eq(tx,f.request),'actual native CPU request mismatch turn '+turn+' '+JSON.stringify([...tx]));
    const plan=phone.request(turn,tx,cycle);need(plan&&plan.bytes.length===f.n&&plan.crc===f.crc&&plan.delay===9000&&(paced||e.nfc_ix_frame_delay()===9000&&e.nfc_ix_rf_byte_cycles()===1132),'native phone plan mismatch');
    const offered=plan.bytes.slice();if(fault==='corrupt'&&turn===6){offered[80]^=1;corrupted=true;}
    expectedFrames.push([...plan.bytes]);expectedRaw.push(...offered,...(plan.crc?crc(offered):[]));
    view(e,e.nfc_pane_io(),offered.length).set(offered);
    const offer=()=>paced?e.nfc_pane_offer_paced(turn,offered.length,plan.crc?1:0,9000):e.nfc_ix_offer_air(turn,offered.length,plan.crc?1:0);
    need(offer()===1&&!offer(),'native frame scheduling/duplicate guard mismatch');
    pending={at:cycle,bytes:plan.bytes};
   }
   // At least 71 arrivals have become due (64-byte FIFO cannot hold them),
   // while receiving has not completed. Native state healthy therefore
   // establishes an actual lower bound of seven guest FIFO reads.
   if(fault==='cancel'&&turn===6&&!pending&&cycle>=lastDeliveryAt+1132*70&&(paced?e.nfc_pane_paced_completed()===5:!e.nfc_ix_rf_irq())){
    const consumed=paced?e.nfc_pane_paced_consumed():null;
    if(paced)need(consumed>58&&consumed<192,'native partial long frame actual FIFO consumption not bounded');
    need(!e.nfc_pane_save()&&e.nfc_pane_abort()===1&&e.nfc_pane_state()===2&&!e.nfc_pane_save(),'native long frame cancellation failed');
    close(e);const rollback=await fresh(base);close(rollback);
    return {stamp:'SYNTHETIC TEST ONLY',model,format:family,fault,refused:true,partialTurn:6,minimumScheduledBytes:71,minimumNativeReads:7,canceledCycles:String(cycle),...(paced?{nativeConsumedAtCancel:consumed,transport}:{}),rollbackExact:true,stockVerified:false,unlocks:false};
   }
   if(turn===9&&!pending&&!finishedPhone){need(phone.finish(),'native phone did not finish nine-turn session');finishedPhone=true;}
   if(finishedPhone&&e.nfc_pane_finish()===1){
    // Finish can only succeed after actual CPU Idle/IRQ-clear and host queue quiet.
    // Let final native IR enable clear and self-loop run while detached.
    for(let k=0;k<3;k++)a.tick(US);
    break;
   }
  }
  need(steps<2000&&turn===9&&finishedPhone&&expectedRaw.length===445,'native generated CPU protocol did not finish '+JSON.stringify({steps,turn,n:expectedRaw.length,cycles:String(a.cycles())}));
  const nativeCounters=paced?{completedTurns:e.nfc_pane_paced_completed(),receiveBytes:e.nfc_pane_paced_consumed()}:null;
  if(paced)need(nativeCounters.completedTurns===9&&nativeCounters.receiveBytes===445,'paced native FIFO counters differ '+JSON.stringify(nativeCounters));
  const end=snap(e);
  need(eq(end.flash,base.flash),'native internal NOR state differed');
  need(end.pc===terminal&&end.cursor===RAM+445&&end.irqCursor===IRQ_RAM+9&&eq(end.data,expectedRaw)&&end.irq.every(x=>x===96),'actual native S1C33 SRAM/IRQ terminal mismatch '+JSON.stringify({pc:end.pc,terminal,cursor:end.cursor,irqCursor:end.irqCursor,irq:end.irq,cycles:end.cycles,hit:end.data.findIndex((x,i)=>x!==expectedRaw[i])}));
  // Parse native-written raw frames, not the phone reference buffer.
  let off=0;const observed=trace.map(f=>{const at=off;off+=f.n+(f.crc?2:0);const data=end.data.slice(at,at+f.n);if(f.crc)need(eq(end.data.slice(at+f.n,off),crc(data)),'actual native SRAM CRC differs');return data;});
  const record=Uint8Array.of(...observed.slice(5,8).flatMap(v=>v.slice(7))),v=new DataView(record.buffer);
  const semantic=record[0]===0x10&&record[1]===2&&v.getUint32(2)===record.length-6&&record[6]===0xc2&&record[7]===MIME.length&&v.getUint32(8)===300&&new TextDecoder().decode(record.subarray(12,12+MIME.length))===MIME&&eq(record.subarray(12+MIME.length),Uint8Array.from({length:300},(_,i)=>i^0xa5));
  if(fault==='corrupt')need(corrupted&&!semantic&&!eq(observed[5],expectedFrames[5]),'Corrupt generated native CPU content not refused');
  else need(semantic&&observed.every((x,i)=>eq(x,expectedFrames[i])),'Native generated CPU semantic content mismatch');
  close(e);const restore=await fresh(end),rollback=await fresh(base),retained=snap(restore);need(eq(retained.raw,end.raw)&&eq(retained.lcd,end.lcd),'native displaced changed during rollback');close(restore);close(rollback);
  return {stamp:'SYNTHETIC TEST ONLY',model,format:family,fault,actualGuestCpu:true,nativePhoneStateMachine:true,protocolTurns:turn,nativeRxBytes:445,generatedContentBytes:300,acceptedDiagnostic:fault==='none',
   nativeContentSha256:await sha(record.subarray(12+MIME.length)),nativeFull134ByteFrames:2,nativeIrq:end.irq,internalNorUnchanged:true,terminalCycles:end.cycles,terminalPC:end.pc,maxDeliveryOvershoot,steps:steps+4,
   freshNativeExact:true,rollbackExact:true,displacedRetained:true,...(paced?{transport,nativeCounters}:{}),stockVerified:false,unlocks:false};
 }finally{phone?.free();for(const e of guests){e.nfc_pane_abort();new Uint8Array(e.memory.buffer).fill(0);}for(const s of snapshots){s.raw.fill(0);s.lcd.fill(0);s.flash.fill(0);}bytes.fill(0);hostBinary.fill(0);phoneBinary.fill(0);}
}
