// Fixed generated 4U/4U+ native PN512 CPU and separate generated phone
// state machine. No stock receiver, card/app data, RF or toy-peer claim.
import {frames,fixedReference,program} from './nfc-generated-dep-nor-fixture.mjs';
import {openGeneratedDepPhone} from './nfc-dep-phone.mjs';
const profiles=Object.freeze({
 fouru:Object.freeze({pin:'45f202550ad5c265258970598a5c812c11ce95213ee80ebf7b3c9f999f990247',rom:'502c8b58fe19124abbc8525ed277357cd4e5eea09846518dbbdfe9f314aa5a02',reference:'1fedcc3b4f1b6d0f237b6c0ed771162a3982be197e92681d6459f8b8986697a1',format:'4UQ1',slot:0x5b0000}),
 fouruplus:Object.freeze({pin:'361d4a3d61413db55a4a34a90149f982374002e2a02dfb574fda1338716bf653',rom:'a360aafcc8c90f3cdfc3669a7b825c8ae9909a74a2be7732a478515c2f93c4dd',reference:'56887db5f23ad3bbd00710dfe2ba3b16cc57057f8b94fef81db596f86c1dd482',format:'CCP1',slot:0x5c0000})});
export const DEPNOR_PAYLOAD='ac719499ce0478fd0b3c3ad1f9fc2603caa3bbbc654f80d432c212057bf1f832';
const expectedPayload=()=>Uint8Array.from({length:300},(_,i)=>i^0xa5),eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const word=(b,p)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(p,true);
const crc=bytes=>{let c=0;for(const b of bytes){c^=b;for(let n=0;n<8;n++)c=(c&1)?(c>>>1)^0x8408:c>>>1;}return [c&255,c>>>8];};
function exact(input,fields){if(!input||Reflect.ownKeys(input).length!==fields.length)throw Error('Exact generated model/software only.');const d=Object.getOwnPropertyDescriptors(input);for(const k of fields)if(!Object.hasOwn(d[k]??{},'value'))throw Error('Only generated plain input.');return Object.fromEntries(fields.map(k=>[k,d[k].value]));}
export async function openGeneratedDepNorGuest(input={}){
 const {model,hostBinary,phoneBinary}=exact(input,['model','hostBinary','phoneBinary']);
 if(!Object.hasOwn(profiles,model)||!(hostBinary instanceof Uint8Array)||!(phoneBinary instanceof Uint8Array)||hostBinary.length>131072||phoneBinary.length>131072)throw Error('Separate fixed generated native NFC model/binaries only.');
 const host=new Uint8Array(hostBinary),phone=new Uint8Array(phoneBinary),p=profiles[model];
 if(await sha(host)!==p.pin)throw Error('Model-specific paced mode6 pin mismatch.');
 const reference=await fixedReference(model,phone),code=program(model,reference),mod=await WebAssembly.compile(host),symbols=WebAssembly.Module.exports(mod).map(x=>x.name);
 if(WebAssembly.Module.imports(mod).length||symbols.some(x=>x.startsWith('nfc_ix_'))||!symbols.includes('nfc_pane_offer_paced')||await sha(code.bytes)!==p.rom||await sha(reference.raw)!==p.reference)throw Error('Exact generated native ROM/reference/ABI mismatch.');
 host.fill(0);phone.fill(0);
 return build(mod,model,code,reference,new WeakMap());
}
async function build(mod,model,code,reference,lineage,restored=null){
 const plus=model==='fouruplus',head=plus?60:32,p=profiles[model],fs=frames(model),{exports:e}=await WebAssembly.instantiate(mod);e._initialize();
 const tick=plus?e.color_tick:e.fouru_tick,keys=plus?e.color_keys:e.fouru_keys,cycles=plus?e.color_cycles:e.fouru_cycles,frame=plus?e.color_frame:e.fouru_frame,blob=plus?e.color_blob:e.fouru_snap_io,rom=plus?e.color_rom:e.fouru_rom_input,digest=plus?e.color_digest:e.fouru_sha_input;
 const view=(ptr,n)=>new Uint8Array(e.memory.buffer,ptr,n);view(rom(),code.bytes.length).set(code.bytes);view(digest(),32).set(Uint8Array.from(p.rom.match(/../g),x=>parseInt(x,16)));if(e.nfc_pane_open()!==1)throw Error('Native mode6 startup refused.');
 let live=true,stage=restored?.kind??'ready',first=false,turn=0,steps=0,at=0,pending=null,phoneFinished=false,busy=0,corrupted=false;const expectedRaw=[];
 const active=()=>{if(!live)throw Error('Generated native PN512 guest discarded.');};
 const snap=()=>{active();const n=e.nfc_pane_save();if(n<=64)throw Error('Native detached checkpoint refused.');const raw=view(blob(),n).slice(),lcd=view(frame(),65536).slice(),ram=head+8588-0x800;
  if(String.fromCharCode(...raw.subarray(0,4))!==p.format)throw Error('Wrong native checkpoint family.');
  let flash,dirty,overlay=null;
  if(plus){flash=raw.slice(28,60);const start=60+word(raw,16);if(word(raw,20))throw Error('Unexpected committed CCP1 NOR.');dirty=word(raw,24);const ovl=head+6472;if(word(raw,ovl+64)!==dirty||Array.from({length:8},(_,i)=>word(raw,ovl+4*i)).some((x,i)=>x!==(dirty===1&&i===0?code.slot:0xffffffff)))throw Error('Unexpected CCP1 overlay.');if(dirty){if(dirty!==1||word(raw,start)!==0)throw Error('Unexpected live CCP1 NOR.');overlay=raw.slice(start+4,start+8196);}}
  else{const f=32+word(raw,8);flash=raw.slice(f+16,f+48);if(String.fromCharCode(...raw.subarray(f,f+4))!=='4UF4'||word(raw,f+4))throw Error('Unexpected committed 4U NOR.');dirty=word(raw,f+8);if(dirty){if(dirty!==1||word(raw,f+12)!==1||word(raw,f+48)!==code.slot)throw Error('Unexpected native 4UF4 live overlay.');overlay=raw.slice(f+80,f+80+8192);}else if(word(raw,f+12))throw Error('Unexpected empty 4UF4 overlay.');}
  return {raw,lcd,flash,dirty,overlay,cycles:String(cycles()),pc:word(raw,head+88),marker:word(raw,head+40),data:raw.slice(ram+0x800,ram+0x800+445),irq:raw.slice(ram+0xa00,ram+0xa09),staged:raw.slice(ram+0x1800,ram+0x1800+300),readback:raw.slice(ram+0xb00,ram+0xb00+300)};
 };
 const scrub=q=>{q.raw.fill(0);q.lcd.fill(0);q.flash.fill(0);q.overlay?.fill(0);q.data.fill(0);q.irq.fill(0);q.staged.fill(0);q.readback.fill(0);};
 const same=(a,b)=>eq(a.raw,b.raw)&&eq(a.lcd,b.lcd);
 if(restored){view(blob(),restored.q.raw.length).set(restored.q.raw);if(e.nfc_pane_restore(restored.q.raw.length)!==1)throw Error('Native exact fresh restore refused.');const q=snap();try{if(!same(q,restored.q))throw Error('Native fresh checkpoint/LCD differs.');}finally{scrub(q);}}
 else tick(20);
 const base=restored?.base??snap();
 if(!restored&&(base.cycles!=='600'||base.pc<code.idlePc||base.pc>=code.idlePc+6||base.dirty||!base.data.every(x=>x===0)||!base.staged.every(x=>x===0)||!base.readback.every(x=>x===0)))throw Error('Native baseline not quiet.');
 const ready=()=>{active();if(stage!=='ready')return false;const q=snap();try{return same(q,base)&&q.cycles==='600';}finally{scrub(q);}};
 let offsets=[],off=0;for(const f of fs){offsets.push(off);off+=f.n+(f.crc?2:0);}
 const reasonedReview=()=>{const q=snap();try{
  const valid=q.marker===0xa1&&q.pc>=code.waitPc&&q.pc<code.waitPc+6&&q.cycles==='619804',reject=q.marker===0xe1&&q.pc===code.rejectPc&&q.cycles==='617404';
  if(q.dirty||!eq(q.flash,base.flash)||!q.irq.every(x=>x===96)||!q.readback.every(x=>x===0)||!valid&&!reject||valid&&!eq(q.staged,expectedPayload())||reject&&!q.staged.every(x=>x===0))throw Error('Native validation/NOR-before-approval mismatch.');
  return {model,format:p.format,cycles:q.cycles,pc:q.pc,marker:q.marker,received:q.data.length,irq:[...q.irq],valid,reject,zeroNor:true,staged:valid?[...q.staged]:[]};
 }finally{scrub(q);}};
 const terminalState=q=>{if(q.marker!==0xa2||q.pc!==code.terminal||q.cycles!=='626409'||q.dirty!==1||!eq(q.flash,base.flash)||!eq(q.staged,expectedPayload())||!eq(q.overlay.subarray(0,300),q.staged)||!q.overlay.subarray(300).every(x=>x===255)||!eq(q.readback,q.staged))throw Error('Actual native approved NOR/readback mismatch.');};
 const terminal=async()=>{if(stage!=='terminal')throw Error('No actual approved native terminal.');const q=snap();try{terminalState(q);
  return {model,format:p.format,cycles:q.cycles,pc:q.pc,marker:q.marker,bytes:300,overlay:code.slot,sha256:await sha(q.readback),liveOverlay:1,stockVerified:false,unlocks:false};
 }finally{scrub(q);}};
 function maybeFinish(){
  if(!phoneFinished||e.nfc_pane_finish()!==1)return null;
  if(e.nfc_pane_paced_completed()!==9||e.nfc_pane_paced_consumed()!==445)throw Error('Actual native paced counters differ.');
  for(let j=0;j<3;j++)tick(20);
  for(let i=0;i<100;i++){const q=snap();try{if(q.marker===0xa1&&q.pc>=code.waitPc&&q.pc<code.waitPc+6||q.marker===0xe1&&q.pc===code.rejectPc){
    if(!eq(q.data,expectedRaw)||!q.irq.every(x=>x===96))throw Error('Actual native received stream/IRQ differs.');stage=q.marker===0xa1?'review':'rejected';const witness=reasonedReview();if(witness.valid===corrupted)throw Error('Generated exact CPU validation mismatch.');return {kind:'review',witness};
   }}finally{scrub(q);}tick(20);}
  throw Error('Actual native validator did not reach terminal/review.');
 }
 const canonical=()=>{if(!['ready','terminal'].includes(stage)||stage==='ready'&&!ready())throw Error('No native completed checkpoint before explicit approval.');const q=snap();try{if(stage==='terminal')terminalState(q);return q;}catch(e){scrub(q);throw e;}};
 const api=Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,format:p.format,profile:'native-pn512-dep-nor-v1',role:'native-guest',ready,
  begin(){if(!ready()||e.nfc_pane_begin()!==1||e.nfc_pane_save())throw Error('Actual native mode6 attach failed.');keys(1);first=true;stage='active';},
  tickGuest(){active();if(stage!=='active'||steps++>=2000)throw Error('Actual native guest tick blocked or bounded budget.');tick(20);if(first){keys(0);first=false;}if(e.nfc_pane_state()!==1)throw Error('Native PN512 CPU state fault.');const c=Number(cycles());
   if(pending&&c>=pending.due){if(c!==pending.due)throw Error('Native delivery cycle mismatch.');stage='await-delivery';return {kind:'due',turn,cycle:c};}
   const n=e.nfc_pane_take();if(n){if(pending||turn>=9)throw Error('Unexpected native PN512 request.');turn++;const bytes=view(e.nfc_pane_io(),n).slice();if(!eq(bytes,fs[turn-1].request))throw Error('Actual native TX request mismatch.');at=c;stage='await-plan';return {kind:'request',turn,cycle:c,bytes};}
   return maybeFinish();
  },
  offerPlan(t,cycle,bytes,hasCrc,delay){
   active();if(stage!=='await-plan'||t!==turn||cycle!==at||!(bytes instanceof Uint8Array)||bytes.length!==fs[t-1].n||hasCrc!==fs[t-1].crc||delay!==9000)return false;
   const wanted=reference.raw.slice(offsets[t-1],offsets[t-1]+fs[t-1].n),copy=new Uint8Array(bytes),changed=wanted.slice();if(t===6)changed[80]^=1;
   if(!eq(copy,wanted)){if(t!==6||!eq(copy,changed)||corrupted)return false;corrupted=true;}
   view(e.nfc_pane_io(),copy.length).set(copy);const offer=()=>e.nfc_pane_offer_paced(t,copy.length,hasCrc?1:0,delay);
   if(offer()!==1||offer())return false;expectedRaw.push(...copy,...(hasCrc?crc(copy):[]));pending={due:at+delay};stage='active';return true;
  },
  acknowledgeDue(t,c,finished){active();if(stage!=='await-delivery'||!pending||t!==turn||c!==pending.due||finished!==(turn===9))return false;pending=null;phoneFinished=finished;stage='active';return maybeFinish()??true;},
  inspectReview(){if(!['review','rejected'].includes(stage))throw Error('No actual native review.');return reasonedReview();},
  approve(){if(stage!=='review'||!reasonedReview().valid)throw Error('Explicit B requires native A1 review.');keys(2);first=true;stage='program';},
  tickProgram(us=20){active();if(stage!=='program'||![1,20].includes(us))throw Error('No native NOR approval.');tick(us);if(first){keys(0);first=false;}let q;try{q=snap();}catch(e){if(!/Native detached checkpoint refused/.test(e.message))throw e;busy++;return {busy:true};}try{if(q.marker===0xa2&&q.pc===code.terminal){terminalState(q);stage='terminal';return {done:true,busy};}return {partial:q.overlay?q.overlay.subarray(0,300).filter(x=>x!==255).length:0,cycles:q.cycles,busy};}finally{scrub(q);}},
  terminal,progress(){active();return {stage,cycles:String(cycles()),turn,steps,consumed:e.nfc_pane_paced_consumed(),completed:e.nfc_pane_paced_completed(),nativeState:e.nfc_pane_state()};},
  checkpoint(){const q=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY',kind:stage});lineage.set(token,{q,base,kind:stage});return token;},
  matchesCheckpoint(token){const r=lineage.get(token);if(!r||r.kind!==stage)return false;const q=canonical();try{return same(q,r.q);}finally{scrub(q);}},
  exportColdFixture(baseToken,endToken){if(stage!=='terminal')throw Error('Only actual approved generated terminal cold pair.');const a=lineage.get(baseToken),b=lineage.get(endToken);if(a?.kind!=='ready'||b?.kind!=='terminal'||!same(a.q,base))throw Error('Exact owned model-specific generated cold pair required.');const q=canonical();try{if(!same(q,b.q))throw Error('Exact native terminal owned checkpoint differs.');return {baseline:a.q.raw.slice(),displaced:b.q.raw.slice()};}finally{scrub(q);}},
  releaseCheckpoint(token){const r=lineage.get(token);if(r){scrub(r.q);lineage.delete(token);}},
  rebuild(token){const r=lineage.get(token);if(!r)throw Error('Unknown generated model checkpoint.');return build(mod,model,code,reference,lineage,r);},
  abort(){active();if(!['terminal','ready'].includes(stage)){e.nfc_pane_abort();stage='discard';}return true;},
  free(){if(live){live=false;e.nfc_pane_abort();new Uint8Array(e.memory.buffer).fill(0);}}
 });return api;
}
export async function openGeneratedDepNorPhone(input={}){
 const {model,binary}=exact(input,['model','binary']);if(!Object.hasOwn(profiles,model)||!(binary instanceof Uint8Array))throw Error('Separate generated phone model only.');
 const phone=await openGeneratedDepPhone({model,binary});let stage='ready',turn=0,plan=null,at=0;
 return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,format:profiles[model].format,profile:'native-pn512-dep-nor-v1',role:'generated-phone',
  ready(){return stage==='ready'&&phone.phase()==='ready';},begin(){if(stage!=='ready'||phone.phase()!=='ready')throw Error('Generated phone baseline unavailable.');stage='active';},
  request(t,bytes,cycle){if(stage!=='active'||t!==turn+1||!Number.isSafeInteger(cycle))return null;const p=phone.request(t,bytes,cycle);if(!p)return null;turn=t;at=cycle;plan=p;stage='pending';return {bytes:p.bytes.slice(),crc:p.crc,delay:p.delay};},
  due(t,c){if(stage!=='pending'||t!==turn||c!==at+9000||phone.advance(c-1)!==1||phone.delivery()!==null||phone.advance(c)!==2||!eq(phone.delivery(),plan.bytes))return null;stage='active';plan=null;if(turn===9){if(!phone.finish())return null;stage='done';}return {finished:turn===9};},
  progress(){return {stage,turn,nativePhase:phone.phase()};},abort(){if(stage!=='done'){phone.free();stage='discard';}return true;},free(){phone.free();}
 });
}
