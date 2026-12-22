import {nativeByteLength} from './native-byte-length.mjs?v=native-companion-owned-2';
// Isolated host FIFO endpoint, not an RF protocol or in-game DLC path.
const PROFILES=Object.freeze({
 fouru:Object.freeze({format:'4UQ1',sha256:'49c09d623d5c3499a28e4f96caef838a0eaefe717a1c452e7ae561837ececb90',
   rom:'fouru_rom_input',digest:'fouru_sha_input',blob:'fouru_snap_io',max:'fouru_max_snap',
   tick:'fouru_tick',keys:'fouru_keys',frame:'fouru_frame',cycles:'fouru_cycles'}),
 fouruplus:Object.freeze({format:'CCP1',sha256:'33f7e29c2fac4f7a681bc6ee314098b4e690c0e86002a59deb9214e3c0b6de69',
   rom:'color_rom',digest:'color_digest',blob:'color_blob',max:'color_max',
   tick:'color_tick',keys:'color_keys',frame:'color_frame',cycles:'color_cycles'})
});
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const uint=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;


export async function openDisposableNfcPane({binary,firmware,review,disposableConsent}={}){
 const r=review&&{...review},p=r&&Object.hasOwn(PROFILES,r.model)?PROFILES[r.model]:null;
 if(disposableConsent!==true||!p||p.format!==r.format||!hash(r.firmwareSha256)||!hash(r.traceSha256)||
    nativeByteLength(firmware)!==0x800000||
    nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)
    throw Error('Use a disposable exact original 4U/4U+ firmware, its own checkpoint family and pinned pane.');
 const wasm=new Uint8Array(binary),rom=new Uint8Array(firmware);
 const [image,native]=await Promise.all([digest(rom),digest(wasm)]);
 if(hex(native)!==p.sha256||hex(image)!==r.firmwareSha256)throw Error('Wrong measured model or NFC pane identity.');
 const module=await WebAssembly.compile(wasm);
 if(WebAssembly.Module.imports(module).length)throw Error('Unexpected isolated NFC pane ABI.');
 const {exports:e}=await WebAssembly.instantiate(module);
 e._initialize();
 const view=(ptr,n)=>new Uint8Array(e.memory.buffer,ptr,n);
 view(e[p.rom](),rom.length).set(rom);view(e[p.digest](),32).set(image);
 if(e.nfc_pane_open()!==1)throw Error('The native model failed to open that exact firmware geometry.');
 let alive=true,restored=false;
 const owns=()=>{if(!alive)throw Error('Disposable native pane was discarded.');};
 return Object.freeze({model:r.model,format:p.format,firmwareSha256:r.firmwareSha256,rfVerified:false,guestVerified:false,unlocks:false,
   state(){owns();return ['detached','modeled-host-uart','discard-required'][e.nfc_pane_state()]||'discard-required';},
   begin(){owns();return e.nfc_pane_begin()===1;},
   take(){
     owns();const size=e.nfc_pane_take();if(size>64)throw Error('Unexpected PN512 FIFO length.');
     return size?{turn:e.nfc_pane_turn(),bytes:view(e.nfc_pane_io(),size).slice()}:null;
   },
   offer(turn,measuredBytes){
     owns();
     const n=nativeByteLength(measuredBytes);
     if(!uint(turn,1,0xffffffff)||!uint(n,1,64))
       throw Error('Expected one bounded opaque receive FIFO stream with the exact measured turn.');
     try{view(e.nfc_pane_io(),n).set(measuredBytes);
         return e.nfc_pane_offer(turn,n)===1;
     }finally{view(e.nfc_pane_io(),64).fill(0);}
   },
   finish(){owns();return e.nfc_pane_finish()===1;},
   abort(){owns();return e.nfc_pane_abort()===1;},
   tick(us){owns();if(!uint(us,1,8000)||e[p.tick](us)===0)throw Error('Native NFC pane tick failed.');},
   input(mask){owns();if(!uint(mask,0,7))throw Error('Use native A/B/C input.');e[p.keys](mask);},
   frame(){owns();return view(e[p.frame](),65536).slice();},
   cycles(){owns();return e[p.cycles]();},
   capture(){
     owns();const n=e.nfc_pane_save();
     if(!n)throw Error('No native checkpoint while pane is attached, discarded or otherwise not quiet.');
     return view(e[p.blob](),n).slice();
   },
   restore(checkpoint){
     owns();
     const n=nativeByteLength(checkpoint);
     const wrong=()=>Error('Fresh native same-format checkpoint required.');
     if(restored||e[p.cycles]()!==0n||e.nfc_pane_state()!==0||n<4||n>e[p.max]())throw wrong();
     const owned=new Uint8Array(checkpoint);
     if(String.fromCharCode(...owned.subarray(0,4))!==p.format)throw wrong();
     restored=true;view(e[p.blob](),n).set(owned);
     try{
       if(e.nfc_pane_restore(n)!==1)throw Error('Native pane rejected exact checkpoint; guest discarded.');
     }catch(error){alive=false;throw error;}
   },
   free(){if(alive){e.nfc_pane_abort();alive=false;}}
 });
}
