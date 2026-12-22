// Generated original Friends native PB3 -> measured digital PA7 lane.
// No analog RF claim, stock Bump firmware, user checkpoint or peer data.
import {decodeGeneratedPb3Trace} from './friends-bff-native-pb3.mjs';
const PIN=Object.freeze({'native-tx':'a4a8b6799fd85a57b1dd59e821227e39c77bbddf93e2b14758b86dcef37b8d21','native-rx':'62f761cecf2a6f61b1675a97ee24a8e6015f6a10a319ca10b6bd61f81ce5b67e'});
export const FRIENDS_CARRIER=Object.freeze({edges:12264,end:956129,intervals:504,receiverCycles:960101,traceHash:'a6ed8a08752e3c6d86bdeaa585527b82973efc5bc5fdda350cc35b627e443ea5',payloadHash:'2866ef269ee034ea71621a01cd50913a9a83d6c6a0898e44046f1c8ee7489eb6'});
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const pack=(edges,end)=>{const out=new Uint8Array(4*(edges.length+1)),d=new DataView(out.buffer);edges.forEach((v,i)=>d.setUint32(i*4,v,true));d.setUint32(edges.length*4,end,true);return out;};
async function verifyTrace(edges,end){
 if(!(edges instanceof Uint32Array)||edges.length!==FRIENDS_CARRIER.edges||end!==FRIENDS_CARRIER.end||await hash(pack(edges,end))!==FRIENDS_CARRIER.traceHash)throw Error('Fixed actual native carrier trace mismatch.');
 const result=decodeGeneratedPb3Trace(edges,end);if(result.measured.length!==FRIENDS_CARRIER.intervals||await hash(Uint8Array.of(...result.first,...result.second))!==FRIENDS_CARRIER.payloadHash)throw Error('Fixed native decoded envelope mismatch.');return result;
}
export async function openGeneratedFriendsCarrierPeer(input={}){
 if(!input||Reflect.ownKeys(input).length!==2)throw Error('Only exact generated Friends software and native role.');
 const d=Object.getOwnPropertyDescriptors(input);for(const k of ['binary','role'])if(!Object.hasOwn(d[k]??{},'value'))throw Error('Generated plain role/software only.');
 const {binary,role}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value]));
 if(!(binary instanceof Uint8Array)||!Object.hasOwn(PIN,role)||binary.length>1024*1024)throw Error('Exact distinct generated Friends role required.');
 const owned=new Uint8Array(binary);if(await hash(owned)!==PIN[role])throw Error('Native Friends role pin mismatch.');
 const mod=await WebAssembly.compile(owned);owned.fill(0);if(WebAssembly.Module.imports(mod).length)throw Error('Unexpected native imports.');
 return create(mod,role,new WeakMap());
}
async function create(mod,role,lineage,restore=null){
 const {exports:e}=await WebAssembly.instantiate(mod);e._initialize();
 const tx=role==='native-tx',opened=tx?e.friends_pb3_open():e.friends_bff_open();
 if(opened!==1)throw Error('Fixed native Friends startup refused.');
 let live=true,stage='ready',ticks=0,index=0,trace=null,restoring=restore!==null;
 const active=()=>{if(!live)throw Error('Generated native Friends guest discarded.');};
 const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
 const checkpointBytes=()=>{active();const ok=tx?e.friends_pb3_state():e.friends_bff_capture();if(ok!==1)throw Error('Native Friends partial state cannot be captured.');return {state:view(e.t7_checkpoint_buffer(),2398).slice(),battery:view(e.t7_checkpoint_eeprom_buffer(),4098).slice(),lcd:view(e.t7_lcd_rgba(),48*31*4).slice()};};
 const same=(a,b)=>eq(a.state,b.state)&&eq(a.battery,b.battery)&&eq(a.lcd,b.lcd);
 function scrub(cp){cp.state.fill(0);cp.battery.fill(0);cp.lcd.fill(0);}
 function cpu(cp){const v=new DataView(cp.state.buffer),w=64+256;return {pc:v.getUint16(44,true),marker:cp.state[w+0x82],bytes:[...cp.state.subarray(w+0x90,w+0x90+28)]};}
 const txTrace=()=>{if(!tx||e.friends_pb3_done()!==1||e.friends_pb3_count()!==FRIENDS_CARRIER.edges)throw Error('Native TX trace incomplete.');return {edges:new Uint32Array(e.memory.buffer,e.friends_pb3_edges(),e.friends_pb3_count()).slice(),end:e.friends_pb3_end()};};
 if(restore){
  if(tx){
   if(restore.kind==='terminal'){for(;!e.friends_pb3_done()&&ticks<64;ticks++)if(e.friends_pb3_step(10000)!==1)throw Error('Native transmitter recreation failed');const tr=txTrace();await verifyTrace(tr.edges,tr.end);}
   // TX original generated ABI has no native restore. Exact deterministic
   // recreation only, including encoded native state/EEPROM/LCD compare.
  }else{
   view(e.t7_checkpoint_buffer(),2398).set(restore.cp.state);view(e.t7_checkpoint_eeprom_buffer(),4098).set(restore.cp.battery);
   if(e.friends_bff_restore()!==1)throw Error('Native PA7 checkpoint restore refused.');
  }
  stage=restore.kind;const now=checkpointBytes();try{if(!same(now,restore.cp))throw Error('Exact generated native state differs on restore/recreation.');}finally{scrub(now);}
 }else if(!tx&&e.friends_bff_measured_pulse(0,4000)!==1)throw Error('Native PA7 wait baseline refused.');
 const base=restore?.base??checkpointBytes();
 const ready=()=>{active();if(stage!=='ready'||restoring)return false;const current=checkpointBytes();try{return same(current,base)&&(tx?e.friends_pb3_count()===0&&!e.friends_pb3_done():e.friends_bff_measured_cycles()===4000);}finally{scrub(current);}};
 const terminal=async()=>{
  if(stage!=='terminal')throw Error('No complete native carrier state.');
  const cp=checkpointBytes();try{
   if(tx){const r=txTrace();await verifyTrace(r.edges,r.end);if(!eq(cp.battery,base.battery))throw Error('Native TX EEPROM changed.');return {role,edges:r.edges.length,end:r.end,traceHash:FRIENDS_CARRIER.traceHash,pc:cpu(cp).pc,marker:cpu(cp).marker};}
   const s=cpu(cp);if(s.marker!==0xa1||s.pc!==e.friends_bff_terminal()||await hash(Uint8Array.from(s.bytes))!==FRIENDS_CARRIER.payloadHash||!eq(cp.battery,base.battery))throw Error('Native measured PA7 result mismatch.');
   if(!restoring&&e.friends_bff_measured_cycles()!==FRIENDS_CARRIER.receiverCycles)throw Error('Actual measured native cycle count mismatch.');
   return {role,...s,payloadHash:FRIENDS_CARRIER.payloadHash,measuredCycles:restoring?null:e.friends_bff_measured_cycles(),originalMeasuredCycles:FRIENDS_CARRIER.receiverCycles,restored:restoring};
  }finally{scrub(cp);}
 };
 return Object.freeze({
  stamp:'SYNTHETIC TEST ONLY',model:'friends',role,profile:'friends-native-pb3-pa7-measured-v1',
  ready,inspectBaseline(){const q=checkpointBytes();try{return {...cpu(q),ready:ready(),nativeCapture:true,edgeCount:tx?e.friends_pb3_count():null,measuredCycles:tx?null:e.friends_bff_measured_cycles()};}finally{scrub(q);}},
  progress(){active();return {stage,ticks,index,edges:tx?e.friends_pb3_count():null,measuredCycles:tx?null:e.friends_bff_measured_cycles()};},
  begin(){if(!ready())throw Error('Actual native Friends ready baseline unavailable.');stage=tx?'emitting':'waiting-trace';},
  tickTx(){active();if(!tx||stage!=='emitting'||ticks>=64)throw Error('Native PB3 TX start or bounded budget refused.');if(e.friends_pb3_step(10000)!==1)throw Error('Native PB3 step failed.');ticks++;if(e.friends_pb3_done())stage='terminal';return stage==='terminal';},
  async takeTrace(){active();if(!tx||stage!=='terminal')throw Error('Native TX trace not complete.');const tr=txTrace();await verifyTrace(tr.edges,tr.end);return tr;},
  async stageTrace(edges,end){active();if(tx||stage!=='waiting-trace')throw Error('Actual native PA7 trace not waiting.');const copy=new Uint32Array(edges),r=await verifyTrace(copy,end);active();if(stage!=='waiting-trace')throw Error('Generated receiver ownership changed.');const q=checkpointBytes();try{if(!same(q,base)||e.friends_bff_measured_cycles()!==4000)throw Error('Native receiver changed while waiting.');}finally{scrub(q);}trace=r.measured.map(v=>({...v}));stage='review';return true;},
  approve(){active();if(tx||stage!=='review'||trace?.length!==FRIENDS_CARRIER.intervals)throw Error('Actual native receiver requires complete reviewed trace.');const q=checkpointBytes();try{if(!same(q,base)||e.friends_bff_measured_cycles()!==4000)throw Error('Native receiver baseline changed before approval.');}finally{scrub(q);}stage='consuming';},
  tickRx(){active();if(tx||stage!=='consuming'||!trace||index>=trace.length)throw Error('Actual native PA7 pulse requires explicit reviewed start.');const q=trace[index];if(e.friends_bff_measured_pulse(q.carrier,q.cycles)!==1)throw Error('Native measured pulse refused.');index++;if(index===trace.length)stage='terminal';return stage==='terminal';},
  terminal,
  checkpoint(){active();if(!['ready','terminal'].includes(stage))throw Error('Generated native partial state cannot become checkpoint.');const cp=checkpointBytes(),token=Object.freeze({stamp:'SYNTHETIC TEST ONLY',kind:stage,role});lineage.set(token,{kind:stage,cp,base});return token;},
  matchesCheckpoint(token){active();const row=lineage.get(token);if(!row||row.kind!==stage)return false;const q=checkpointBytes();try{return same(q,row.cp);}finally{scrub(q);}},
  exportColdFixture(baseToken,endToken){active();if(tx||restoring||stage!=='terminal')throw Error('Only actual generated PA7 terminal cold fixture.');const a=lineage.get(baseToken),b=lineage.get(endToken);if(a?.kind!=='ready'||b?.kind!=='terminal'||!same(a.cp,base))throw Error('Exact owned generated PA7 cold pair required.');const current=checkpointBytes();try{if(!same(b.cp,current))throw Error('Exact owned generated PA7 cold pair required.');}finally{scrub(current);}const copy=q=>({state:q.state.slice(),battery:q.battery.slice(),lcd:q.lcd.slice()});return {baseline:copy(a.cp),displaced:copy(b.cp)};},
  releaseCheckpoint(token){const row=lineage.get(token);if(row){scrub(row.cp);lineage.delete(token);}},
  rebuild(token){const row=lineage.get(token);if(!row)throw Error('Unknown generated native role checkpoint.');return create(mod,role,lineage,row);},
  abort(){active();if(stage==='terminal'||stage==='ready')return true;stage='discard';trace=null;return true;},
  free(){if(live){live=false;new Uint8Array(e.memory.buffer).fill(0);trace=null;}}
 });
}

// Independent exact generated oracle: no caller checkpoint is loaded until
// every byte matches a fresh actual PB3→PA7 native execution and snapshots.
export async function verifyGeneratedFriendsCarrierCold(input={}){
 if(!input||Reflect.ownKeys(input).length!==3)throw Error('Exact generated cold receiver pair only.');
 const d=Object.getOwnPropertyDescriptors(input);for(const k of ['txBinary','rxBinary','saved'])if(!Object.hasOwn(d[k]??{},'value'))throw Error('Generated cold plain values only.');
 const {txBinary,rxBinary,saved}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value]));
 if(!(txBinary instanceof Uint8Array)||!(rxBinary instanceof Uint8Array)||!saved||Reflect.ownKeys(saved).length!==2)throw Error('Exact generated cold receiver pair only.');
 const ownPair=Object.getOwnPropertyDescriptors(saved),safe={};for(const key of ['baseline','displaced']){
  const row=ownPair[key];if(!row||!Object.hasOwn(row,'value')||!row.value||Reflect.ownKeys(row.value).length!==3)throw Error('Exact generated cold snapshots required.');
  const fields=Object.getOwnPropertyDescriptors(row.value);safe[key]={};for(const [name,len] of [['state',2398],['battery',4098],['lcd',5952]]){
   const field=fields[name];if(!field||!Object.hasOwn(field,'value')||!(field.value instanceof Uint8Array)||field.value.length!==len)throw Error('Exact generated cold snapshots required.');safe[key][name]=new Uint8Array(field.value);
  }
 }
 const txOwned=new Uint8Array(txBinary),rxOwned=new Uint8Array(rxBinary);const peers=[],tokens=[];let expected=null;
 const eqPair=(a,b)=>eq(a.state,b.state)&&eq(a.battery,b.battery)&&eq(a.lcd,b.lcd);
 try{
  const tx=await openGeneratedFriendsCarrierPeer({binary:txOwned,role:'native-tx'});peers.push(tx);const rx=await openGeneratedFriendsCarrierPeer({binary:rxOwned,role:'native-rx'});peers.push(rx);
  const base=rx.checkpoint();tokens.push([rx,base]);tx.begin();rx.begin();for(let i=0;i<24;i++)tx.tickTx();const v=await tx.takeTrace();await rx.stageTrace(v.edges,v.end);rx.approve();for(let i=0;i<504;i++)rx.tickRx();await rx.terminal();const end=rx.checkpoint();tokens.push([rx,end]);expected=rx.exportColdFixture(base,end);
  if(!eqPair(safe.baseline,expected.baseline)||!eqPair(safe.displaced,expected.displaced))throw Error('Exact generated cold receiver oracle mismatch.');
  // The same fixed RX binary was pinned by open above; now restore the
  // provided exact validated bytes in new native guests, not a host ledger.
  const mod=await WebAssembly.compile(rxOwned);
  const a=await create(mod,'native-rx',new WeakMap(),{kind:'ready',cp:safe.baseline,base:safe.baseline});
  peers.push(a);const b=await create(mod,'native-rx',new WeakMap(),{kind:'terminal',cp:safe.displaced,base:safe.baseline});peers.push(b);
  const witness=await b.terminal();return {stamp:'SYNTHETIC TEST ONLY',coldBaseline:true,coldDisplaced:true,nativePayloadHash:witness.payloadHash,nativeBytes:witness.bytes,stockVerified:false,unlocks:false};
 }finally{for(const [g,t] of tokens)g.releaseCheckpoint(t);for(const g of peers)g.free();for(const cp of [...Object.values(safe),...Object.values(expected??{})]){cp.state.fill(0);cp.battery.fill(0);cp.lcd.fill(0);}txOwned.fill(0);rxOwned.fill(0);}
}
