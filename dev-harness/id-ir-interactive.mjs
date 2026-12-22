import {nativeByteLength} from './native-byte-length.mjs';
export const ID_IR_INTERACTIVE_SHA256='5f489b6a4b718bbe1a66b21b77b535fb44464da5115eedce654b87e1cd16f65f';
const uint=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
export async function openGeneratedIdIrEndpoint(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||!Object.hasOwn(options,'binary')||options.model!=='id'||!uint(nativeByteLength(options.binary),1,256*1024))throw Error('Only the upstream standard iD generated software fixture is available');
 const bytes=new Uint8Array(options.binary),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(sha!==ID_IR_INTERACTIVE_SHA256)throw Error('Unknown interactive standard iD software fixture');
 const mod=await WebAssembly.compile(bytes),allowed=new Set(['fd_close','fd_prestat_get','fd_prestat_dir_name','fd_seek','fd_write','proc_exit']),wasi={};
 for(const i of WebAssembly.Module.imports(mod)){if(i.module!=='wasi_snapshot_preview1'||i.kind!=='function'||!allowed.has(i.name))throw Error('Unexpected standard iD fixture imports');wasi[i.name]=i.name==='proc_exit'?()=>{throw Error('Generated iD exited');}:()=>8;}
 const {exports:e}=await WebAssembly.instantiate(mod,{wasi_snapshot_preview1:wasi});e._initialize();if(e.id_ix_open()!==1)throw Error('Generated standard iD native open refused');
 let closed=false;const owns=()=>{if(closed)throw Error('Generated standard iD endpoint closed');};
 const v=b=>{if(!uint(b,0,255))throw Error('Use one generated opaque byte');};
 return Object.freeze({model:'id',profile:'upstream-4MiB-standard-id',stamp:'GENERATED NATIVE IR ONLY',guestVerified:false,unlocks:false,
 connect(){owns();return e.id_ix_connect()===1;},writeGuest(b){owns();v(b);return e.id_ix_send(b)===1;},offer(b){owns();v(b);return e.id_ix_offer(b)===1;},advance(c){owns();if(!uint(c,1,4096))throw Error('Use bounded positive native cycles');return e.id_ix_advance(c)===1;},
 take(){owns();const out=[];for(let n=0;n<32;n++){const b=e.id_ix_take();if(b<0)break;out.push(b);}return out.length?Uint8Array.from(out):null;},
 readGuest(){owns();const b=e.id_ix_read();return b<0?null:b;},disconnect(){owns();return ['unavailable','clean','discard-required'][e.id_ix_disconnect()];},
 cycles(){owns();return e.id_ix_cycles();},state(){owns();return ['detached','armed','discard-required','closed'][e.id_ix_state()];},free(){if(!closed){closed=true;e.id_ix_free();}}
 });
}
