import {nativeByteLength} from './native-byte-length.mjs';
export const PLUS_IR_INTERACTIVE_SHA256='82c2493cecfdbf6cdd9a4152a701a9847713b2c622975539787bdf8974ca542e';
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
const inert=['fd_close','fd_prestat_get','fd_prestat_dir_name','fd_seek','fd_write','proc_exit'];
export async function openGeneratedPlusIrEndpoint(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||!Object.hasOwn(options,'binary'))
   throw Error('Only exact generated standard Plus Color IR software may be selected');
 const {model,binary}=options;
 if(model!=='pluscolor'||!integer(nativeByteLength(binary),1,256*1024))throw Error('Generated standard Plus Color GPIO IR only');
 const owned=new Uint8Array(binary);
 if(hex(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)))!==PLUS_IR_INTERACTIVE_SHA256)
   throw Error('Unknown exact standard Plus Color GPIO IR software');
 const module=await WebAssembly.compile(owned);
 if(WebAssembly.Module.imports(module).some(i=>i.module!=='wasi_snapshot_preview1'||i.kind!=='function'||!inert.includes(i.name)))
   throw Error('Unexpected standard Plus Color IR software imports');
 const disabled=Object.fromEntries(inert.map(name=>[name,()=>8]));
 disabled.proc_exit=()=>{throw Error('Generated Plus Color probe exited');};
 const {exports:e}=await WebAssembly.instantiate(module,{wasi_snapshot_preview1:disabled});
 e._initialize();
 if(e.plus_ix_open()!==1)throw Error('Generated standard Plus Color profile rejected');
 let closed=false;
 const owns=()=>{if(closed)throw Error('Generated GPIO IR endpoint closed');};
 return Object.freeze({model,profile:'upstream-standard-plus-color',stamp:'GENERATED NATIVE GPIO IR ONLY',guestVerified:false,unlocks:false,
  connect(){owns();return e.plus_ix_connect()===1;},
  writeGuest(high){owns();if(typeof high!=='boolean')throw Error('Use a generated TX carrier transition');return e.plus_ix_write(high?1:0)===1;},
  offer(bytes){
   owns();if(nativeByteLength(bytes)!==4)throw Error('Require one original four-byte gap/mark frame');
   const frame=new Uint8Array(bytes),word=new DataView(frame.buffer).getUint32(0,true);
   return e.plus_ix_offer(word)===1;
  },
  advance(cycles){owns();if(!integer(cycles,1,4096))throw Error('Use 1–4096 generated peripheral cycles');return e.plus_ix_advance(cycles)===1;},
  take(){owns();const n=e.plus_ix_take();if(n<0n)return null;const frame=new Uint8Array(4);new DataView(frame.buffer).setUint32(0,Number(n),true);return frame;},
  readGuest(){owns();const n=e.plus_ix_read();return n<0?null:n;},
  disconnect(){owns();return ['unavailable','clean','discard-required'][e.plus_ix_disconnect()];},
  cycles(){owns();return e.plus_ix_cycles();},
  state(){owns();return ['detached','armed','discard-required','closed'][e.plus_ix_state()];},
  free(){if(!closed){closed=true;e.plus_ix_free();}}
 });
}
