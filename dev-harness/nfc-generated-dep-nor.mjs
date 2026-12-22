// Actual archived 4U/4U+ S1C33 CPU drives the full fixed generated native
// phone state machine via original UART PN512 MMIO, CPU validates and
// copies native received bytes before actual RAM-executed NOR program.
// No physical RF or actual Touch Card/app/stock data. Non-Tama MIME only.
import {nativeByteLength} from './native-byte-length.mjs';
import {openGeneratedDepPhone} from './nfc-dep-phone.mjs';
const PACED_PINS=Object.freeze({fouru:'45f202550ad5c265258970598a5c812c11ce95213ee80ebf7b3c9f999f990247',fouruplus:'361d4a3d61413db55a4a34a90149f982374002e2a02dfb574fda1338716bf653'});
const REFERENCE_PINS=Object.freeze({fouru:'1fedcc3b4f1b6d0f237b6c0ed771162a3982be197e92681d6459f8b8986697a1',fouruplus:'56887db5f23ad3bbd00710dfe2ba3b16cc57057f8b94fef81db596f86c1dd482'});
const ROM_PINS=Object.freeze({fouru:'502c8b58fe19124abbc8525ed277357cd4e5eea09846518dbbdfe9f314aa5a02',fouruplus:'a360aafcc8c90f3cdfc3669a7b825c8ae9909a74a2be7732a478515c2f93c4dd'});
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
async function fixedReference(model,phoneBinary){
 const phone=await openGeneratedDepPhone({model,binary:phoneBinary});
 try{
  let raw=[],off=0,segments=[];
  for(const [i,f] of frames(model).entries()){
   const cycle=10000+i*20000,plan=phone.request(i+1,Uint8Array.from(f.request),cycle);
   if(!plan||plan.bytes.length!==f.n||plan.crc!==f.crc||phone.advance(cycle+9000)!==2||!eq(phone.delivery(),plan.bytes))throw Error('Fixed native phone reference failed');
   if(i>=5&&i<=7)segments.push([off+7,f.n-7]);
   raw.push(...plan.bytes,...(f.crc?crc(plan.bytes):[]));off=raw.length;
  }
  if(!phone.finish()||raw.length!==445)throw Error('Fixed native reference incomplete.');
  let skip=12+MIME.length;segments=segments.flatMap(([at,n])=>{const cut=Math.min(skip,n);skip-=cut;return n===cut?[]:[[at+cut,n-cut]];});
  if(skip||segments.reduce((a,x)=>a+x[1],0)!==300||!eq(segments.flatMap(([at,n])=>raw.slice(at,at+n)),Uint8Array.from({length:300},(_,i)=>i^0xa5)))throw Error('Fixed generated payload geometry mismatch.');
  return {raw:Uint8Array.from(raw),segments};
 }finally{phone.free();}
}
function program(model,reference){
 const slot=model==='fouru'?0x5b0000:0x5c0000;
 const bytes=new Uint8Array(0x800000),v=new DataView(bytes.buffer),code=[];
 v.setUint32(0x400000,BASE,true);bytes.fill(255,slot,slot+8192);bytes.set(reference.raw,0x2000);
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
 // Validate all 445 native-written radio bytes against an immutable
 // generated reference BEFORE copying payload or admitting any NOR write.
 imm(1,RAM);imm(3,0x02002000);imm(8,445);
 const verify=code.length;code.push(0x2516,0x2537,0x2a76);const err=code.length;code.push(0);
 code.push(0x6418);branch(0x1a00,verify);const jump=code.length;code.push(0);
 const reject=code.length;imm(10,0xe1);const rejectPc=BASE+code.length*2;code.push(0x1e00);
 const valid=code.length;code[err]=0x1a00|((reject-err)&255);code[jump]=0x1e00|((valid-jump)&255);
 // Copy only the actual native received payload across the segmented
 // NFC buffers into contiguous RAM, not the immutable reference.
 imm(5,0x1800);
 for(const [at,n] of reference.segments){imm(1,RAM+at);imm(8,n);const loop=code.length;code.push(0x2516,0x3556,0x6418);branch(0x1a00,loop);}
 // Native NOR routine resides in RAM, with no busy flash fetch/data read.
 const copyRoutine=code.length;imm(1,0x02002400);imm(5,0x1000);const countPatch=code.length;imm(8,0);
 const copy=code.length;code.push(0x2516,0x3556,0x6418);branch(0x1a00,copy);
 imm(10,0xa1);imm(1,0x300380);const wait=code.length;ld(1,2);code.push(0x7022);branch(0x1a00,wait);
 imm(1,0x1000);code.push(0x0681);const boot=code.slice();code.length=0;
 // Original native NOR unlock/program sequence. Readback goes to
 // disjoint SRAM 0xb00; only actual staged payload is the input.
 imm(1,0x1800);imm(3,0x02000000+slot);imm(4,0x02000aaa);imm(7,0x02000554);imm(5,0xb00);imm(8,300);
 const loop=code.length;code.push(0x2516);imm(2,0xaa);st(4,2);imm(2,0x55);st(7,2);imm(2,0xa0);st(4,2);st(3,6);
 ld(3,2);ld(3,2);ld(3,2);code.push(0x2536,0x3556,0x6418);branch(0x1a00,loop);
 imm(10,0xa2);const terminal=0x1000+code.length*2;code.push(0x1e00);const routine=code.slice();
 code.length=0;imm(8,routine.length*2);boot.splice(countPatch,3,...code);
 boot.forEach((op,i)=>v.setUint16(0x200+i*2,op,true));routine.forEach((op,i)=>v.setUint16(0x2400+i*2,op,true));
 if(0x200+boot.length*2>=0x2000||copyRoutine>=boot.length)throw Error('Generated native code range overlap');
 return {bytes,slot,terminal,rejectPc,waitPc:BASE+wait*2,idlePc:BASE+idle*2};
}
function opts(input){
 if(!input||Reflect.ownKeys(input).some(k=>!['hostBinary','phoneBinary','model','fault','transport'].includes(k))||!['hostBinary','phoneBinary','model'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated CPU NFC-DEP model and software only.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Generated CPU NFC values only.');
 const {model,hostBinary,phoneBinary,fault,transport}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value]));
 if(typeof model!=='string'||!Object.hasOwn(PACED_PINS,model)||!['none','cancel','corrupt','cancel-validated','cancel-program',undefined].includes(fault)||!['paced-mode6',undefined].includes(transport)||nativeByteLength(hostBinary)<1||nativeByteLength(hostBinary)>128*1024||nativeByteLength(phoneBinary)<1||nativeByteLength(phoneBinary)>128*1024)throw Error('Require separate fixed generated 4U/4U+ long-frame native CPU and phone.');
 return {model,hostBinary:new Uint8Array(hostBinary),phoneBinary:new Uint8Array(phoneBinary),fault:fault??'none',transport:'paced-mode6'};
}
async function run(input={},mode="receipt",saved=null){
 const {model,hostBinary,phoneBinary,fault,transport}=opts(input),plus=model==='fouruplus',family=plus?'CCP1':'4UQ1',head=plus?60:32,
  reference=await fixedReference(model,phoneBinary),{bytes,slot,terminal,rejectPc,waitPc,idlePc}=program(model,reference),guests=new Set(),snapshots=[],trace=frames(model);
 if(mode!=='receipt'&&fault!=='none')throw Error('Only exact positive generated cold fixture.');
 const need=(x,msg)=>{if(!x)throw Error('Generated native NFC CPU: '+msg);};
 const view=(e,p,n)=>new Uint8Array(e.memory.buffer,p,n);
 let phone;
 try{
  need(await sha(hostBinary)===PACED_PINS[model],'model native paced mode-6 pin mismatch');
  const module=await WebAssembly.compile(hostBinary),exports=WebAssembly.Module.exports(module).map(x=>x.name);need(!WebAssembly.Module.imports(module).length,'unexpected host imports');
  need(!exports.some(x=>x.startsWith('nfc_ix_'))&&exports.includes('nfc_pane_offer_paced')&&exports.includes('nfc_pane_paced_consumed'),'paced capture ABI has unexpected direct guest probes');
  const nativeGeneratedRomSha256=await sha(bytes),referenceRawSha256=await sha(reference.raw),hash=Uint8Array.from(nativeGeneratedRomSha256.match(/../g),x=>parseInt(x,16));
  need(nativeGeneratedRomSha256===ROM_PINS[model]&&referenceRawSha256===REFERENCE_PINS[model],'Generated reference/ROM pin mismatch');
  const api=e=>({tick:plus?e.color_tick:e.fouru_tick,keys:plus?e.color_keys:e.fouru_keys,cycles:plus?e.color_cycles:e.fouru_cycles,frame:plus?e.color_frame:e.fouru_frame,blob:plus?e.color_blob:e.fouru_snap_io,rom:plus?e.color_rom:e.fouru_rom_input,digest:plus?e.color_digest:e.fouru_sha_input});
  async function open(){const {exports:e}=await WebAssembly.instantiate(module);e._initialize();guests.add(e);
   const a=api(e);view(e,a.rom(),bytes.length).set(bytes);view(e,a.digest(),32).set(hash);
   need(e.nfc_pane_open()===1,'native CPU boot refused');return e;}
  function close(e){if(guests.delete(e)){e.nfc_pane_abort();new Uint8Array(e.memory.buffer).fill(0);}}
  function snap(e){const a=api(e),n=e.nfc_pane_save();need(n>64,'native detached checkpoint refused');
   const raw=view(e,a.blob(),n).slice(),lcd=view(e,a.frame(),65536).slice(),v=new DataView(raw.buffer);
   need(String.fromCharCode(...raw.subarray(0,4))===family,'native checkpoint family differs');
   let flash,overlay=null,dirty=0;
   if(plus){
    flash=raw.slice(28,60);const start=60+v.getUint32(16,true);
    need(v.getUint32(20,true)===0,'Unexpected CCP1 committed NOR');
    dirty=v.getUint32(24,true);
    // Original Emu::ovl is the 68-byte Overlay immediately before a0ram:
    // eight sector bases, eight stripped mem pointers and live count.
    const ovl=head+6472;
    need(v.getUint32(ovl+64,true)===dirty&&Array.from({length:8},(_,i)=>v.getUint32(ovl+4*i,true)).every((x,i)=>x===(dirty===1&&i===0?slot:0xffffffff)),'CCP1 native overlay base/count mismatch');
    if(dirty){need(dirty===1&&v.getUint32(start,true)===0,'Unexpected CCP1 native overlay');overlay=raw.slice(start+4,start+8196);}
   }else{
    const f=32+v.getUint32(8,true);flash=raw.slice(f+16,f+48);
    need(String.fromCharCode(...raw.subarray(f,f+4))==='4UF4'&&v.getUint32(f+4,true)===0,'Unexpected 4UQ1 committed NOR');
    dirty=v.getUint32(f+8,true);
    if(dirty){need(dirty===1&&v.getUint32(f+12,true)===1&&v.getUint32(f+48,true)===slot,'Unexpected 4UF4 native overlay');overlay=raw.slice(f+80,f+80+8192);}
    else need(v.getUint32(f+12,true)===0,'Unexpected empty 4UF4 overlay');
   }
   const ramAt=head+8588-RAM,q={raw,lcd,flash,overlay,dirty,cycles:String(a.cycles()),pc:v.getUint32(head+88,true),marker:v.getUint32(head+40,true),
    data:[...raw.subarray(ramAt+RAM,ramAt+RAM+445)],irq:[...raw.subarray(ramAt+IRQ_RAM,ramAt+IRQ_RAM+9)],
    staged:raw.slice(ramAt+0x1800,ramAt+0x1800+300),readback:raw.slice(ramAt+0xb00,ramAt+0xb00+300)};snapshots.push(q);return q;}
  async function fresh(s){const e=await open(),a=api(e);view(e,a.blob(),s.raw.length).set(s.raw);need(e.nfc_pane_restore(s.raw.length)===1,'native fresh restore refused');
   const q=snap(e);need(eq(q.raw,s.raw)&&eq(q.lcd,s.lcd)&&q.cycles===s.cycles&&q.pc===s.pc,'native fresh exact checkpoint/LCD differs');return e;}
  const e=await open(),a=api(e);a.tick(US);const base=snap(e);
  need(base.cycles==='600'&&base.pc>=idlePc&&base.pc<idlePc+6&&base.data.every(x=>x===0)&&!base.dirty&&base.staged.every(x=>x===0)&&base.readback.every(x=>x===0),'native baseline not quiet');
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
    const plan=phone.request(turn,tx,cycle);need(plan&&plan.bytes.length===f.n&&plan.crc===f.crc&&plan.delay===9000,'native phone plan mismatch');
    const offered=plan.bytes.slice();if(fault==='corrupt'&&turn===6){offered[80]^=1;corrupted=true;}
    expectedFrames.push([...plan.bytes]);expectedRaw.push(...offered,...(plan.crc?crc(offered):[]));
    view(e,e.nfc_pane_io(),offered.length).set(offered);
    const offer=()=>e.nfc_pane_offer_paced(turn,offered.length,plan.crc?1:0,9000);
    need(offer()===1&&!offer(),'native frame scheduling/duplicate guard mismatch');
    pending={at:cycle,bytes:plan.bytes};
   }
   // At least 71 arrivals have become due (64-byte FIFO cannot hold them),
   // while receiving has not completed. Native state healthy therefore
   // establishes an actual lower bound of seven guest FIFO reads.
   if(fault==='cancel'&&turn===6&&!pending&&cycle>=lastDeliveryAt+1132*70&&e.nfc_pane_paced_completed()===5){
    const consumed=e.nfc_pane_paced_consumed();
    need(consumed>58&&consumed<192,'native partial long frame actual FIFO consumption not bounded');
    need(!e.nfc_pane_save()&&e.nfc_pane_abort()===1&&e.nfc_pane_state()===2&&!e.nfc_pane_save(),'native long frame cancellation failed');
    close(e);const rollback=await fresh(base);close(rollback);
    return {stamp:'SYNTHETIC TEST ONLY',model,format:family,fault,refused:true,partialTurn:6,minimumScheduledBytes:71,minimumNativeReads:7,canceledCycles:String(cycle),nativeConsumedAtCancel:consumed,transport,rollbackExact:true,nativeProgrammingNotAdmitted:true,norUnchangedAfterRollback:true,stockVerified:false,unlocks:false};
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
  const nativeCounters={completedTurns:e.nfc_pane_paced_completed(),receiveBytes:e.nfc_pane_paced_consumed()};
  need(nativeCounters.completedTurns===9&&nativeCounters.receiveBytes===445,'paced native FIFO counters differ '+JSON.stringify(nativeCounters));
  let end;
  for(let i=0;i<100;i++){end=snap(e);if(end.marker===0xa1&&end.pc>=waitPc&&end.pc<waitPc+6||end.marker===0xe1&&end.pc===rejectPc)break;a.tick(US);}
  need(eq(end.flash,base.flash)&&!end.dirty&&end.readback.every(x=>x===0),'NOR changed before CPU validation/approval');
  need(eq(end.data,expectedRaw)&&end.irq.every(x=>x===96),'actual native S1C33 SRAM/IRQ terminal mismatch');
  need(fault==='corrupt'?end.marker===0xe1&&end.pc===rejectPc:end.marker===0xa1&&end.pc>=waitPc&&end.pc<waitPc+6,'CPU exact validation failed '+JSON.stringify({pc:end.pc,marker:end.marker,cycles:end.cycles,waitPc,rejectPc}));  // Parse native-written raw frames, not the phone reference buffer.
  let off=0;const observed=trace.map(f=>{const at=off;off+=f.n+(f.crc?2:0);const data=end.data.slice(at,at+f.n);if(f.crc)need(eq(end.data.slice(at+f.n,off),crc(data)),'actual native SRAM CRC differs');return data;});
  const record=Uint8Array.of(...observed.slice(5,8).flatMap(v=>v.slice(7))),v=new DataView(record.buffer);
  const semantic=record[0]===0x10&&record[1]===2&&v.getUint32(2)===record.length-6&&record[6]===0xc2&&record[7]===MIME.length&&v.getUint32(8)===300&&new TextDecoder().decode(record.subarray(12,12+MIME.length))===MIME&&eq(record.subarray(12+MIME.length),Uint8Array.from({length:300},(_,i)=>i^0xa5));
  if(fault==='corrupt')need(corrupted&&!semantic&&!eq(observed[5],expectedFrames[5]),'Corrupt generated native CPU content not refused');
  else need(semantic&&observed.every((x,i)=>eq(x,expectedFrames[i])),'Native generated CPU semantic content mismatch');
  const validatedCycles=end.cycles,validationPC=end.pc;
  const common={stamp:'SYNTHETIC TEST ONLY',model,format:family,fault,actualGuestCpu:true,nativePhoneStateMachine:true,protocolTurns:turn,nativeRxBytes:445,generatedContentBytes:300,nativeContentSha256:await sha(record.subarray(12+MIME.length)),nativeIrq:end.irq,transport,nativeCounters,
   nativeGeneratedRomSha256,referenceRawSha256,nativeValidationMarker:end.marker,nativeValidationPC:validationPC,nativeValidationCycles:validatedCycles,norUnchangedBeforeApproval:true,stockVerified:false,unlocks:false};
  if(fault==='corrupt'||fault==='cancel-validated'){
   if(fault==='cancel-validated')need(eq(end.staged,record.subarray(12+MIME.length)),'CPU staged bytes differ');
   else need(end.staged.every(x=>x===0),'Rejected CPU copied staged data');
   close(e);const displaced=await fresh(end),rollback=await fresh(base);need(eq(snap(displaced).raw,end.raw),'Native displaced validation snapshot changed');close(displaced);close(rollback);
   return {...common,acceptedDiagnostic:false,nativeProgrammedBytes:0,norUnchanged:true,rollbackExact:true,displacedRetained:true};
  }
  need(eq(end.staged,record.subarray(12+MIME.length)),'CPU staged bytes differ');
  a.keys(2);let terminalState=null,partial=null,busyBlocked=0;
  for(let i=0;i<1500;i++){
   a.tick(fault==='cancel-program'?1:20);if(!i)a.keys(0);
   let q;try{q=snap(e);}catch(err){if(!/native detached checkpoint refused/.test(err.message))throw err;busyBlocked++;continue;}
   if(q.marker===0xa2&&q.pc===terminal){terminalState=q;break;}
   if(q.overlay&&fault==='cancel-program'){
    const changed=q.overlay.subarray(0,300).filter(x=>x!==255).length;
    if(changed>0&&changed<299){partial={bytes:changed,cycles:q.cycles};break;}
   }
  }
  if(fault==='cancel-program'){
   need(partial&&!terminalState,'No actual partial NOR observation');close(e);
   const rollback=await fresh(base);close(rollback);
   return {...common,acceptedDiagnostic:false,nativeProgrammedBytes:partial.bytes,partialChangedOverlayBytes:partial.bytes,partialCycles:partial.cycles,busyBlocked,rollbackExact:true,norUnchangedAfterRollback:true};
  }
  need(terminalState&&terminalState.marker===0xa2&&terminalState.dirty===1&&eq(terminalState.flash,base.flash)&&eq(terminalState.overlay.subarray(0,300),end.staged)&&terminalState.overlay.subarray(300).every(x=>x===255)&&eq(terminalState.readback,end.staged),'Native NOR programmed/readback failure '+JSON.stringify({terminalState:terminalState&&{pc:terminalState.pc,marker:terminalState.marker,cycles:terminalState.cycles,dirty:terminalState.dirty,first:Array.from(terminalState.readback.slice(0,12))}}));
  close(e);const displaced=await fresh(terminalState),rollback=await fresh(base);need(eq(snap(displaced).raw,terminalState.raw),'Native displaced programmed snapshot changed');close(displaced);close(rollback);
  const receipt={...common,acceptedDiagnostic:true,nativeProgrammedBytes:300,nativeReadbackBytes:300,nativeOverlayCount:1,nativeOverlayOffset:slot,nativeOverlayKind:'live-overlay-not-committed',nativeReadbackSha256:await sha(terminalState.readback),terminalCycles:terminalState.cycles,terminalPC:terminalState.pc,busyBlocked,rollbackExact:true,displacedRetained:true,freshNativeExact:true};
  if(mode==='export')return {receipt,baseline:base.raw.slice(),displaced:terminalState.raw.slice()};
  if(mode==='verify'){
   need(eq(saved.baseline,base.raw)&&eq(saved.displaced,terminalState.raw),'Exact generated cold checkpoints only');
   const coldBase=await fresh({...base,raw:saved.baseline}),coldEnd=await fresh({...terminalState,raw:saved.displaced});close(coldBase);close(coldEnd);
   return {stamp:'SYNTHETIC TEST ONLY',model,format:family,coldBaseline:true,coldDisplaced:true,baselineSha256:await sha(saved.baseline),displacedSha256:await sha(saved.displaced),stockVerified:false,unlocks:false};
  }
  return receipt;
 }finally{phone?.free();for(const e of guests){e.nfc_pane_abort();new Uint8Array(e.memory.buffer).fill(0);}for(const s of snapshots){s.raw.fill(0);s.lcd.fill(0);s.flash.fill(0);s.overlay?.fill(0);s.staged.fill(0);s.readback.fill(0);}reference.raw.fill(0);bytes.fill(0);hostBinary.fill(0);phoneBinary.fill(0);}
}

export function proveGeneratedNfcDepNor(input){return run(input);}
export function generatedNfcDepNorColdFixture(input){return run(input,'export');}
export async function verifyGeneratedNfcDepNorCold(input){
 if(!input||Reflect.ownKeys(input).length!==4||!['model','hostBinary','phoneBinary','saved'].every(k=>Object.hasOwn(input,k)))throw Error('Exact generated cold checkpoints only');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Exact generated cold checkpoints only');
 const saved=d.saved.value;
 if(!saved||Reflect.ownKeys(saved).length!==2||!['baseline','displaced'].every(k=>Object.hasOwn(saved,k)))throw Error('Exact generated cold checkpoints only');
 const s=Object.getOwnPropertyDescriptors(saved);
 if(Object.values(s).some(x=>!Object.hasOwn(x,'value')||nativeByteLength(x.value)<64||nativeByteLength(x.value)>200000))throw Error('Exact generated cold checkpoints only');
 const fixed={baseline:new Uint8Array(s.baseline.value),displaced:new Uint8Array(s.displaced.value)};
 try{return await run({model:d.model.value,hostBinary:d.hostBinary.value,phoneBinary:d.phoneBinary.value},'verify',fixed);}
 finally{fixed.baseline.fill(0);fixed.displaced.fill(0);}
}
