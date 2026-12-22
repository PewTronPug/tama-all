// Actual original Friends scheduler MMIO capture-discovery only.
// No radio implementation, register values, guessed Bump semantics or writes.
import {nativeByteLength} from './native-byte-length.mjs';
const PIN='0aece30708e7a861305d46ccede8744db7b452b46cce6776803976b6628b93aa',HEAD=36,BATTERY=4098,LIVE=2398,TAG=[84,55,80,49];
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b,hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b)),hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
export async function openFriendsBrowserTrace({binary,firmware,review,authorized,checkpoint,checkpointSha256,fixtureMode='authorized-stock-diagnostic'}={}){
 const r=review&&{...review};
 if(authorized!==true||!['synthetic','authorized-stock-diagnostic'].includes(fixtureMode)||r?.model!=='friends'||typeof r.revision!=='string'||!r.revision.trim()||r.revision.length>120||!hash(r.firmwareSha256)||nativeByteLength(firmware)!==786432||!int(nativeByteLength(binary),1,1024*1024)||checkpoint&&nativeByteLength(checkpoint)!==HEAD+BATTERY+LIVE||!checkpoint&&checkpointSha256!==undefined)throw Error('Exact reviewed original Friends disposable firmware required.');
 const rom=new Uint8Array(firmware),wasm=new Uint8Array(binary),cp=checkpoint&&new Uint8Array(checkpoint);
 let e;try{
  const [w,f]=await Promise.all([digest(wasm),digest(rom)]);if(hex(w)!==PIN||hex(f)!==r.firmwareSha256)throw Error('Exact isolated original Friends software/firmware mismatch.');
  if(cp&&(!hash(checkpointSha256)||hex(await digest(cp))!==checkpointSha256||!TAG.every((v,i)=>cp[i]===v)||hex(await digest(cp.subarray(HEAD)))!==hex(cp.subarray(4,HEAD))))throw Error('Invalid reviewed Friends T7P1 checkpoint.');
  const mod=await WebAssembly.compile(wasm);if(WebAssembly.Module.imports(mod).length)throw Error('Unexpected Friends observer imports.');
  ({exports:e}=await WebAssembly.instantiate(mod));e._initialize();const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n),rp=e.t7_rom_buffer(),ip=e.t7_identity_buffer();
  view(rp,rom.length).set(rom);view(ip,32).set(f);if(e.friends_trace_open(rom.length)!==1)throw Error('Original Friends profile refused. No Tama-Go.');
  if(cp){
   view(e.t7_checkpoint_eeprom_buffer(),BATTERY).set(cp.subarray(HEAD,HEAD+BATTERY));view(e.t7_checkpoint_buffer(),LIVE).set(cp.subarray(HEAD+BATTERY));if(e.friends_trace_restore()!==1)throw Error('Native Friends checkpoint restore refused.');
  }
  let alive=true,busy=false,tracking=false,captureId=null;
  const owns=()=>{if(!alive||busy)throw Error('Friends isolated guest closed or capture pending.');};
  return Object.freeze({model:'friends',guestVerified:false,unlocks:false,
   input(mask){owns();if(!int(mask,0,7))throw Error('Use native Friends buttons.');e.t7_buttons(mask);},
   tick(us){owns();if(!int(us,1,50000)||e.friends_trace_tick(us)!==1)throw Error('Native Friends scheduler refused tick.');},
   frame(){owns();return view(e.t7_lcd_rgba(),48*31*4).slice();},
   start(cap=4096){owns();if(tracking||!int(cap,1,4096)||e.friends_trace_start(cap)!==1)return false;captureId=crypto.randomUUID();tracking=true;return true;},
   cancelTrace(){owns();e.friends_trace_clear();tracking=false;captureId=null;},
   finish(){owns();if(!tracking)throw Error('Start one isolated Friends trace first.');const n=e.friends_trace_count();if(!int(n,0,4096))throw Error('Native trace finish refused.');
    const cycles=e.friends_trace_cycles(),dropped=e.friends_trace_drops(),ptr=e.friends_trace_events(),raw=new Uint32Array(e.memory.buffer,ptr,n*3).slice(),records=[];let prev=0;
    for(let i=0;i<n;i++){const cycle=raw[3*i],address=raw[3*i+1],direction=raw[3*i+2],reg=address&255;if(cycle<prev||BigInt(cycle)>cycles||(address>>12)!==3||!((reg>=0x11&&reg<=0x16)||(reg>=0x70&&reg<=0x7f))||direction>1)throw Error('Native observer returned invalid metadata.');
     records.push(Object.freeze({instructionCycle:cycle,address:'0x'+address.toString(16),direction:direction?'write':'read'}));prev=cycle;}
    const id=captureId;tracking=false;captureId=null;e.friends_trace_clear();
    return Object.freeze({format:'friends-cap-address-v2',captureId:id,stamp:fixtureMode==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'friends',revision:r.revision,firmwareSha256:r.firmwareSha256,cycles:String(cycles),dropped,count:n,truncated:dropped>0||cycles>120000000n,records:Object.freeze(records),actualScheduler:true,radioFrames:false,nativeMenuObserved:false,guestVerified:false,unlocks:false});
   },
   async capture(){owns();if(tracking||e.friends_trace_checkpoint()!==1)throw Error('Stop Friends observer before private native checkpoint.');busy=true;const bytes=new Uint8Array(HEAD+BATTERY+LIVE);
    bytes.set(TAG);bytes.set(view(e.t7_checkpoint_eeprom_buffer(),BATTERY),HEAD);bytes.set(view(e.t7_checkpoint_buffer(),LIVE),HEAD+BATTERY);
    try{bytes.set(await digest(bytes.subarray(HEAD)),4);if(!alive){bytes.fill(0);throw Error('Friends capture canceled.');}return bytes;}finally{busy=false;}
   },
   free(){if(alive){alive=false;e.friends_trace_clear();new Uint8Array(e.memory.buffer).fill(0);}}
  });
 }catch(error){if(e)new Uint8Array(e.memory.buffer).fill(0);throw error;}finally{rom.fill(0);cp?.fill(0);}
}
