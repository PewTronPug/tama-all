/* Actual generated-only native paired restore probe. No stock firmware or
 * card inputs; C probe opens only its own generated bank. */
import {nativeByteLength} from './native-byte-length.mjs';
import {instantiateSmartCardLab} from './smart-card-browser-runtime.mjs?v=native-companion-owned-2';
const PIN='30cc7ffbbfeb9b60324cc888713c8a050eef6225b0e48f498426ebf07af27556';
const names=['memory','_initialize','sm_cycles','web_rtc_slot','web_stock_card_rtc_snapshot','web_stock_card_nor_snapshot','web_stock_card_discard','web_stock_card_restore_once','web_stock_restore_probe_prepare','web_stock_restore_probe_open','web_stock_restore_probe_mount_refused'].sort().join(',');
const size=16*1024*1024,hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const assert=(ok,m)=>{if(!ok)throw Error(m);};
const wipe=p=>{p?.rtc.fill(0);p?.nor.fill(0);};
function close(e){if(e){try{e.web_stock_card_discard();}finally{new Uint8Array(e.memory.buffer).fill(0);}}}
function raw(e){const n=e.web_stock_card_rtc_snapshot(),p=e.web_stock_card_nor_snapshot();assert(n>0&&n<=0x40000&&p>0&&p+size<=e.memory.buffer.byteLength,'Generated native detached snapshot refused.');return {rtc:new Uint8Array(e.memory.buffer,e.web_rtc_slot(),n).slice(),nor:new Uint8Array(e.memory.buffer,p,size).slice(),cycles:String(e.sm_cycles())};}
async function sums(p){return Object.freeze({rtcSha256:await hash(p.rtc),norSha256:await hash(p.nor),cycles:p.cycles,rtcBytes:p.rtc.length,norBytes:p.nor.length});}
export async function runGeneratedSmartDetachedRestore(binary){
 assert(nativeByteLength(binary)>0&&nativeByteLength(binary)<=2*1024*1024,'Bounded generated-only Smart WASM expected.');
 const bytes=new Uint8Array(binary);assert(await hash(bytes)===PIN,'Exact generated-only Smart restore pin required.');
 const mod=await WebAssembly.compile(bytes);assert(WebAssembly.Module.exports(mod).map(x=>x.name).sort().join(',')===names,'Generated-only ABI differs.');
 let baseline=null,after=null;
 async function prepare(stage){const {exports:e}=await instantiateSmartCardLab(mod);try{assert(e.web_stock_restore_probe_prepare(stage)===1,'Generated original Smart read path failed.');return raw(e);}finally{close(e);}}
 async function restore(saved,expected){const {exports:e}=await instantiateSmartCardLab(mod);let current;try{
  assert(e.web_stock_restore_probe_open()===1,'Fresh generated bank unavailable.');new Uint8Array(e.memory.buffer,e.web_rtc_slot(),saved.rtc.length).set(saved.rtc);
  assert(e.web_stock_card_restore_once(saved.rtc.length)===1,'Fresh generated RTC restore failed.');current=raw(e);const r=await sums(current);
  assert(r.rtcSha256===expected.rtcSha256&&r.norSha256===expected.norSha256&&r.cycles===expected.cycles,'Generated native paired restore differs.');
  assert(e.web_stock_restore_probe_mount_refused()===1&&e.web_stock_card_restore_once(saved.rtc.length)===0,'Restored generated slot remount/repeated restore refused incorrectly.');
  return Object.freeze({rtcExact:true,norExact:true,cyclesExact:true,cardRemountBlocked:true,repeatedRestoreBlocked:true});
 }finally{wipe(current);close(e);}}
 try{
  baseline=await prepare(0);after=await prepare(1);const b=await sums(baseline),a=await sums(after);
  assert(b.rtcSha256!==a.rtcSha256&&b.cycles!==a.cycles&&b.norSha256===a.norSha256,'Generated actual native card read/clock control not distinct or normal NOR changed.');
  const displacedFresh=await restore(after,a),rollback=await restore(baseline,b),recoverDisplaced=await restore(after,a);
  return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model:'smart',actualNativeCardRead:true,baseline:b,postRead:a,displacedFresh,rollback,recoverDisplaced,stockCardVerified:false,stockPersistenceVerified:false,guestVerified:false,unlocks:false});
 }finally{wipe(baseline);wipe(after);}
}
