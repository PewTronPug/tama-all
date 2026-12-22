import {nativeByteLength} from './native-byte-length.mjs';
const pins=Object.freeze({fouru:'eae4789bb177cc9f6bd762b9b9cf7a15de0ffcbf8e3a80d5c8957593e6dcb50c',fouruplus:'11f5d99a9ca40b2edc4fd34f7ba25c667a70274797ac966e7b8674c74103fee5'});
const hash=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b)),hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
const assert=(t,label)=>{if(!t)throw Error('Generated paced capture native boundary: '+label);};
async function open(model,binary,attach=true){
 const module=await WebAssembly.compile(binary);
 assert(!WebAssembly.Module.imports(module).length,'isolated artifact ABI');
 const {exports:e}=await WebAssembly.instantiate(module);e._initialize();
 const plus=model==='fouruplus',firmware=new Uint8Array(0x800000);new DataView(firmware.buffer).setUint32(0x400000,0x02000200,true);
 const digest=await hash(firmware);assert(e.nfc_ix_model()===(plus?5:4),'native model');
 const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
 view((plus?e.color_rom:e.fouru_rom_input)(),firmware.length).set(firmware);view((plus?e.color_digest:e.fouru_sha_input)(),32).set(digest);
 assert(e.nfc_pane_open()===1,'isolated generated native pane');if(attach)assert(e.nfc_ix_connect()===1,'attach');
 return {e,view};
}
function advance(e,n){while(n){let step=Math.min(n,4096);assert(e.nfc_ix_advance(step)===1,'advance');n-=step;}}
function start(e){assert(e.nfc_ix_write(0x26)===1&&e.nfc_ix_start()===1&&e.nfc_ix_advance(1)===1&&e.nfc_pane_take()===1,'captured actual UART TX');return e.nfc_pane_turn();}
function offer(e,view,turn,bytes,crc,delay){const io=view(e.nfc_pane_io(),272);io.set(bytes);try{return e.nfc_pane_offer_paced(turn,bytes.length,crc?1:0,delay)===1;}finally{io.fill(0);}}
function crc(data){let c=0;for(const x of data){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0x8408:0);}return [c&255,c>>>8];}
export async function runPacedConsumptionProbe(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||!Object.hasOwn(options,'binary'))throw Error('Select exact generated model and consumption probe.');
 const {model,binary}=options;assert(typeof model==='string'&&Object.hasOwn(pins,model)&&nativeByteLength(binary)>0&&nativeByteLength(binary)<=128*1024,'bounded exact model probe');
 const owned=new Uint8Array(binary);assert(hex(await hash(owned))===pins[model],'exact binary pin');
 const first=await open(model,owned),{e,view}=first;
 const raw=Uint8Array.from({length:132},(_,i)=>i^0x33),expected=Uint8Array.of(...raw,...crc(raw));
 assert(offer(e,view,start(e),raw,true,9000),'paced offer accepted');
 advance(e,8999);assert(e.nfc_ix_read()===-1&&e.nfc_pane_paced_consumed()===0,'not before deadline');
 advance(e,1);assert(e.nfc_ix_read()===expected[0]&&e.nfc_pane_paced_completed()===0,'first native byte');
 for(let i=1;i<expected.length;i++){advance(e,1132);assert(e.nfc_ix_rf_irq()=== (i===expected.length-1?0x20:0),'final IRQ');assert(e.nfc_pane_paced_completed()===0,'completion waits for final drain');assert(e.nfc_ix_read()===expected[i],'exact byte');}
 assert(e.nfc_pane_paced_completed()===1&&e.nfc_pane_paced_consumed()===134&&e.nfc_ix_next_turn()===1,'first fully consumed');
 assert(offer(e,view,start(e),Uint8Array.of(0x11,0x22),false,9000),'second bare response');
 advance(e,9000);assert(e.nfc_ix_read()===0x11,'second first');advance(e,1132);assert(e.nfc_ix_read()===0x22,'second last');
 assert(e.nfc_pane_paced_completed()===2&&e.nfc_pane_paced_consumed()===136&&e.nfc_ix_finish()===1,'both consumed and detached');
 // Native guest register cancellation must be quarantined, not count as drain.
 for(let which=0;which<3;which++){
  const lane=await open(model,owned),g=lane.e,t=start(g);assert(offer(g,lane.view,t,raw,true,9000),'abort lane offer');
  advance(g,9000);assert(g.nfc_ix_read()===expected[0],'one read before cancellation');
  g.nfc_ix_discard_via_register(which);
  assert(g.nfc_pane_state()===2&&g.nfc_pane_paced_completed()===0&&g.nfc_pane_paced_consumed()===1&&g.nfc_ix_finish()===0&&g.nfc_pane_save()===0&&g.nfc_ix_connect()===0,'flush, Idle, reset quarantine without completion '+which);
  g.nfc_ix_abort();
 }
 // Actual host TX FIFO and host UART return-queue overflow must not
 // silently truncate a trace. Test both guest register paths.
 for(let which=0;which<2;which++){
  const overflow=await open(model,owned),g=overflow.e;
  assert(g.nfc_ix_overflow_via_register(which)===1&&g.nfc_pane_state()===2&&g.nfc_pane_take()===0&&g.nfc_ix_finish()===0&&g.nfc_pane_save()===0,'host TX/reply overflow quarantine '+which);
  g.nfc_ix_abort();
 }
 // Captured TX without a response must not finish.
 const pending=await open(model,owned),g=pending.e;start(g);assert(g.nfc_ix_finish()===0&&g.nfc_pane_paced_completed()===0,'outstanding request cannot finish');g.nfc_ix_abort();
 return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,format:model==='fouru'?'4UQ1':'CCP1',completedTurns:2,receiveBytes:136,full134ByteFrames:1,guestRegisterDiscardQuarantined:3,hostOverflowQuarantined:2,actualHostUart:true,guestCpuExecuted:false,guestVerified:false,unlocks:false});
}

// Generated firmware only. Create a valid native checkpoint without executing
// guest instructions; this is a test of the old/new checkpoint ABI, not stock.
export async function generatedPacedBaseline(options){
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||!Object.hasOwn(options,'binary'))throw Error('Exact generated fixture required.');
 const {model,binary}=options;assert(typeof model==='string'&&Object.hasOwn(pins,model)&&nativeByteLength(binary)>0&&nativeByteLength(binary)<=128*1024,'bounded model probe');
 const owned=new Uint8Array(binary);assert(hex(await hash(owned))===pins[model],'exact binary pin');
 const {e,view}=await open(model,owned,false);assert(e.nfc_ix_prepare_checkpoint()===1,'zero-instruction checkpoint setup');
 const size=e.nfc_pane_save(),plus=model==='fouruplus';assert(size===(plus?98128:98152),'exact native checkpoint size');
 return view((plus?e.color_blob:e.fouru_snap_io)(),size).slice();
}
