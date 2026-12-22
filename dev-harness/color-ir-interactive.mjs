import {nativeByteLength} from './native-byte-length.mjs';
export const COLOR_IR_INTERACTIVE_SHA256='7faee0b46b37a70e15346a262fd2e9e89ffc9045220b93d1308d8d206104143c';
const models=Object.freeze({ps:13,idl:12});
const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const uint=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const bool=n=>n===1;
export async function openGeneratedColorIrEndpoint(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||!Object.hasOwn(options,'binary'))
   throw Error('Only an exact software fixture and generated model may be selected');
 const {model,binary}=options;
 if(typeof model!=='string'||!Object.hasOwn(models,model)||!uint(nativeByteLength(binary),1,128*1024))
   throw Error('Only the generated P’s or iD L IR fixture is available');
 const bytes=new Uint8Array(binary);
 if(hex(await digest(bytes))!==COLOR_IR_INTERACTIVE_SHA256)throw Error('Unknown interactive IR software fixture');
 const module=await WebAssembly.compile(bytes);
 if(WebAssembly.Module.imports(module).length)throw Error('Unexpected interactive IR WASM imports');
 const {exports:e}=await WebAssembly.instantiate(module);
 e._initialize();
 const firmware=new Uint8Array(0x800000);
 new DataView(firmware.buffer).setUint32(0x400000,0x02000400,true);
 const romHash=await digest(firmware);
 const view=(ptr,n)=>new Uint8Array(e.memory.buffer,ptr,n);
 view(e.color_rom(),firmware.length).set(firmware);
 view(e.color_digest(),32).set(romHash);
 if(!bool(e.color_open(models[model],firmware.length)))throw Error('Generated native model open refused');
 let closed=false;
 const open=()=>{if(closed)throw Error('Generated IR endpoint closed');};
 const value=n=>{if(!uint(n,0,255))throw Error('Use one generated opaque byte');};
 return Object.freeze({
  model,stamp:'GENERATED NATIVE PERIPHERAL ONLY',guestVerified:false,unlocks:false,
  connect(){open();return bool(e.color_ir_fixture_connect());},
  writeGuest(byte){open();value(byte);return bool(e.color_ir_fixture_guest_write(byte));},
  advance(cycles){open();if(!uint(cycles,1,4096))throw Error('Use bounded positive peripheral cycles');return bool(e.color_ir_fixture_advance(cycles));},
  take(){open();const n=e.color_ir_take();return n?view(e.color_ir_io(),n).slice():null;},
  offer(byte){
   open();value(byte);
   if(e.color_ir_state()!==2)return false;
   const slot=view(e.color_ir_io(),1);
   slot[0]=byte;
   try{return bool(e.color_ir_offer(1));}finally{slot[0]=0;}
  },
  readGuest(){open();const v=e.color_ir_fixture_guest_read();return v<0?null:v;},
  disconnect(){open();return ['unavailable','clean','discard-required'][e.color_ir_fixture_disconnect()];},
  cycles(){open();return e.color_cycles();},
  state(){open();return ['detached','not-armed','armed','discard-required'][e.color_ir_state()];},
  free(){if(!closed){closed=true;e.color_ir_fixture_disconnect();}}
 });
}
