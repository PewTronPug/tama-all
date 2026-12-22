// Actual generated-only native IR → exact CPU review → explicit local B → NOR.
// The test server exposes the exact pinned D1 generated program as a fixture
// factory, without changing native source, bytes or production entry points.
import {program as generatedProgram} from './color-ir-generated-nor-fixture.mjs';
import {openColorIrDisposable} from './color-ir-browser-runtime.mjs';
const N=96,RX=8648,MARK=RX+0x100,READ=RX+0x200,MODE=0x100;
const profiles=Object.freeze({ps:{edition:13,offset:0x5a0000},idl:{edition:12,offset:0x590000}});
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const word=(b,p)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(p,true);
export async function openGeneratedColorIrNorSigned(input={}){
 if(!input||Reflect.ownKeys(input).length!==3)throw Error('Only fixed generated IR/NOR model, software and role.');
 const d=Object.getOwnPropertyDescriptors(input);for(const k of ['model','binary','role'])if(!Object.hasOwn(d[k]??{},'value'))throw Error('Generated data values only.');
 const {model,binary,role}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value]));
 if(!Object.hasOwn(profiles,model)||!(binary instanceof Uint8Array)||!['offer','answer'].includes(role))throw Error('Only separate fixed P’s/iD L generated sender and receiver.');
 return build(new Uint8Array(binary),model,role,new WeakMap());
}
async function build(binary,model,role,lineage,restored=null){
 const p=profiles[model],sender=role==='offer',program=generatedProgram(model,sender);let g;
 try{const firmwareSha256=await sha(program.rom);g=await openColorIrDisposable({binary,firmware:program.rom,review:{model,firmwareSha256},disposableConsent:true});}
 finally{program.rom.fill(0);}
 let live=true,attached=false,started=false,first=false,stage=restored?.kind??'ready';
 const active=()=>{if(!live)throw Error('Generated native IR/NOR peer closed');};
 const state=()=>{active();return {pc:g.pc(),cycles:String(g.cycles()),state:g.state(),stage};};
 const capture=()=>{active();const raw=g.capture();if(String.fromCharCode(...raw.subarray(0,4))!=='CCP1'||word(raw,8)!==p.edition){raw.fill(0);throw Error('Wrong generated native checkpoint family');}return raw;};
 try{if(restored){const copy=restored.raw.slice();try{g.restore(copy);}finally{copy.fill(0);}const actual=capture();try{if(!eq(actual,restored.raw)||!eq(g.frame(),restored.frame))throw Error('Fresh exact native restore mismatch');}finally{actual.fill(0);}}
 else g.tick(200);}catch(e){g.free();throw e;}
 // Initial native A gate has actual RTC and receiver code/reference already
 // copied to RAM; it is not a retail menu detector.
 let baseline=restored?.baseline??null;
 if(!baseline){const raw=capture();try{const pc=g.pc();if(pc<program.aWait||pc>=program.aWait+6||word(raw,20)||word(raw,24)||!raw.subarray(RX,RX+N).every(v=>v===0))throw Error('Native A readiness mismatch');baseline={pc,cycles:String(g.cycles()),raw:raw.slice()};}finally{raw.fill(0);}}
 const ready=()=>{const s=state();if(stage!=='ready'||started||s.pc!==baseline.pc||s.cycles!==baseline.cycles)return false;if(attached)return s.state==='not-armed';if(s.state!=='detached')return false;const raw=capture();try{return eq(raw,baseline.raw);}finally{raw.fill(0);}};
 const verifyReview=()=>{const raw=capture();try{const mark=sender?null:raw[MARK],data=sender?[]:[...raw.subarray(RX,RX+N)],s=state();if(word(raw,20)||word(raw,24))throw Error('Unexpected NOR change before generated B approval');return {...s,mark,data,validated:sender?s.pc===program.senderEnd:mark===0xa1&&eq(data,program.record)&&s.pc>=program.bWait&&s.pc<program.bWait+6,rejected:!sender&&mark===0xe1&&s.pc===program.rejectEnd&&data.length===N,zeroNor:true};}finally{raw.fill(0);}};
 const terminalWitness=()=>{const raw=capture();try{
  const s=state(),at=60+word(raw,16),sec=raw.subarray(at+4,at+8196),base=6532;
  if(sender||s.pc!==program.norPc||s.cycles!=='79257'||word(raw,20)!==0||word(raw,24)!==1||word(raw,at)!==0||word(raw,base)!==p.offset||!eq(sec.slice(0,N),program.record)||!sec.slice(N).every(v=>v===255)||!eq(raw.subarray(READ,READ+N),program.record))throw Error('Actual generated terminal NOR/readback mismatch');
  return {...s,overlay:p.offset,record:[...sec.slice(0,N)],nativeReadback:[...raw.subarray(READ,READ+N)],nativeProgrammed:N,liveOverlay:1};
 }finally{raw.fill(0);}};
 const canonical=()=>{if(attached||g.state()!=='detached')throw Error('Generated exact checkpoint requires clean native detach');if(stage==='ready'&&!ready())throw Error('Native readiness lost');if(stage==='sender-complete'&&!verifyReview().validated)throw Error('Sender not terminal');if(stage==='terminal')terminalWitness();if(!['ready','sender-complete','terminal'].includes(stage))throw Error('No terminal checkpoint before actual approved native NOR');return {kind:stage,raw:capture(),frame:g.frame(),baseline};};
 if(restored){try{const q=canonical();try{if(!eq(q.raw,restored.raw)||!eq(q.frame,restored.frame))throw Error('Generated restored state not canonical');}finally{q.raw.fill(0);q.frame.fill(0);}}catch(e){g.free();throw e;}}
 const api=Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,role,profile:'color-ir-nor-generated-v1',
  ready,state,sender,frame(){active();return g.frame();},
  attach(){active();if(attached||!ready())return false;attached=g.attach(model==='ps'?{modeFlag:MODE}:{contextPointer:MODE});return attached;},
  start(){active();if(!attached||!ready())throw Error('Actual A gate unavailable');g.input(1);started=true;first=true;stage='active';},
  tick(us){active();if(!attached||!started||stage!=='active'||us!==20)throw Error('Actual native IR requires exact 20us barrier');g.tick(us);if(first){g.input(0);first=false;}},
  take(){active();if(!attached||!started)throw Error('Native IR not started');return g.take();},
  offer(bytes){active();if(sender||!attached||!started||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>N)return false;return g.offer(bytes.slice());},
  detach(){active();if(!attached)return false;if(first){g.input(0);first=false;}attached=false;const ok=g.detach();stage='discard';if(ok&&g.state()==='detached'){const r=verifyReview();if(r.validated)stage=sender?'sender-complete':'review';else if(r.rejected)stage='rejected';}return ok;},
  inspectReview(){if(!['review','rejected','sender-complete'].includes(stage))throw Error('No detached native review witness');return verifyReview();},
  approve(){active();if(sender||stage!=='review'||!verifyReview().validated)throw Error('Explicit B requires exact native validated reviewed data');g.input(2);g.tick(1000);g.input(0);g.tick(20);stage='terminal';return terminalWitness();},
  inspectTerminal(){if(stage!=='terminal')throw Error('No actual approved native terminal');return terminalWitness();},
  checkpoint(){const q=canonical(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY',kind:q.kind});lineage.set(token,q);return token;},
  releaseCheckpoint(token){const q=lineage.get(token);if(q){q.raw.fill(0);q.frame.fill(0);lineage.delete(token);}},
  async rebuild(token){if(live&&attached)throw Error('Detach/discard native peer before rebuild');const q=lineage.get(token);if(!q)throw Error('Unknown generated native role checkpoint');return build(binary,model,role,lineage,q);},
  matchesCheckpoint(token){const q=lineage.get(token);if(!q)return false;const now=canonical();try{return q.kind===now.kind&&eq(q.raw,now.raw)&&eq(q.frame,now.frame);}finally{now.raw.fill(0);now.frame.fill(0);}},
  free(){if(live){live=false;g.free();}}
 });return api;
}
