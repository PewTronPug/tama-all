import {nativeByteLength} from './native-byte-length.mjs';
import {instantiateSmartCardLab} from './smart-card-browser-runtime.mjs?v=native-companion-owned-2';
export const SMART_READONLY_STOCK_PIN='cf7ccb6ba08061e0e500fafea40c8473c099f8fcceb21e9076202ed78c965d66';
const size=16*1024*1024,cards=new Set([0x20000,0x100000,0x200000]),header=new TextEncoder().encode('BANDAINTPD_0_0_0TAMASUMA_TIM0000');
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b,hashText=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const exact=(o,k)=>o&&typeof o==='object'&&Reflect.ownKeys(o).length===k.length&&k.every(v=>Object.hasOwn(o,v));
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x);
export function smartReadOnlyMountAllowed({state,baseline,expected,inputMask}={}){
 return Boolean(state&&baseline&&inputMask===0&&Number.isSafeInteger(expected)&&state.revision===expected&&!state.mounted&&!state.mountedOnce&&
  !state.chipSelected&&!state.pendingCardBytes&&!state.internalNorBusy&&!state.fault&&
  state.guestCycles===baseline.guestCycles&&state.norRevision===baseline.norRevision);
}
export async function openSmartStockReadOnly(options){
 assert(exact(options,['binary','firmware','card','capture','review','authorized']),'Exact reviewed local Smart card inputs required.');
 const {binary,firmware,card,capture,review,authorized}=options,r=review&&{...review};
 assert(authorized===true&&exact(r,['edition','revision','firmwareSha256','cardSha256','captureSha256'])&&text(r.edition,80)&&text(r.revision,120)&&[r.firmwareSha256,r.cardSha256,r.captureSha256].every(hashText),'Confirm exact authorized edition/revision and independent fixture hashes.');
 assert(nativeByteLength(firmware)===size&&cards.has(nativeByteLength(card))&&integer(nativeByteLength(capture),1,1024*1024)&&integer(nativeByteLength(binary),1,2*1024*1024),'Use exact 16 MiB firmware, 128 KiB/1 MiB/2 MiB original card and bounded capture reference.');
 const rom=new Uint8Array(firmware),media=new Uint8Array(card),reference=new Uint8Array(capture),wasm=new Uint8Array(binary);
 let e,mod;
 const destroy=x=>{if(x){try{x.web_stock_card_discard();}finally{new Uint8Array(x.memory.buffer).fill(0);}}};
 try{
  const [f,c,ref,b]=await Promise.all([digest(rom),digest(media),digest(reference),digest(wasm)]);
  assert(f===r.firmwareSha256&&c===r.cardSha256&&ref===r.captureSha256&&b===SMART_READONLY_STOCK_PIN,'Measured Smart/card/capture or exact native candidate hash differs.');
  assert(header.every((v,i)=>v===media[0x10+i]),'Original Smart card header not recognized; no card opened.');
  mod=await WebAssembly.compile(wasm);const names=WebAssembly.Module.exports(mod).map(v=>v.name);
  assert(!names.some(n=>n.startsWith('web_fixture_')||n==='web_run'||n==='web_keys'||n==='web_rtc_install')&&['web_stock_card_mount','web_stock_card_run','web_stock_card_fault','web_stock_card_restore_once'].every(n=>names.includes(n)),'Unexpected private stock read-only ABI.');
  ({exports:e}=await instantiateSmartCardLab(mod));
  const ptr=e.web_reserve();assert(ptr,'Native disposable Smart firmware input unavailable.');
  new Uint8Array(e.memory.buffer,ptr,rom.length).set(rom);
  assert(e.web_open(rom.length)===1,'Native Smart firmware geometry rejected.');
 }catch(err){destroy(e);media.fill(0);throw err;}
 finally{rom.fill(0);reference.fill(0);wasm.fill(0);}
 let alive=true,busy=false,mountedOnce=false,ejected=false,baseline=null,post=null,baselinePair=null,postPair=null,displacedPair=null,rollbackProof=null,displacedEligible=false,readsBeforeEject=0,inputMask=0;
 const wipePair=p=>{p?.rtc.fill(0);p?.nor.fill(0);};
 const clearBaseline=()=>{wipePair(baselinePair);baselinePair=null;baseline=null;};
 const viewFor=(guest,p,n)=>{assert(integer(p,1,guest.memory.buffer.byteLength)&&integer(n,1,guest.memory.buffer.byteLength-p),'Native diagnostic memory boundary rejected.');return new Uint8Array(guest.memory.buffer,p,n);};
 const view=(p,n)=>viewFor(e,p,n);
 const owns=()=>assert(alive,'Disposable Smart guest discarded.');
 const close=()=>{if(alive){alive=false;destroy(e);e=null;media.fill(0);wipePair(baselinePair);wipePair(postPair);wipePair(displacedPair);baselinePair=postPair=displacedPair=null;}};
 const check=()=>{owns();if(busy)throw Error('Finish the prior local checkpoint hash first.');const fault=e.web_stock_card_fault();
  if(fault){close();throw Error(fault===0x200?'Native card SPI reply overflow; whole diagnostic quarantined.':'Native card issued non-read command 0x'+(fault&255).toString(16).padStart(2,'0')+'; read-only diagnostic discarded. Original card unchanged.');}};
 function probe(){
  owns();const flags=e.web_stock_card_flags();return Object.freeze({revision:e.web_stock_card_revision(),mounted:Boolean(flags&1),chipSelected:Boolean(flags&2),pendingCardBytes:Boolean(flags&4),internalNorBusy:Boolean(flags&8),fault:e.web_stock_card_fault(),nativeCardReads:e.web_stock_card_reads(),nativeCardWrites:e.web_stock_card_writes(),norRevision:e.web_flash_revision(),guestCycles:String(e.sm_cycles()),mountedOnce,ejected});
 }
 function frame(){owns();if(busy)return null;return readFrame(e);}
 function readFrame(native){const p=native.web_frame();if(!p)return null;const raw=new Uint16Array(native.memory.buffer,p,128*128),rgba=new Uint8ClampedArray(128*128*4);for(let i=0;i<raw.length;i++){const v=raw[i],j=i*4;rgba[j]=(v>>>11)*255/31;rgba[j+1]=((v>>>5)&63)*255/63;rgba[j+2]=(v&31)*255/31;rgba[j+3]=255;}return rgba;}
 function rawPair(native){
  const n=native.web_stock_card_rtc_snapshot(),p=native.web_stock_card_nor_snapshot();assert(integer(n,1,0x40000)&&p,'Native paired checkpoint unavailable.');
  return {rtc:viewFor(native,native.web_rtc_slot(),n).slice(),nor:viewFor(native,p,size).slice(),guestCycles:String(native.sm_cycles())};
 }
 async function pairReceipt(pair,stage,state,lcd=null){
  const [rtcSha256,norSha256,lcdSha256]=await Promise.all([digest(pair.rtc),digest(pair.nor),lcd?digest(new Uint8Array(lcd)):null]);owns();
  return Object.freeze({stage,rtcSha256,norSha256,lcdSha256,guestCycles:pair.guestCycles,norRevision:state.norRevision,rtcBytes:pair.rtc.length,norBytes:pair.nor.length});
 }
 function quiet(state){return inputMask===0&&!state.mounted&&!state.chipSelected&&!state.pendingCardBytes&&!state.internalNorBusy&&!state.fault;}
 async function snapshot(stage){
  check();assert(stage==='baseline'?!mountedOnce&&!baseline:stage==='post-read'&&ejected&&!post,'Snapshot must precede mounting or follow successful quiet ejection.');
  const state=probe();assert(quiet(state),'Released controls and quiet empty native slot and NOR required for paired snapshot.');
  busy=true;let pair=null;
  try{pair=rawPair(e);const lcd=readFrame(e),receipt=await pairReceipt(pair,stage,state,lcd);assert(e.web_flash_revision()===state.norRevision&&String(e.sm_cycles())===state.guestCycles,'Native guest changed while hashing checkpoint.');
   if(stage==='baseline'){baseline=receipt;baselinePair=pair;}else{post=receipt;postPair=pair;}pair=null;return receipt;
  }finally{wipePair(pair);busy=false;}
 }
 async function fresh(saved,receipt){
  let candidate=null,actual=null;
  try{
   ({exports:candidate}=await instantiateSmartCardLab(mod));owns();const ptr=candidate.web_reserve();assert(ptr,'Fresh native Smart image unavailable.');
   viewFor(candidate,ptr,size).set(saved.nor);assert(candidate.web_open(size)===1,'Fresh native paired NOR rejected.');
   viewFor(candidate,candidate.web_rtc_slot(),saved.rtc.length).set(saved.rtc);assert(candidate.web_stock_card_restore_once(saved.rtc.length)===1,'Fresh detached native RTC restore refused.');
   actual=rawPair(candidate);const [rh,nh]=await Promise.all([digest(actual.rtc),digest(actual.nor)]);owns();
   assert(rh===receipt.rtcSha256&&nh===receipt.norSha256&&actual.guestCycles===receipt.guestCycles&&actual.rtc.length===saved.rtc.length&&actual.nor.length===saved.nor.length,'Fresh native Smart paired RTC/NOR differs.');
   assert(candidate.web_stock_card_media()===0&&candidate.web_stock_card_flags()===0,'Restored native candidate must remain detached and cannot mount.');
   const out=candidate;candidate=null;return {guest:out,proof:Object.freeze({rtcExact:true,norExact:true,guestCyclesExact:true,cardRemountBlocked:true,guestVerified:false,unlocks:false})};
  }finally{wipePair(actual);destroy(candidate);}
 }
 async function rollback(){
  check();assert(ejected&&baselinePair&&postPair&&!rollbackProof&&quiet(probe()),'Capture post-read snapshot and keep detached quiet native guest; rollback is available once.');
  busy=true;let currentPair=null,checked=null,target=null;
  try{
   const state=probe();currentPair=rawPair(e);const displacedReceipt=await pairReceipt(currentPair,'displaced',state);
   checked=await fresh(currentPair,displacedReceipt);owns();destroy(checked.guest);checked.guest=null;
   target=await fresh(baselinePair,baseline);owns();const old=e;e=target.guest;target.guest=null;destroy(old);wipePair(displacedPair);displacedPair=currentPair;currentPair=null;
   rollbackProof=Object.freeze({baseline:baseline,displaced:displacedReceipt,restored:target.proof,displacedFresh:checked.proof,stockPersistenceVerified:false,guestVerified:false,unlocks:false});displacedEligible=true;return rollbackProof;
  }finally{wipePair(currentPair);destroy(checked?.guest);destroy(target?.guest);busy=false;}
 }
 async function recoverDisplaced(){
  check();assert(displacedPair&&rollbackProof&&displacedEligible&&quiet(probe())&&String(e.sm_cycles())===baseline.guestCycles,'Displaced recovery requires the untouched rolled-back guest; new play discards the recovery option.');
  busy=true;let restored=null;
  try{restored=await fresh(displacedPair,rollbackProof.displaced);owns();const old=e;e=restored.guest;restored.guest=null;destroy(old);displacedEligible=false;return restored.proof;}
  finally{destroy(restored?.guest);busy=false;}
 }
 return Object.freeze({stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'smart',edition:r.edition,revision:r.revision,stockCardVerified:false,activePetSafetyVerified:false,unlocks:false,
  probe,frame,snapshot,rollback,recoverDisplaced,
  tick(us){check();assert(integer(us,100,50000),'Use bounded native Smart cycles.');displacedEligible=false;if(!mountedOnce)clearBaseline();const ok=e.web_stock_card_run(us);check();assert(ok===1,'Native Smart guest did not progress.');},
  input(mask){check();assert(integer(mask,0,31),'Use native touch/home controls only.');if(mask===inputMask)return;displacedEligible=false;if(!mountedOnce)clearBaseline();inputMask=mask;e.web_stock_card_keys(mask);},
  mount(expected){check();assert(baseline&&!mountedOnce,'First capture a quiet fresh empty-slot baseline; no replacement or reinsertion.');
   const state=probe();
   if(state.guestCycles!==baseline.guestCycles||state.norRevision!==baseline.norRevision||inputMask!==0){clearBaseline();throw Error('Native baseline changed. Capture a fresh quiet baseline before mounting.');}
   if(!smartReadOnlyMountAllowed({state,baseline,expected,inputMask}))return false;
   const ptr=e.web_stock_card_media();assert(ptr,'Original card mount no longer available.');view(ptr,media.length).set(media);
   if(e.web_stock_card_mount(expected,media.length)!==1){view(ptr,media.length).fill(0);return false;}
   mountedOnce=true;media.fill(0);return true;},
  eject(expected){check();const state=probe();if(!state.mounted||state.revision!==expected||state.nativeCardWrites!==0)return false;
   if(e.web_stock_card_eject(expected)!==1)return false;readsBeforeEject=state.nativeCardReads;ejected=true;return true;},
  receipt(){owns();return Object.freeze({stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'smart',edition:r.edition,revision:r.revision,firmwareSha256:r.firmwareSha256,cardSha256:r.cardSha256,captureSha256:r.captureSha256,baseline,post,rollbackProof,displacedRecoveryAvailable:displacedEligible,cardReads:ejected?readsBeforeEject:e.web_stock_card_reads(),cardWrites:0,mediaModified:false,guestMenuObserved:false,coldReloadObserved:false,rollbackObserved:false,activePetSafetyVerified:false,guestVerified:false,unlocks:false});},
  close
 });
}
