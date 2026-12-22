// Fixed generated source only: separate P's and iD L actual CPU UART ->
// native byte-for-byte validation -> explicit second input -> native NOR.
import {openColorIrDisposable} from './color-ir-browser-runtime.mjs';
const L=96,BASE=0x02000200,MODE=0x100,RX=0x800,MARK=0x900,READBACK=0xa00;
const profiles=Object.freeze({ps:Object.freeze({edition:13,offset:0x5a0000,id:'ps_diagnostic'}),idl:Object.freeze({edition:12,offset:0x590000,id:'idl_diagnostic'})});
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const word=(b,p)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(p,true);
function program(model,sender){
 const p=profiles[model],rom=new Uint8Array(0x800000),v=new DataView(rom.buffer),code=[],fix=[],labels={};
 rom.fill(255,p.offset,p.offset+8192);v.setUint32(0x400000,BASE,true);
 const record=new Uint8Array(L),enc=new TextEncoder();record.set(enc.encode('TAMAGO'));record.set(enc.encode(p.id),0x34);new DataView(record.buffer).setUint32(0x48,L,false);record[0x4e]=0x81;record[0x50]=2;record[0x51]=1;
 new DataView(record.buffer).setUint16(L-2,record.slice(0,-2).reduce((s,x)=>(s+x)&65535,0),false);
 rom.set(record,0x2000);
 const imm=(r,x)=>code.push(0xc000|((x>>>19)&0x1fff),0xc000|((x>>>6)&0x1fff),0x6c00|((x&63)<<4)|r);
 const st=(a,r)=>code.push(0x3400|(a<<4)|r),ld=(a,r)=>code.push(0x2400|(a<<4)|r);
 const br=(op,at)=>{let d=at-code.length;if(d<-128||d>127)throw Error('generated branch range');code.push(op|(d&255));};
 const branch=(op,name)=>{fix.push([code.length,op,name]);code.push(op);};
 const label=name=>labels[name]=code.length;
 // Receiver executes actual flash program instructions from RAM, with
 // source from actual IR receive RAM, never from ROM during busy.
 let norPc=null;
 if(!sender){
  imm(1,RX);imm(3,0x02000000+p.offset);imm(4,0x02000aaa);imm(7,0x02000554);imm(5,READBACK);imm(8,L);
  const loop=code.length;code.push(0x2516);imm(2,0xaa);st(4,2);imm(2,0x55);st(7,2);imm(2,0xa0);st(4,2);st(3,6);
  ld(3,2);ld(3,2);ld(3,2);code.push(0x2536,0x3556,0x6418);br(0x1a00,loop);
  norPc=0x1000+code.length*2;code.push(0x1e00);
  const routine=code.slice();code.length=0;routine.forEach((op,i)=>v.setUint16(0x2200+i*2,op,true));
  imm(4,0x1000-0x100);code.push(0xa041); // actual native stack, no overlap
  // Copy immutable generated comparison bytes and flash routine into RAM.
  for(const [src,dst,n] of [[0x02002200,0x1000,routine.length*2],[0x02002000,0x1800,L]]){
   imm(1,src);imm(5,dst);imm(8,n);let at=code.length;code.push(0x2516,0x3556,0x6418);br(0x1a00,at);
  }
 }
 imm(1,0x301900);imm(2,0);st(1,2);code.push(0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412);
 imm(1,0x300380);const aWait=code.length;ld(1,2);code.push(0x7012);br(0x1a00,aWait);
 imm(1,MODE);if(model==='ps'){imm(2,1);st(1,2);}else{imm(2,0x180);code.push(0x3c12);imm(1,0x180+0x4e4);imm(2,1);st(1,2);}
 imm(1,0x300b15);imm(2,1);st(1,2);imm(1,0x300b12);
 const poll=mask=>{let at=code.length;ld(1,2);code.push(0x7000|(mask<<4)|2);br(0x1800,at);};
 if(sender){
  imm(4,0x300b10);imm(3,0x02002000);imm(8,L);
  let loop=code.length;poll(2);code.push(0x2536);st(4,6);code.push(0x6418);br(0x1a00,loop);poll(2);label('senderEnd');code.push(0x1e00);
 }else{
  imm(3,0x300b11);imm(5,RX);imm(8,L);
  let loop=code.length;poll(1);ld(3,6);code.push(0x3556,0x6418);br(0x1a00,loop);
  // Compare native received contents against the exact internally
  // generated expected bytes in RAM BEFORE any native flash command.
  imm(1,RX);imm(3,0x1800);imm(8,L);loop=code.length;
  code.push(0x2516,0x2532,0x2a26);branch(0x1a00,'reject');code.push(0x6418);br(0x1a00,loop);
  imm(1,MARK);imm(2,0xa1);st(1,2);
  imm(1,0x300380);label('bWait');ld(1,2);code.push(0x7022);br(0x1a00,labels.bWait);
  imm(1,0x300b15);imm(2,0);st(1,2);imm(1,0x1000);code.push(0x0681);
  label('reject');imm(1,MARK);imm(2,0xe1);st(1,2);label('rejectEnd');code.push(0x1e00);
 }
 for(const [at,op,name] of fix){const d=labels[name]-at;if(d<-128||d>127)throw Error('generated label range');code[at]=op|(d&255);}
 code.forEach((op,i)=>v.setUint16(0x200+2*i,op,true));
 const addr=n=>labels[n]===undefined?null:BASE+labels[n]*2;
 return {rom,record,aWait:BASE+aWait*2,norPc,senderEnd:addr('senderEnd'),bWait:addr('bWait'),rejectEnd:addr('rejectEnd')};
}
async function runGeneratedColorIrNor(input={},fixture=false){
 if(!input||Reflect.ownKeys(input).some(k=>!['model','binary','fault'].includes(k))||!Object.hasOwn(input,'model')||!Object.hasOwn(input,'binary'))throw Error('Only generated model/native binary/fault');
 const a=Object.getOwnPropertyDescriptors(input);if(Object.values(a).some(x=>!Object.hasOwn(x,'value')))throw Error('No accessor input');
 const model=a.model.value,binary=a.binary.value,fault=a.fault?.value??'none';if(!Object.hasOwn(profiles,model)||!(binary instanceof Uint8Array)||binary.byteLength<1||binary.byteLength>1024*1024||!['none','corrupt','cancel','truncate','review-cancel','program-cancel'].includes(fault))throw Error('Separate generated P’s or iD L only');
 const programs=[program(model,true),program(model,false)],all=[],need=(x,s)=>{if(!x)throw Error('Generated Color IR NOR: '+s)};
 const b=binary.slice(),p=profiles[model],ids=await Promise.all(programs.map(x=>sha(x.rom)));
 const boot=async i=>{const g=await openColorIrDisposable({binary:b,firmware:programs[i].rom,review:{model,firmwareSha256:ids[i]},disposableConsent:true});all.push(g);return g;};
 const snap=g=>{const raw=g.capture();need(word(raw,8)===p.edition&&String.fromCharCode(...raw.slice(0,4))==='CCP1','wrong native checkpoint family');return {raw,lcd:g.frame(),pc:g.pc(),cycles:g.cycles()};};
 const same=(x,y)=>eq(x.raw,y.raw)&&eq(x.lcd,y.lcd)&&x.cycles===y.cycles&&x.pc===y.pc;
 const fresh=async(i,s)=>{const g=await boot(i);g.restore(s.raw);need(same(snap(g),s),'foreign/displaced restore mismatch');return g;};
 const rollback=async base=>{for(let i=0;i<2;i++)await fresh(i,base[i]);};
 const nativeOverlayOffset=raw=>{const hit=[];for(let i=60;i+32<=60+word(raw,16);i+=4)if(word(raw,i)===p.offset&&[1,2,3,4,5,6,7].every(j=>word(raw,i+j*4)===0xffffffff))hit.push(i);need(hit.length===1,'native serialized overlay base not unique '+hit);return hit[0];};
 try{
  const [tx,rx]=await Promise.all([boot(0),boot(1)]);
  for(const g of [tx,rx])g.tick(200);
  let base=[snap(tx),snap(rx)];need(base.every((s,i)=>s.pc>=programs[i].aWait&&s.pc<programs[i].aWait+6&&word(s.raw,20)===0&&word(s.raw,24)===0),'not clean generated A gates');
  for(const g of [tx,rx]){need(g.attach(model==='ps'?{modeFlag:MODE}:{contextPointer:MODE}),'attach');g.input(1);}
  let sent=[],offered=0,steps=0,peers=[tx,rx];
  for(;steps<800;steps++){
   peers.forEach(g=>g.tick(20));if(steps===0)peers.forEach(g=>g.input(0));need(!peers.some(g=>g.state()==='discard-required'),'native endpoint fault');
   let take=tx.take();if(take.length){
    need(eq(take,programs[0].record.slice(sent.length,sent.length+take.length)),'native sender bytes mismatch');
    sent.push(...take);
    if(fault==='corrupt'&&offered===0)take[0]^=1;
    if(fault!=='truncate'||sent.length<L){need(rx.offer(take),'native RX rejected');offered+=take.length;}
   }
   if(fault==='cancel'&&offered>=8){
    // Packet incomplete and native RX pending; discard instead of saving.
    const wait=rx.pc();need(wait!==programs[1].norPc&&wait<programs[1].bWait,'cancel reached approval or program');need(rx.detach(),'cancel detach');let refused=false,zero=false;try{const partial=rx.capture();zero=word(partial,20)===0&&word(partial,24)===0;partial.fill(0);}catch{refused=true;}need(refused&&rx.state()==='discard-required'||zero&&rx.state()==='detached','cancel state');
    tx.free();rx.free();await rollback(base);return {stamp:'SYNTHETIC TEST ONLY',model,fault,actualNativeTx:sent.length,actualOffered:offered,waitingPC:wait,partialCaptureRefused:refused,partialNorCheckedZero:zero,rxDiscardOrQuarantine:true,rollbackExact:true,stockVerified:false,unlocks:false};
   }
   const gate=programs[1].bWait;
   if(tx.pc()===programs[0].senderEnd&&((rx.pc()>=gate&&rx.pc()<gate+6)||rx.pc()===programs[1].rejectEnd))break;
   if(fault==='truncate'&&sent.length===L&&steps>500)break;
  }
  need(sent.length===L&&steps<800,'sender failed or guest did not reach review '+tx.pc()+'/'+rx.pc());
  need(tx.detach(),'sender quiet detach');need(rx.detach(),'receiver detach');
  if(fault==='truncate'){
   const wait=rx.pc();need(wait!==programs[1].norPc&&wait!==programs[1].rejectEnd&&wait<programs[1].bWait,'truncation reached terminal');const partial=snap(rx);need(word(partial.raw,20)===0&&word(partial.raw,24)===0&&eq(partial.raw.slice(8648,8648+offered),programs[1].record.slice(0,offered)),'truncation native bytes or NOR mismatch');rx.free();tx.free();await rollback(base);return {stamp:'SYNTHETIC TEST ONLY',model,fault,actualNativeTx:L,actualOffered:offered,waitingNative:true,waitingPC:wait,zeroNorChanges:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  need(rx.state()==='detached','receiver detach fault '+rx.pc());
  const received=snap(rx),start=8648,mark=8648+MARK-RX,read=8648+READBACK-RX;
  need(word(received.raw,20)===0&&word(received.raw,24)===0,'flash changed before explicit acceptance');
  if(fault==='corrupt'){
   need(received.raw[mark]===0xe1&&received.raw[start]===(programs[1].record[0]^1)&&rx.pc()===programs[1].rejectEnd,'native CPU did not reject corrupt record');await rollback(base);
   return {stamp:'SYNTHETIC TEST ONLY',model,fault,actualNativeTx:L,nativeRejected:true,zeroNorChanges:true,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  need(received.raw[mark]===0xa1&&eq(received.raw.slice(start,start+L),programs[1].record),'native exact validation failed '+JSON.stringify({pc:rx.pc(),mark:received.raw[mark],actual:[...received.raw.slice(start,start+L)],expected:[...programs[1].record],copy:[...received.raw.slice(start+0x1000,start+0x1000+L)],r1:word(received.raw,64),r2:word(received.raw,68),r8:word(received.raw,92),r3:word(received.raw,72),r6:word(received.raw,84)}));
  if(fault==='review-cancel'){rx.free();tx.free();await rollback(base);return {stamp:'SYNTHETIC TEST ONLY',model,fault,actualNativeTx:L,actualNativeRx:L,actualNativeValidated:true,explicitConsentDeclined:true,zeroNorChanges:true,rollbackExact:true,stockVerified:false,unlocks:false};}
  // Explicit B after both guests have cleanly detached. Native NOR
  // receives ACTUAL IR bytes, not the host/source expectation array.
  if(fault==='program-cancel'){
   rx.input(2);let blockedBusy=0,partialBytes=0,partialCycles;
   for(let i=0;i<100&&!partialBytes;i++){rx.tick(1);if(i===0)rx.input(0);let snapRaw;try{snapRaw=rx.capture();}catch{blockedBusy++;continue;}
    if(rx.pc()===programs[1].norPc)throw Error('Early NOR cancel already terminal');
    if(word(snapRaw,24)===1){nativeOverlayOffset(snapRaw);const start=60+word(snapRaw,16);const delta=snapRaw.slice(start+4,start+4+L).filter(x=>x!==255).length;if(delta>0&&delta<L){partialBytes=delta;partialCycles=String(rx.cycles());}}
   }
   need(partialBytes>0&&partialBytes<L,'no actual partial native programming');rx.free();tx.free();await rollback(base);
   return {stamp:'SYNTHETIC TEST ONLY',model,fault,nativePartialProgrammed:partialBytes,partialCycles,blockedBusyCaptures:blockedBusy,rollbackExact:true,stockVerified:false,unlocks:false};
  }
  rx.input(2);rx.tick(1000);rx.input(0);rx.tick(20);
  const end=snap(rx),at=60+word(end.raw,16);
  need(end.pc===programs[1].norPc&&eq(end.raw.slice(read,read+L),programs[1].record),'native NOR readback miss '+end.pc+' vs '+programs[1].norPc);
  need(word(end.raw,20)===0&&word(end.raw,24)===1&&word(end.raw,at)===0,'native live overlay shape');const overlayBaseField=nativeOverlayOffset(end.raw);
  const sector=end.raw.slice(at+4,at+8196);need(eq(sector.slice(0,L),programs[1].record)&&sector.slice(L).every(x=>x===255),'native NOR record/neighbor mismatch');
  await rollback(base);await fresh(1,end);
  const result={stamp:'SYNTHETIC TEST ONLY',model,fault,actualNativeTx:L,actualNativeRx:L,actualNativeValidated:true,secondExplicitConsent:true,nativeProgrammed:L,nativeReadback:L,slotOffset:p.offset,overlayBaseField,liveOverlay:1,terminalPC:end.pc,cycles:String(end.cycles),barriers:steps+1,sha256:await sha(sector.slice(0,L)),rollbackExact:true,displacedExact:true,stockVerified:false,unlocks:false};
  return fixture?{receipt:result,baseline:base[1].raw.slice(),displaced:end.raw.slice(),baselineLcd:base[1].lcd.slice(),displacedLcd:end.lcd.slice()}:result;
 }finally{all.forEach(g=>g.free());programs.forEach(x=>{x.rom.fill(0);x.record.fill(0);});b.fill(0);}
}

export async function proveColorIrGeneratedNor(input){return runGeneratedColorIrNor(input);}
export async function generatedColorIrNorColdFixture({model,binary}={}){return runGeneratedColorIrNor({model,binary},true);}
export async function verifyGeneratedColorIrNorCold({model,binary,saved}={}){
 if(!Object.hasOwn(profiles,model)||!(binary instanceof Uint8Array)||binary.byteLength>1024*1024||!saved||Reflect.ownKeys(saved).length!==2)throw Error('Fixed generated IR cold fixture only');
 const d=Object.getOwnPropertyDescriptors(saved);if(!d.baseline||!d.displaced||!(d.baseline.value instanceof Uint8Array)||!(d.displaced.value instanceof Uint8Array)||d.baseline.value.length>200000||d.displaced.value.length>200000)throw Error('Fixed generated IR snapshots only');
 const b=binary.slice(),states={baseline:d.baseline.value.slice(),displaced:d.displaced.value.slice()},expected=await runGeneratedColorIrNor({model,binary:b},true);
 if(!eq(expected.baseline,states.baseline)||!eq(expected.displaced,states.displaced))throw Error('Exact deterministic generated IR state mismatch');
 const {rom}=program(model,false),hash=await sha(rom);
 try{for(const name of ['baseline','displaced']){const g=await openColorIrDisposable({binary:b,firmware:rom,review:{model,firmwareSha256:hash},disposableConsent:true});
  try{g.restore(states[name]);if(!eq(g.capture(),states[name])||!eq(g.frame(),expected[name+'Lcd']))throw Error('Cold native IR state or LCD mismatch');}finally{g.free();}
 }return {stamp:'SYNTHETIC TEST ONLY',model,coldBaseline:true,coldDisplaced:true,stockVerified:false,unlocks:false};}finally{rom.fill(0);b.fill(0);states.baseline.fill(0);states.displaced.fill(0);}
}
