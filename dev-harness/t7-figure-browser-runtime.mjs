import {nativeByteLength} from './native-byte-length.mjs?v=native-companion-owned-2';
// Opt-in isolated original Tama-Go figure runtime, not shipped to the Player.
const PIN='be3e56a6d62e9ef2ce11825091b41b03e2c476822684e761c831079bfd158d2e';
const TAG=Uint8Array.of(84,55,80,49),HEAD=36,BATTERY=4098,LIVE=2398;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const integer=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
export async function openDisposableTamaGoFigure({binary,firmware,review,disposableConsent}={}){
 const f=review&&{...review};
 if(disposableConsent!==true||f?.model!=='tamago'||!hash(f.firmwareSha256)||!hash(f.figureSha256)||
    !hash(f.captureSha256)||!integer(f.figureType,1,3)||nativeByteLength(firmware)!==655360||
    nativeByteLength(binary)<1||nativeByteLength(binary)>1024*1024)
   throw Error('Require exact reviewed Tama-Go/figure/capture and a disposable local guest.');
 const wasm=new Uint8Array(binary),rom=new Uint8Array(firmware);
 const [w,d]=await Promise.all([digest(wasm),digest(rom)]);
 if(hex(w)!==PIN||hex(d)!==f.firmwareSha256)throw Error('Exact isolated Tama-Go runtime or firmware identity mismatch.');
 const module=await WebAssembly.compile(wasm);
 if(WebAssembly.Module.imports(module).length)throw Error('Unexpected native figure module import.');
 const {exports:e}=await WebAssembly.instantiate(module);
 e._initialize();
 const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
 view(e.t7_rom_buffer(),rom.length).set(rom);view(e.t7_identity_buffer(),32).set(d);
 if(e.t7_open_local(0,rom.length)!==1)throw Error('Native Tama-Go boot rejected; Friends is not admitted.');
 let open=true,restored=false,attached=false,pending=null;
 const owns=()=>{if(!open)throw Error('Disposable Tama-Go guest discarded.');
   if(pending)throw Error('Finish the current native Tama-Go operation first.');};
 const begin=()=>{owns();const token={};pending=token;return token;};
 const current=token=>{if(!open||pending!==token)throw Error('Disposable Tama-Go operation canceled.');};
 const finish=token=>{if(pending===token)pending=null;};
 return Object.freeze({model:'tamago',firmwareSha256:f.firmwareSha256,guestVerified:false,unlocks:false,
   revision(){owns();return e.t7_figure_revision();},
   async insert(media,expected){
     owns();
     if(!integer(expected,1,0xffffffff)||nativeByteLength(media)<1||nativeByteLength(media)>0x100000)
       throw Error('Invalid exact figure bytes or native revision.');
     if(attached||e.t7_figure_revision()!==expected)return false;
     const own=new Uint8Array(media),token=begin();
     try{
       if(hex(await digest(own))!==f.figureSha256)throw Error('Wrong reviewed figure media.');
       current(token);
       if(attached||e.t7_figure_revision()!==expected)return false;
       view(e.t7_figure_input(),own.length).set(own);
       const accepted=e.t7_figure_insert(expected,f.figureType,own.length)===1;
       if(accepted)attached=true;
       return accepted;
     }finally{finish(token);}
   },
   eject(expected){owns();if(!integer(expected,1,0xffffffff))throw Error('Require reviewed figure revision.');
     const accepted=e.t7_figure_eject(expected)===1;if(accepted)attached=false;return accepted;},
   tick(us){owns();if(!integer(us,1,50000)||e.t7_tick_microseconds(us)!==1)throw Error('Invalid native T7 time slice.');},
   input(mask){owns();if(!integer(mask,0,7))throw Error('Expected Tama-Go A/B/C input.');e.t7_buttons(mask);},
   frame(){owns();return view(e.t7_lcd_rgba(),48*31*4).slice();},
   async capture(){
     owns();
     if(attached||e.t7_capture_pair()!==1)throw Error('Native T7 snapshot requires ejected figure and quiet hardware.');
     const token=begin();
     try{
       const data=new Uint8Array(HEAD+BATTERY+LIVE);
       data.set(TAG);data.set(view(e.t7_checkpoint_eeprom_buffer(),BATTERY),HEAD);data.set(view(e.t7_checkpoint_buffer(),LIVE),HEAD+BATTERY);
       data.set(await digest(data.subarray(HEAD)),4);current(token);return data;
     }finally{finish(token);}
   },
   async restore(checkpoint){
     owns();
     if(attached||restored||nativeByteLength(checkpoint)!==HEAD+BATTERY+LIVE||!TAG.every((b,i)=>checkpoint[i]===b))
       throw Error('Require a fresh ejected isolated guest and exact native T7P1 pair.');
     const pair=new Uint8Array(checkpoint),token=begin();
     restored=true;
     try{
       if(hex(await digest(pair.subarray(HEAD)))!==hex(pair.subarray(4,HEAD)))throw Error('Invalid native T7P1 binding; discard guest.');
       current(token);
       view(e.t7_checkpoint_eeprom_buffer(),BATTERY).set(pair.subarray(HEAD,HEAD+BATTERY));
       view(e.t7_checkpoint_buffer(),LIVE).set(pair.subarray(HEAD+BATTERY));
       if(e.t7_restore_pair_once()!==1)throw Error('Native exact T7P1 restore rejected; discard guest.');
     }catch(error){
       // Native rejection may occur after its battery copy. Fail closed.
       open=false;
       throw error;
     }finally{finish(token);}
   },
   free(){if(open){if(attached)e.t7_figure_eject(e.t7_figure_revision());open=false;}}
 });
}
