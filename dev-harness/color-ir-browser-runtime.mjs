import {nativeByteLength} from './native-byte-length.mjs?v=native-companion-owned-2';
// Private disposable candidate, never imported by the retail app.
export const COLOR_IR_BROWSER_PIN='3d240933755c68c29f44aa15a18419f1dd95d78cd5a6258f363248f9b0073ea8';
const ABI='memory _initialize color_rom color_digest color_blob color_max color_open color_cycles color_pc color_tick color_keys color_frame color_clock color_ir_io color_ir_attach color_ir_offer color_ir_take color_ir_state color_ir_detach color_ir_quiet_save color_ir_quiet_restore'.split(' ');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const integer=(x,cap)=>Number.isSafeInteger(x)&&x>=0&&x<=cap;
const models=Object.freeze({ps:13,idl:12});
export async function openColorIrDisposable({binary,firmware,review,disposableConsent}={}){
 const r=review&&{...review};
 if(disposableConsent!==true||!r||!Object.hasOwn(models,r.model)||!hash(r.firmwareSha256)||
    nativeByteLength(firmware)!==0x800000||
    nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)
   throw Error('Select a measured P’s or iD L firmware and disposable isolated browser runtime.');
 const bytes=new Uint8Array(binary),rom=new Uint8Array(firmware);
 const [wasmHash,romHash]=await Promise.all([digest(bytes),digest(rom)]);
 if(hex(wasmHash)!==COLOR_IR_BROWSER_PIN||hex(romHash)!==r.firmwareSha256)
   throw Error('Isolated IR runtime or reviewed firmware identity mismatch.');
 const module=await WebAssembly.compile(bytes);
 const names=WebAssembly.Module.exports(module);
 if(WebAssembly.Module.imports(module).length||names.length!==ABI.length||
    names.some(({name,kind})=>!ABI.includes(name)||kind!==(name==='memory'?'memory':'function')))
   throw Error('Unexpected isolated Color IR ABI.');
 const {exports:e}=await WebAssembly.instantiate(module);
 e._initialize();
 const view=(pointer,size)=>new Uint8Array(e.memory.buffer,pointer,size);
 view(e.color_rom(),rom.length).set(rom);view(e.color_digest(),32).set(romHash);
 if(e.color_open(models[r.model],rom.length)!==1)throw Error('Native Color rejected the reviewed firmware layout.');
 let live=true,restoreUsed=false;
 const on=()=>{if(!live)throw Error('Isolated Color IR guest was discarded.');};
 return Object.freeze({model:r.model,firmwareSha256:r.firmwareSha256,guestVerified:false,unlocks:false,
   state(){on();return ['detached','not-armed','armed','discard-required'][e.color_ir_state()]||'discard-required';},
   attach({modeFlag=0,contextPointer=0}={}){
     on();
     if(!integer(modeFlag,0xffffffff)||!integer(contextPointer,0xffffffff))throw Error('Invalid reviewed native session reference.');
     // Resolve the physical model from the original native constructor,
     // not from anything supplied to attach. P’s and iD L share the base profile.
     return e.color_ir_attach(modeFlag,contextPointer)===1;
   },
   offer(bytes){
     on();const n=nativeByteLength(bytes);if(n<1||n>256)throw Error('Bound input to 1–256 opaque bytes.');
     try{view(e.color_ir_io(),256).set(bytes);return e.color_ir_offer(n)===1;}finally{view(e.color_ir_io(),256).fill(0);}
   },
   take(){on();const count=e.color_ir_take();if(count>256)throw Error('Invalid native TX buffer.');return view(e.color_ir_io(),count).slice();},
   detach(){on();return e.color_ir_detach()===1;},
   tick(us){on();if(!integer(us,8000)||!us||e.color_tick(us)!==1)throw Error('Isolated Color tick failed.');},
   input(mask){on();if(!integer(mask,7))throw Error('Use normal Color A/B/C input.');e.color_keys(mask);},
   frame(){on();return view(e.color_frame(),65536).slice();},
   cycles(){on();return e.color_cycles();},
   pc(){on();return e.color_pc();},
   capture(){on();const size=e.color_ir_quiet_save();if(!size)throw Error('No checkpoint while attached, faulted or not natively quiet.');
     return view(e.color_blob(),size).slice();},
   restore(bytes){
     on();const n=nativeByteLength(bytes);if(restoreUsed||e.color_ir_state()!==0||e.color_cycles()!==0n||n<1||n>e.color_max())throw Error('Restore requires a fresh detached isolated guest and exact native checkpoint.');
     restoreUsed=true;
     try {
       view(e.color_blob(),n).set(bytes);if(e.color_ir_quiet_restore(n)!==1)throw Error('Native isolated Color checkpoint rejected; discard guest.');
     } catch (error) {
       live=false;
       throw error;
     }
   },
   free(){if(live){e.color_ir_detach();live=false;}}
 });
}
