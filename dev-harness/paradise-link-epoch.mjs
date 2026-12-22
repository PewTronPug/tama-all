// Generated-only source-pinned diagnostic; never accepts a ROM or live save.
import {nativeByteLength} from './native-byte-length.mjs';
export const LINK_ROOM_EPOCH_SHA256='e050ef926e3592d2f20fe251a8f96f19743be86c6984f7b727a4029ba8ede62f';
const models=Object.freeze({paradise:1,mylab:2});
const uint=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const states=['detached','armed','discard-required','closed'];
export async function openGeneratedLinkRoomEpoch(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||!Object.hasOwn(options,'binary'))
   throw Error('Only an exact generated UART model and software fixture may be selected');
 const {model,binary}=options;
 if(typeof model!=='string'||!Object.hasOwn(models,model)||!uint(nativeByteLength(binary),1,128*1024))
   throw Error('Select generated Paradise or My Lab UART, not a game image');
 const owned=new Uint8Array(binary);
 if(hex(new Uint8Array(await crypto.subtle.digest('SHA-256',owned)))!==LINK_ROOM_EPOCH_SHA256)
   throw Error('Unknown generated UART software fixture');
 const module=await WebAssembly.compile(owned);
 if(WebAssembly.Module.imports(module).length)throw Error('Unexpected UART fixture imports');
 const {exports:e}=await WebAssembly.instantiate(module);
 if(e.uart_fixture_open(models[model])!==1)throw Error('Generated UART model open refused');
 let closed=false;
 const active=()=>{if(closed)throw Error('Generated UART endpoint closed');};
 const checkByte=b=>{if(!uint(b,0,255))throw Error('Use one generated opaque byte');};
 return Object.freeze({model,stamp:'SYNTHETIC TEST ONLY',fixture:'GENERATED PATCHED LINK ROOM UART EPOCH ONLY',guestVerified:false,unlocks:false,
  connect(){active();return e.uart_fixture_connect()===1;},
  writeGuest(b){active();checkByte(b);return e.uart_fixture_write(b)===1;},
  offer(b){active();checkByte(b);return e.uart_fixture_offer(b)===1;},
  advance(cycles){active();if(!uint(cycles,0,50000))throw Error('Use bounded UART peripheral cycles');return e.uart_fixture_advance(cycles)===1;},
  take(){
   active();const result=[];
   for(let i=0;i<16;i++){const n=e.uart_fixture_take();if(n<0)break;result.push(n);}
   return result.length?Uint8Array.from(result):null;
  },
  readGuest(){active();const byte=e.uart_fixture_read();return byte<0?null:byte;},
  disconnect(){active();return ['unavailable','clean','discard-required'][e.uart_fixture_disconnect()];},
  cycles(){active();return e.uart_fixture_cycles();},
  stats(){active();const fields=["rxPending","txPending","guestConsumed","rxDropped","txLost","baud","rxDiscarded","txDiscarded"];const out=Object.fromEntries(fields.map((k,i)=>[k,e.uart_fixture_host_stat(i)>>>0]));return Object.freeze(out);},
  discardCase(which){active();if(!uint(which,1,4))throw Error("Unsupported generated reset case");return e.uart_fixture_discard_case(which)===1;},
  // Generated probe bridge for native observations only. Control registers
  // unused by the guard are not presented as sampled full-runtime values.
  wire_status(){active();return Uint32Array.of(e.uart_fixture_host_stat(5),0,0,0,e.uart_fixture_host_stat(2),e.uart_fixture_host_stat(3),e.uart_fixture_host_stat(4));},
  wire_pending(){active();return Uint32Array.from([8,9,10,11],i=>e.uart_fixture_host_stat(i));},
  wire_discard_status(){active();return BigUint64Array.of(e.uart_fixture_stat64(0),e.uart_fixture_stat64(1));},
  wire_session_epoch(){active();return BigUint64Array.of(1n,e.uart_fixture_stat64(2),e.uart_fixture_cycles());},
  irq(){active();return Boolean(e.uart_fixture_status()&(1<<16));},
  state(){active();return states[e.uart_fixture_state()];},
  free(){if(!closed){closed=true;e.uart_fixture_free();}}
 });
}
