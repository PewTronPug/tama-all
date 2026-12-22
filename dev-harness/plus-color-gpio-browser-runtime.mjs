import {nativeByteLength} from './native-byte-length.mjs?v=native-companion-owned-2';
// Isolated native GPIO pulse input. No packet decoding, RF, or unlocks.
const PIN='9b111c7906119815374c07acfc703652ceb633bccf2f9c4315fdba3f6458a35f';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;

export async function openDisposablePlusGpio({binary,firmware,review,disposableConsent}={}){
 const r=review&&{...review};
 if(disposableConsent!==true||r?.model!=='pluscolor'||!hash(r.firmwareSha256)||!hash(r.traceSha256)||
    nativeByteLength(firmware)!==0x400000||nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)
   throw Error('Require exact 4 MiB raw Plus Color firmware and disposable GPIO capture scope.');
 const rom=new Uint8Array(firmware),owned=new Uint8Array(binary);
 const [native,actual]=await Promise.all([digest(owned),digest(rom)]);
 if(hex(native)!==PIN||hex(actual)!==r.firmwareSha256)throw Error('Wrong isolated Plus Color or firmware fingerprint.');
 const module=await WebAssembly.compile(owned);
 if(WebAssembly.Module.imports(module).length)throw Error('Unexpected Plus Color lab ABI imports.');
 const {exports:e}=await WebAssembly.instantiate(module);
 e._initialize();
 const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
 view(e.color_rom(),rom.length).set(rom);view(e.color_digest(),32).set(actual);
 if(e.plus_gpio_open()!==1)throw Error('Native Plus Color firmware geometry not accepted.');
 let active=true,restored=false;
 const owns=()=>{if(!active)throw Error('Disposable Plus Color guest discarded.');};
 return Object.freeze({model:'pluscolor',firmwareSha256:r.firmwareSha256,stockVerified:false,unlocks:false,
   state(){owns();return ['idle','pending','discard-required'][e.plus_gpio_state()];},
   observed(){owns();return e.plus_gpio_observed();},
   cycles(){owns();return e.color_cycles();},
   schedule(edges){
     owns();
     if(!Array.isArray(edges)||!edges.length||edges.length>32||edges.length%2)throw Error('Explicit even GPIO edge count up to 32 required.');
     const base=e.color_cycles(),copy=new BigUint64Array(edges.length);
     let prev=base;
     for(let i=0;i<edges.length;i++){
       const {at,high}=edges[i]??{};
       if(typeof at!=='bigint'||at<=prev||at-base>1000000n||high!==Boolean(i%2))return false;
       copy[i]=at;prev=at;
     }
     owns(); // Reading caller edge fields can synchronously close or advance the pane.
     if(e.color_cycles()!==base||e.plus_gpio_state()!==0)return false;
     new BigUint64Array(e.memory.buffer,e.plus_gpio_edge_input(),copy.length).set(copy);
     return e.plus_gpio_schedule(copy.length)===1;
   },
   tick(us){owns();if(!integer(us,1,8000)||e.color_tick(us)!==1)throw Error('Native Plus Color tick stopped.');},
   input(mask){owns();if(!integer(mask,0,7))throw Error('Use native Plus Color buttons.');e.color_keys(mask);},
   frame(){owns();return view(e.color_frame(),65536).slice();},
   abort(){owns();return e.plus_gpio_abort()===1;},
   capture(){owns();const n=e.plus_gpio_save();if(!n)throw Error('No native checkpoint during scheduled, failed or otherwise unquiet GPIO use.');
     return view(e.color_blob(),n).slice();},
   restore(checkpoint){
     owns();
     const n=nativeByteLength(checkpoint);
     const wrong=()=>Error('Fresh idle Plus Color CCP1 checkpoint required.');
     if(restored||e.plus_gpio_state()!==0||e.color_cycles()!==0n||n<4||n>e.color_max())throw wrong();
     const owned=new Uint8Array(checkpoint);
     if(String.fromCharCode(...owned.subarray(0,4))!=='CCP1')throw wrong();
     restored=true;view(e.color_blob(),n).set(owned);
     try{
       if(e.plus_gpio_restore(n)!==1)throw Error('Native Plus Color checkpoint rejected; guest discarded.');
     }catch(error){active=false;throw error;}
   },
   free(){if(active){e.plus_gpio_abort();active=false;}}
 });
}
