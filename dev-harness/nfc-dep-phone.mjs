import {nativeByteLength} from './native-byte-length.mjs';
export const NFC_DEP_PHONE_PIN='78ef014ae8cf25260774c6aea52f1766b9ff2e4b893dc546e0d5a7cf58f3ca59';
const ids=Object.freeze({fouru:1,fouruplus:2}),integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const abi='_initialize,dep_phone_abort,dep_phone_advance,dep_phone_delivery,dep_phone_delivery_n,dep_phone_finish,dep_phone_input,dep_phone_open,dep_phone_pending_delay,dep_phone_phase,dep_phone_plan,dep_phone_plan_crc,dep_phone_request,memory';
export async function openGeneratedDepPhone(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||!Object.hasOwn(options,'binary'))throw Error('Select one exact generated phone fixture and model.');
 const {model,binary}=options;
 if(typeof model!=='string'||!Object.hasOwn(ids,model)||!integer(nativeByteLength(binary),1,128*1024))throw Error('Generated phone software fixture required.');
 const owned=new Uint8Array(binary),pin=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)),v=>v.toString(16).padStart(2,'0')).join('');
 if(pin!==NFC_DEP_PHONE_PIN)throw Error('Wrong exact NFC peer fixture pin.');
 const module=await WebAssembly.compile(owned),imports=WebAssembly.Module.imports(module);
 if(WebAssembly.Module.exports(module).map(x=>x.name).sort().join(',')!==abi||imports.some(i=>i.module!=='wasi_snapshot_preview1'||i.kind!=='function'||!['fd_close','fd_seek','fd_write'].includes(i.name)))throw Error('Unexpected NFC peer fixture ABI.');
 // Original upstream logging is disabled. No files, devices or network.
 const denied=()=>8;
 const {exports:e}=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:{fd_close:denied,fd_seek:denied,fd_write:denied}});
 e._initialize();if(e.dep_phone_open(ids[model])!==ids[model])throw Error('Wrong native NFC peer profile.');
 let closed=false;const owns=()=>{if(closed)throw Error('Generated NFC peer closed.');};
 const view=(p,n)=>{if(!integer(p,0,e.memory.buffer.byteLength)||!integer(n,0,e.memory.buffer.byteLength-p))throw Error('Unexpected native NFC peer buffer.');return new Uint8Array(e.memory.buffer,p,n);};
 return Object.freeze({model,stamp:'SYNTHETIC TEST ONLY',
  request(turn,bytes,cycle){
   owns();const n=nativeByteLength(bytes);
   if(!integer(turn,1,9)||!integer(n,1,64)||!integer(cycle,0,9990000)){e.dep_phone_abort();return null;}
   const out=view(e.dep_phone_input(),64);out.fill(0);out.set(bytes);
   try{
    const size=e.dep_phone_request(turn,n,cycle),crc=e.dep_phone_plan_crc(),delay=e.dep_phone_pending_delay();
    if(!size){return null;}
    if(!integer(size,1,272)||!integer(crc,0,1)||delay!==9000){e.dep_phone_abort();throw Error('Unexpected scheduled peer response.');}
    return Object.freeze({bytes:view(e.dep_phone_plan(),size).slice(),crc:crc===1,delay});
   }finally{out.fill(0);}
  },
  advance(cycle){
   owns();if(!integer(cycle,0,10000000)){e.dep_phone_abort();return 0;}
   return e.dep_phone_advance(cycle);
  },
  delivery(){owns();const n=e.dep_phone_delivery_n();return n?view(e.dep_phone_delivery(),n).slice():null;},
  phase(){owns();return ['idle','ready','pending','delivered','discard-required','done'][e.dep_phone_phase()];},
  finish(){owns();return e.dep_phone_finish()===ids[model];},
  free(){if(!closed){closed=true;e.dep_phone_abort();}}
 });
}
