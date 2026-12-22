// Isolated operator-only stock diagnostic. No normal shelf, IndexedDB,
// key search, network, or automatic acceptance. Caller supplies authorized
// firmware and independent expected hash; snapshots stay in this session.
import {openCompiledLinkRoomRuntime} from './paradise-link-room-full-runtime.mjs';
import {openParadiseGiftCable,PARADISE_GIFT_EDITIONS} from './paradise-gift-lab.mjs';
import {inspectParadiseNativeWire} from './paradise-link-quiet.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const ROM_SIZE=0x1000000,MAX_STATE=64*1024*1024,REAL=Symbol('pinned native operator');
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const hash=async b=>hex(await crypto.subtle.digest('SHA-256',b));
const shaOK=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const bounded=(x,max=240)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[\x00-\x1f\x7f]/.test(x);
function marker(bytes,off,text){return [...text].every((c,i)=>bytes[off+i]===c.charCodeAt(0));}
// Exact original owner Link Room header observations, not a signature.
export function nativeLabMarker(bytes){
 if(nativeByteLength(bytes)!==ROM_SIZE)return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(!marker(bytes,0,'SONIXDEV')||view.getUint32(0x1f8,true)!==0x5a5a0033||
 !marker(bytes,0x100000,'SN_FWIN\0')||!marker(bytes,0x186a40,'SONIXDEV')||!marker(bytes,0x18b7b3,'PSID_YD03_MYLAB_CHARA'))return null;
 const version=String.fromCharCode(...bytes.subarray(0x100008,0x100010)).replace(/\0+$/,'');
 return {version,compatibility:marker(bytes,0x19d100,'PLMLABP1')||marker(bytes,0x19d100,'PXMLABP1')};
}
function copyFixture(input,role,action){
 const expected=action==='playdate'||role==='receiver'?'paradise':'mylab';
 if(!input||input.model!==expected||!shaOK(input.sha256)||!bounded(input.revision,80)||!bounded(input.reviewRef)||
   (expected==='paradise'&&!PARADISE_GIFT_EDITIONS.includes(input.edition))||(expected==='mylab'&&(input.edition!=='my-lab'||input.revision!=='v1.0.00')))
  throw Error('Provide the exact reviewed model, edition, revision, expected SHA-256 and fixture reference.');
 if(nativeByteLength(input.firmware)!==ROM_SIZE)throw Error('Require a full authorized 16 MiB dump.');
 if(input.key!==undefined&&(!Number.isSafeInteger(input.key)||input.key<0||input.key>0xffffffff))throw Error('Local key must be a valid u32.');
 if(expected==='mylab'&&input.key===undefined)throw Error('Native My Lab requires an owner-supplied local boot key; no key search is performed.');
 const firmware=new Uint8Array(input.firmware),lab=nativeLabMarker(firmware);
 if(expected==='mylab'&&(!lab||lab.version!=='v1.0.00'||lab.compatibility)||expected==='paradise'&&lab){firmware.fill(0);throw Error('Wrong My Lab/Paradise native firmware family.');}
 return {model:expected,edition:input.edition,revision:input.revision,reviewRef:input.reviewRef,sha256:input.sha256,firmware,key:input.key};
}
export async function stageParadiseOperatorFixtures({action,sender,receiver,authorized,signal}={}){
 if(authorized!==true||!['gift','playdate','food','invite'].includes(action))throw Error('Explicitly authorize disposable stock diagnostics and choose one action.');
 const staged={};const current=()=>{if(signal?.aborted)throw Error('Operator fixture canceled.');};
 try{
  current();staged.sender=copyFixture(sender,'sender',action);staged.receiver=copyFixture(receiver,'receiver',action);
  if(['food','invite'].includes(action)&&staged.receiver.edition!=='neon-planets')throw Error('Food and Lab Invite require Neon Planets.');
  if(action==='playdate'&&(staged.sender.edition!==staged.receiver.edition||staged.sender.revision!==staged.receiver.revision||staged.sender.sha256!==staged.receiver.sha256))throw Error('This isolated runner requires the same exact Paradise firmware and edition for both peers.');
  for(const f of Object.values(staged)){if(await hash(f.firmware)!==f.sha256)throw Error('Provided firmware does not match its independent expected SHA-256.');current();}
  return staged;
 }catch(e){for(const f of Object.values(staged)){f.firmware.fill(0);f.key=undefined;}throw e;}
}
const clearFixture=f=>{f.firmware.fill(0);f.key=undefined;};
const identity=f=>Object.freeze({model:f.model,edition:f.edition,revision:f.revision,sha256:f.sha256,reviewRef:f.reviewRef,stockVerified:false});
function openGuest(BrowserCore,f){
 const guest=new BrowserCore();
 try{
  if(f.model==='mylab')guest.load_mylab_native(f.firmware,f.key);
  else{guest.load_paradise(f.firmware,f.key??0,f.key!==undefined);guest.set_rom_name(f.edition+'.bin');}
  const w=guest.width(),h=guest.height();
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>320||h>320)throw Error('Unexpected native LCD dimensions.');
  return guest;
 }catch(e){guest.free();throw e;}
}
const roles=['sender','receiver'];
function bytesFrom(value,max){const n=nativeByteLength(value);if(n<1||n>max)throw Error('Native diagnostic returned invalid byte length.');return new Uint8Array(value);}
// No factory injection into this exported production path: real pinned loader.
export async function openParadiseStockOperator(options){
 const {action,sender,receiver,authorized,signal,js,wasm}=options??{};
 const jsLen=nativeByteLength(js),wasmLen=nativeByteLength(wasm);
 if(jsLen<1||wasmLen<1||jsLen>65536||wasmLen>2*1024*1024)throw Error('Select exact owner-local compiled diagnostic files.');
 const code=new Uint8Array(js),binary=new Uint8Array(wasm);let staged;
 try{
  staged=await stageParadiseOperatorFixtures({action,sender,receiver,authorized,signal});
  if(signal?.aborted)throw Error('Operator fixture canceled.');
  const native=await openCompiledLinkRoomRuntime({js:code,wasm:binary});
  if(signal?.aborted)throw Error('Operator fixture canceled.');
  return makeParadiseOperator(native.BrowserCore,staged,action,signal,REAL);
 }catch(e){for(const f of Object.values(staged??{}))clearFixture(f);throw e;}
 finally{code.fill(0);binary.fill(0);}
}
// Internal generated test seam: receipt never says stock, approval or unlock.
// The production factory above supplies only the exact compiled native class.
export function makeParadiseOperator(BrowserCore,staged,action,signal,provenance){
 let guests={},phase='opening',cable=null,busy=false,disposed=false,wire=null,quiet=null,imported=null;
 const snapshots={baseline:{},post:{},rollback:{}},observations={};
 const current=()=>{if(disposed||signal?.aborted)throw Error('Disposable session canceled.');};
 const must=(...allowed)=>{current();if(busy||!allowed.includes(phase))throw Error('Finish or cancel the current operator stage first.');};
 function wipe(record){record?.bytes?.fill(0);}
 function dispose(){
  if(disposed)return;disposed=true;phase='closed';signal?.removeEventListener('abort',dispose);
  try{cable?.close();}catch{}cable=null;
  for(const g of Object.values(guests))try{g.free();}catch{}
  guests={};for(const f of Object.values(staged))clearFixture(f);
  for(const set of Object.values(snapshots))for(const record of Object.values(set))wipe(record);
 }
 try{current();for(const r of roles)guests[r]=openGuest(BrowserCore,staged[r]);phase='prepare';signal?.addEventListener('abort',dispose,{once:true});current();}catch(e){dispose();throw e;}
 function rawFrame(role){current();const g=guests[role];if(!g)throw Error('Unknown guest role.');
  const w=g.width(),h=g.height(),bytes=bytesFrom(g.frame(),320*320*4);
  if(bytes.length!==w*h*4){bytes.fill(0);throw Error('Native LCD byte length mismatch.');}
  return {width:w,height:h,bytes};
 }
 function step(count=1){
  must('prepare','linked','post','reloaded','rolled-back');
  if(!Number.isSafeInteger(count)||count<1||count>1000)throw Error('Use 1–1000 emulated millisecond steps.');
  try{
   if(cable)cable.step(count);
   else for(let i=0;i<count;i++)for(const guest of Object.values(guests)){guest.tick(1000);guest.wire_take();}
  }catch(e){dispose();throw e;}
 }
 function press(role,mask,wheel=0){
  must('prepare','linked','post','reloaded','rolled-back');
  if(!roles.includes(role)||![[1,0],[2,0],[4,0],[8,0],[0,1],[0,-1]].some(([m,w])=>m===mask&&w===wheel))throw Error('Choose a native control.');
  const g=guests[role];
  try{g.input(mask,wheel);step(mask===8?900:120);g.input(0,0);step(40);}catch(e){dispose();throw e;}
 }
 async function observe(stage,note){
  if(!bounded(note,300))throw Error('Enter a concrete native menu/LCD observation, not an assumed result.');
  const result={note,lanes:{}};
  for(const role of roles){const f=rawFrame(role);try{result.lanes[role]={width:f.width,height:f.height,frameSha256:await hash(f.bytes),
    cycles:guests[role].execution_cycles().toString(),rtcSeconds:guests[role].rtc_seconds()};current();
    if(staged[role].model==='paradise'){const witnessState=bytesFrom(guests[role].save(),MAX_STATE);try{result.lanes[role].witnessStateSha256=await hash(witnessState);current();}finally{witnessState.fill(0);}}
    else result.lanes[role].witnessStateUnavailable='Native My Lab checkpoints disabled';}finally{f.bytes.fill(0);}}
  observations[stage]=result;
 }
 async function capture(set){
  for(const role of roles){if(staged[role].model==='mylab'){snapshots[set][role]={unavailable:'Native My Lab checkpoints disabled in compiled owner runtime'};continue;}
   const bytes=bytesFrom(guests[role].save(),MAX_STATE);try{const digest=await hash(bytes);current();wipe(snapshots[set][role]);snapshots[set][role]={sha256:digest,bytes};}catch(e){bytes.fill(0);throw e;}}
 }
 async function freshRestore(role,record){
  if(!record?.bytes||await hash(record.bytes)!==record.sha256)throw Error('Invalid retained diagnostic checkpoint.');
  current();const next=openGuest(BrowserCore,staged[role]);
  try{const restoreBytes=new Uint8Array(record.bytes);try{next.restore(restoreBytes);}finally{restoreBytes.fill(0);}current();const previous=guests[role];guests[role]=next;previous.free();
   const observed=bytesFrom(next.save(),MAX_STATE);try{const digest=await hash(observed);current();return digest;}finally{observed.fill(0);}
  }catch(e){if(guests[role]!==next)next.free();throw e;}
 }
 async function run(allowed,fn){must(...allowed);busy=true;try{return await fn();}catch(e){if(signal?.aborted)dispose();throw e;}finally{busy=false;}}
 const receipt=()=>Object.freeze({stamp:provenance===REAL?'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED':'SYNTHETIC TEST ONLY',action,phase,
  fixtures:Object.fromEntries(roles.map(r=>[r,identity(staged[r])])),
  observations:structuredClone(observations),wire,quiet,coldImport:imported,
  checkpoints:Object.fromEntries(Object.entries(snapshots).map(([stage,set])=>[stage,Object.fromEntries(Object.entries(set).map(([role,{bytes,...meta}])=>[role,{...meta,length:bytes?.length??null}]))])),
  nativeMenuWitnessVerified:false,guestVerified:false,losslessVerified:false,unlocks:false});
 return Object.freeze({
  frame(role){must('prepare','linked','post','reloaded','rolled-back');return rawFrame(role);},step,press,receipt,dispose,
  baseline(note){return run(['prepare'],async()=>{await observe('baseline',note);await capture('baseline');for(const r of roles){const s=inspectParadiseNativeWire(guests[r]);if(s.rxFifo+s.rxHost+s.txFifo+s.txHost)throw Error('Native queues not empty. Let the unlinked guests settle; do not force a clear.');}
   try{cable=openParadiseGiftCable(guests.sender,guests.receiver,{requireNativeQuiet:true});phase='linked';return receipt();}catch(e){dispose();throw e;}});},
  seal(note){return run(['linked'],async()=>{if(!bounded(note,300))throw Error('Enter a concrete native menu/LCD observation, not an assumed result.');wire=cable.report();if(!wire.labBytes||!wire.paradiseBytes)throw Error('No bidirectional native data yet.');try{quiet=cable.sealQuiet();}catch(e){if(!String(e.message).includes('not quiet'))dispose();throw e;}try{cable.close();}catch(e){dispose();throw e;}cable=null;phase='post';try{await observe('post',note);await capture('post');return receipt();}catch(e){dispose();throw e;}});},
  reload(){return run(['post'],async()=>{if(!snapshots.post.receiver?.bytes)throw Error('Receiver checkpoint unavailable. Record post-transfer observation first.');
   try{for(const r of roles)if(snapshots.post[r]?.bytes){const digest=await freshRestore(r,snapshots.post[r]);snapshots.post[r].freshDigest=digest;}phase='reloaded';return receipt();}
   catch(e){dispose();throw e;}});},
  recordReload(note){return run(['reloaded'],async()=>{await observe('reloaded',note);return receipt();});},
  rollback(){return run(['reloaded'],async()=>{if(!observations.reloaded)throw Error('Record native reload observation first.');
   try{await capture('rollback');for(const r of roles)if(snapshots.baseline[r]?.bytes){const digest=await freshRestore(r,snapshots.baseline[r]);snapshots.rollback[r].restoredDigest=digest;snapshots.rollback[r].baselineMatch=digest===snapshots.baseline[r].sha256;}phase='rolled-back';return receipt();}
   catch(e){dispose();throw e;}});},
  recordRollback(note){return run(['rolled-back'],async()=>{await observe('rolled-back',note);return receipt();});},
  checkpoint(role,stage){must('post','reloaded','rolled-back');if(!roles.includes(role)||!['baseline','post'].includes(stage)||!snapshots[stage][role]?.bytes)throw Error('No retained native diagnostic checkpoint for that role.');return new Uint8Array(snapshots[stage][role].bytes);},
  // Cold browser resume intentionally accepts only manual local checkpoint
  // exports with a matching prior operator receipt. Prior witnesses are
  // imported as unverified metadata, never represented as this run's wire proof.
  resumeCold(options){return run(['prepare'],async()=>{
   const {receiptText,baseline,post}=options??{};
   if(typeof receiptText!=='string'||receiptText.length<2||receiptText.length>65536)throw Error('Provide a bounded prior diagnostic receipt.');
   const prior=JSON.parse(receiptText),wanted=provenance===REAL?'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED':'SYNTHETIC TEST ONLY';
   if(prior?.stamp!==wanted||prior.action!==action||prior.phase!=='post'||prior.guestVerified!==false||prior.unlocks!==false)
    throw Error('Prior receipt must be the matching unverified post-transfer operator stage.');
   const stagedRecords={baseline:{},post:{}};
   try{
    for(const r of roles){
     const f=staged[r],id=prior.fixtures?.[r];
     if(id?.sha256!==f.sha256||id.model!==f.model||id.edition!==f.edition||id.revision!==f.revision||id.reviewRef!==f.reviewRef)
      throw Error('Prior receipt identifies a different reviewed firmware.');
     for(const [stage,files] of [['baseline',baseline],['post',post]]){
      const meta=prior.checkpoints?.[stage]?.[r],provided=files?.[r];
      if(f.model==='mylab'){
       if(provided!==undefined&&provided!==null)throw Error('Native My Lab checkpoints are unavailable; do not import a substitute.');
       stagedRecords[stage][r]={unavailable:'Native My Lab checkpoints disabled in compiled owner runtime'};continue;
      }
      if(!shaOK(meta?.sha256)||nativeByteLength(provided)!==meta.length)throw Error('Missing or wrong-length reviewed checkpoint: '+stage+' '+r);
      stagedRecords[stage][r]={sha256:meta.sha256,bytes:bytesFrom(provided,MAX_STATE)};
     }
    }
    for(const stage of ['baseline','post'])for(const rec of Object.values(stagedRecords[stage]))if(rec.bytes){if(await hash(rec.bytes)!==rec.sha256)throw Error('Imported checkpoint SHA-256 mismatch.');current();}
    imported=Object.freeze({priorReceiptSha256:await hash(new TextEncoder().encode(receiptText)),priorObservationClaim:bounded(prior.observations?.post?.note,300)?prior.observations.post.note:null,priorWireUnverified:true,sourceCheckpointUnavailable:staged.sender.model==='mylab',browserProcessIndependentlyVerified:false});
    current();
    Object.assign(snapshots.baseline,stagedRecords.baseline);Object.assign(snapshots.post,stagedRecords.post);
    for(const r of roles)if(snapshots.post[r]?.bytes)snapshots.post[r].freshDigest=await freshRestore(r,snapshots.post[r]);
    phase='reloaded';return receipt();
   }catch(e){for(const set of Object.values(stagedRecords))for(const record of Object.values(set))wipe(record);dispose();throw e;}
  });},
  displaced(role){must('rolled-back');if(!roles.includes(role)||!snapshots.rollback[role]?.bytes)throw Error('No displaced native checkpoint.');return new Uint8Array(snapshots.rollback[role].bytes);}
 });
}
