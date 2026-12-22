const PROFILES=Object.freeze({tamago:Object.freeze({model:0,size:655360}),friends:Object.freeze({model:1,size:786432})});
const exportsNeeded=['_initialize','t7_rom_buffer','t7_open_local','t7_buttons','t7_tick_microseconds','t7_lcd_rgba','t7_native_backup',
  't7_identity_buffer','t7_checkpoint_buffer','t7_checkpoint_eeprom_buffer','t7_capture_pair','t7_restore_pair_once'];
const hex=x=>Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');
const sha=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const BATTERY_SIZE=4098, SLICE_SIZE=2398;
const validBytes=(v,n)=>v instanceof Uint8Array&&v.length===n;
function cloneCheckpoint(row) {
  if(!row||row.version!==1||row.format!=='T7L4'||
      typeof row.model!=='string'||typeof row.hash!=='string'||
      typeof row.expectedLegacySha!=='string'||typeof row.bindingSha!=='string'||
      !validBytes(row.legacy,BATTERY_SIZE)||!validBytes(row.slice,SLICE_SIZE))
    throw Error('Invalid disposable T7 checkpoint shape');
  return {version:1,format:'T7L4',model:row.model,hash:row.hash,
    expectedLegacySha:row.expectedLegacySha,bindingSha:row.bindingSha,
    legacy:new Uint8Array(row.legacy),slice:new Uint8Array(row.slice)};
}
async function binding(legacy,slice){
  const joined=new Uint8Array(legacy.length+slice.length);
  joined.set(legacy);joined.set(slice,legacy.length);
  return hex(await sha(joined));
}
async function boot({model,firmware,wasm,disposableConsent=false},checkpoint=null) {
  if(disposableConsent!==true) throw Error('Confirm use of a disposable matching local firmware copy');
  if(!Object.hasOwn(PROFILES,model)) throw Error('Select Tama-Go or Friends');
  const profile=PROFILES[model];
  if(!(firmware instanceof File)||firmware.size!==profile.size) throw Error('Wrong firmware size for selected T7 model');
  if(!(wasm instanceof WebAssembly.Module)) throw Error('A local T7 WebAssembly module is required');
  const bytes=new Uint8Array(await firmware.arrayBuffer());
  const u16=p=>bytes[p]|bytes[p+1]<<8;
  const first=u16(0x3ffc),reset=profile.model?u16(0x7ffc):first;
  if((profile.model&&first)||reset<0x4000||reset===0xffff) throw Error('Firmware reset mapping does not match selected T7 profile');
  const hashBytes=await sha(bytes),hash=hex(hashBytes);
  if(checkpoint){
    const {slice,legacy}=checkpoint;
    if(checkpoint.model!==model||checkpoint.hash!==hash||slice[8]!==profile.model||hex(slice.subarray(12,44))!==hash)
      throw Error('Checkpoint does not match the selected local T7 firmware');
    if(hex(await sha(legacy))!==checkpoint.expectedLegacySha||await binding(legacy,slice)!==checkpoint.bindingSha)
      throw Error('T7 native backup and checkpoint pair do not match');
  }
  // Fresh WASM memory for every boot/stage: never reuse a running session.
  const {exports:e}=await WebAssembly.instantiate(wasm);
  if(!exportsNeeded.every(k=>typeof e[k]==='function')||!(e.memory instanceof WebAssembly.Memory))
    throw Error('Expected the local T7 checkpoint ABI');
  e._initialize();
  const mem=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  mem(e.t7_rom_buffer(),bytes.length).set(bytes);
  bytes.fill(0);
  mem(e.t7_identity_buffer(),32).set(hashBytes);
  if(!e.t7_open_local(profile.model,profile.size)) throw Error('Local T7 core rejected this firmware layout');
  if(checkpoint){
    mem(e.t7_checkpoint_eeprom_buffer(),BATTERY_SIZE).set(checkpoint.legacy);
    mem(e.t7_checkpoint_buffer(),SLICE_SIZE).set(checkpoint.slice);
    if(!e.t7_restore_pair_once()) throw Error('Fresh T7 candidate rejected checkpoint validation; discard candidate');
  }
  const identity=Object.freeze({model,hash,saveScope:'t7-disposable-local-v1:'+model+':'+hash});
  return Object.freeze({
    identity,
    buttons(mask){if(!Number.isInteger(mask)||mask<0||mask>7)throw Error('Invalid T7 A/B/C button mask');e.t7_buttons(mask);},
    tick(us){if(!Number.isInteger(us)||us<1||us>50000||!e.t7_tick_microseconds(us))throw Error('Invalid T7 tick slice');},
    frame(){return mem(e.t7_lcd_rgba(),48*31*4).slice();},
    audioHz(){return e.pp_web_t7_audio();},
    nativeBackup(){return mem(e.t7_native_backup(),BATTERY_SIZE).slice();},
    async captureTentative(){
      if(!e.t7_capture_pair()) throw Error('T7 checkpoint not quiet; release buttons and wait for native activity to finish');
      const legacy=mem(e.t7_checkpoint_eeprom_buffer(),BATTERY_SIZE).slice(),slice=mem(e.t7_checkpoint_buffer(),SLICE_SIZE).slice();
      return Object.freeze({version:1,format:'T7L4',model,hash,legacy,slice,expectedLegacySha:hex(await sha(legacy)),bindingSha:await binding(legacy,slice)});
    }
  });
}
export const openLocalT7=options=>boot(options);
// Clone immediately so asynchronous firmware verification cannot observe later changes.
export async function stageLocalT7(options,row){return boot(options,cloneCheckpoint(row));}
