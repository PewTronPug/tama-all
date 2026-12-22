// Private fixture support. This does not contain or distribute the Site code,
// load firmware, or prepare game keys. Bind the exact audited owner-local files.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

export const LINK_ROOM_RUNTIME=Object.freeze({
  revision:'f3dc560e28255e9424ec93182e390969e4d623f7',
  js:'ad0cc942fa7875522b2c89c83abef6efdc59e279d1eae5ff9340dbbcc65f8188',
  wasm:'7724e269d74ea2d627ba62dbbd8bad021867f01877c351f2622468cd3b4a7545'
});
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const rawNames=['browsercore_tick','browsercore_wire_clear','browsercore_wire_take','browsercore_wire_rx'];
const wrapperNames=['tick','wire_clear','wire_take','wire_rx','free'];

export async function openPinnedGiftRuntime({directory}={}){
  if(typeof directory!=='string'||!directory)throw Error('Set the owner-local Link Room dist directory.');
  const [js,bytes]=await Promise.all([
    readFile(join(directory,'pocketpet_wasm.js')),readFile(join(directory,'pocketpet_wasm_bg.wasm'))
  ]);
  if(digest(js)!==LINK_ROOM_RUNTIME.js||digest(bytes)!==LINK_ROOM_RUNTIME.wasm)
    throw Error('Link Room runtime identity mismatch; no code was loaded.');
  const wasmModule=new WebAssembly.Module(bytes);
  const exported=new Map(WebAssembly.Module.exports(wasmModule).map(({name,kind})=>[name,kind]));
  if(rawNames.some(name=>exported.get(name)!=='function'))throw Error('Pinned runtime is missing a peer UART export.');
  // Run the exact already-reviewed source bytes; do not re-open the path
  // after digest verification and do not call the network initialization path.
  const runtime=await import('data:text/javascript;base64,'+js.toString('base64'));
  if(typeof runtime.initSync!=='function'||typeof runtime.BrowserCore!=='function'||
    wrapperNames.some(name=>typeof runtime.BrowserCore.prototype[name]!=='function'))
    throw Error('Pinned browser glue is missing the disposable UART ABI.');
  runtime.initSync({module:wasmModule});
  return Object.freeze({BrowserCore:runtime.BrowserCore,identity:LINK_ROOM_RUNTIME});
}

export async function smokePinnedGiftRuntime({directory}={}){
  const {BrowserCore,identity}=await openPinnedGiftRuntime({directory});
  const guest=new BrowserCore();
  try{
    if(guest.wire_clear()!==false)throw Error('Unloaded native browser guest incorrectly admitted a UART session.');
    return Object.freeze({identity,abiVerified:true,loadedGuests:0,guestVerified:false,unlocks:false,
      status:'UNLOADED BROWSERCORE ABI ONLY'});
  }finally{guest.free();}
}
