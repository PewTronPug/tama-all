import {createFouruClockCore} from '../fouru-clock-core.mjs';
import {createNormalColorCore,COLOR_MODELS} from '../color-normal-runtime.mjs';
// Export from the exact selected slot; never use the legacy hash fallback.
export const supportsGameCheckpointExport=which=>['tamago','friends','ps','pluscolor','id','idl','fouru','fouruplus'].includes(which);
// T7P1 carries the native profile, firmware identity, and a SHA-256 pair
// digest. A correctly labeled database row alone does not validate its bytes.
async function checkT7State(state,rom,which){
 const bytes=state instanceof Uint8Array?new Uint8Array(state):new Uint8Array(state.slice(0));
 const slice=36+4098, model=which==='tamago'?0:1;
 const hex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
 if(bytes.length!==6532||String.fromCharCode(...bytes.subarray(slice,slice+4))!=='T7L4'||
    bytes[slice+8]!==model||hex(bytes.subarray(slice+12,slice+44))!==rom.hash)
  throw Error('The native checkpoint does not match this selected T7 firmware.');
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.subarray(36)));
 if(hex(digest)!==hex(bytes.subarray(4,36)))throw Error('The checkpoint integrity check failed. Save again in the game.');
 return bytes.buffer;
}
// Color CCP1 is not identified by its four-byte magic. The exact selected
// model, original firmware digest (not normalized mirror), native bank size,
// envelope and entire native state must validate before handing off a backup.
// 98064 is sizeof(ClockState) in the bundled wasm32 Color source/build;
// the independent 4U+ archive also measures 98064, but uses its own model ID, selected digest and distinct shipped WASM.
// A fresh shipped native restore independently validates each format, CRC and invariants.
async function checkColorState(state,rom,which){
 const bytes=state instanceof Uint8Array?new Uint8Array(state):new Uint8Array(state.slice(0));
 const nativeSize=which==='pluscolor'?0x400000:0x800000;
 const invalid=()=>Error('The native checkpoint does not match this selected Color firmware.');
 if(bytes.length<60+98064+4||bytes.length>0x1000000||!(/^[a-f0-9]{64}$/.test(rom.hash)))throw invalid();
 const u=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=p=>u.getUint32(p,true);
 const hex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
 if(String.fromCharCode(...bytes.subarray(0,4))!=='CCP1'||w(4)!==1||w(8)!==COLOR_MODELS[which]||w(12)!==nativeSize||
    w(16)!==98064||w(20)>nativeSize/8192||w(24)>8||60+98064+(w(20)+w(24))*8196+4!==bytes.length||
    hex(bytes.subarray(28,60))!==rom.hash)throw invalid();
 if(!(rom.rom instanceof ArrayBuffer)&&!(rom.rom instanceof Uint8Array))throw invalid();
 const firmware=new Uint8Array(rom.rom);
 // Never restore into the running guest or write to normal save/RTC storage.
 let candidate;
 try{
  candidate=await createNormalColorCore(which,firmware);candidate.restore(bytes);
  if(candidate.restoredLegacy())throw Error('Legacy restore is not a full checkpoint.');
 }catch(error){throw Error('Native Color checkpoint validation failed. Use the regular export for recovery.',{cause:error});}
 finally{candidate?.free();}
 return bytes.buffer;
}
// Original 4U has a different native 4UQ1 container with nested 4UF4 flash
// section; never parse it as CCP1 or accept the 4U+ native core for it.
async function checkFouruState(state,rom){
 const bytes=state instanceof Uint8Array?new Uint8Array(state):new Uint8Array(state.slice(0));
 const invalid=()=>Error('The native checkpoint does not match this selected 4U firmware.');
 if(bytes.length<32+98032+84+4||bytes.length>0x1000000||!(/^[a-f0-9]{64}$/.test(rom.hash)))throw invalid();
 const u=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=p=>u.getUint32(p,true);
 const sig=(at,magic)=>String.fromCharCode(...bytes.subarray(at,at+4))===magic;
 const start=32+w(8),span=w(12);
 if(!sig(0,'4UQ1')||w(4)!==0x26093502||w(8)!==98032||w(16)!==3||w(20)||w(24)||w(28)||
    span<84||start+span+4!==bytes.length||!sig(start,'4UF4')||
    Array.from(bytes.subarray(start+16,start+48),b=>b.toString(16).padStart(2,'0')).join('')!==rom.hash)throw invalid();
 if(!(rom.rom instanceof ArrayBuffer)&&!(rom.rom instanceof Uint8Array))throw invalid();
 const firmware=new Uint8Array(rom.rom);
 let candidate;
 try{
  candidate=await createFouruClockCore(firmware);candidate.restore(bytes);
  if(!candidate.restoredFullClock())throw Error('Legacy 4U restore is not a full checkpoint.');
 }catch(error){throw Error('Native 4U checkpoint validation failed. Use the regular export for recovery.',{cause:error});}
 finally{candidate?.free();}
 return bytes.buffer;
}
export async function exportCompanionGameCheckpoint({rom,which,isCurrent,load,isFull,deliver}){
 const selected={id:rom?.id,model:rom?.model,hash:rom?.hash,name:rom?.name};
 const owns=()=>Boolean(selected.id&&selected.model===which&&supportsGameCheckpointExport(which)&&
  rom?.id===selected.id&&rom.model===selected.model&&rom.hash===selected.hash&&rom.name===selected.name&&isCurrent());
 if(!owns())throw Error('Select a supported game slot first.');
 // Only native Color/4U restore validation needs the firmware. Capture
 // its exact bounded bytes before the asynchronous slot lookup.
 if(which!=='tamago'&&which!=='friends'&&(rom.rom instanceof Uint8Array||rom.rom instanceof ArrayBuffer)){
  if(rom.rom.byteLength>0x800000)throw Error('Invalid local firmware length.');
  selected.rom=rom.rom instanceof Uint8Array?new Uint8Array(rom.rom):new Uint8Array(rom.rom.slice(0));
 }
 const row=await load(selected.id);
 if(!owns())throw Error('The game slot changed. No checkpoint was downloaded.');
 if(row?.id!==selected.id||row.model!==which||row.romHash!==selected.hash||!isFull(row.state))
  throw Error('No full checkpoint for this game slot. Save in the game first, or use the game’s regular export for an older save.');
 const state=which==='tamago'||which==='friends'?await checkT7State(row.state,selected,which):which==='fouru'?await checkFouruState(row.state,selected):await checkColorState(row.state,selected,which);
 if(!owns())throw Error('The game slot changed. No checkpoint was downloaded.');
 deliver(state,selected.name+'.ppsave');
}
