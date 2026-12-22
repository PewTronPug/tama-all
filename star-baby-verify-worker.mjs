import init,{BrowserCore} from './pkg/pocketpet_wasm.js';
import {digestHex,validateStarBabyPacket,STAR_FLASH_BYTES,STAR_FRAME_BYTES} from './star-baby-bridge.mjs';
self.onmessage=async({data})=>{
 let core;
 try{
  const p=validateStarBabyPacket(data,{takeOwnership:true});
  const raw=data.rom;
  if(!(raw instanceof ArrayBuffer)||raw.byteLength!==STAR_FLASH_BYTES||await digestHex(raw)!==p.romHash)
   throw Error('Load the same Meets / On firmware before keeping this baby.');
  await init();
  // This worker has its own runtime. Creating a second native TG18 core in the
  // foreground runtime could replace its native singleton and knock out the parent.
  core=new BrowserCore();
  core.load(3,new Uint8Array(raw),0,false);
  core.restore(new Uint8Array(p.state));
  let frame=core.frame();
  if(frame.length!==STAR_FRAME_BYTES||await digestHex(frame)!==p.lcdHash)
   throw Error('The main emulator could not reproduce this baby screen. No new slot was written.');
  const state=core.save();
  core.restore(state);
  if(await digestHex(core.frame())!==p.lcdHash)
   throw Error('The new save format did not reproduce the baby screen. Nothing was imported.');
  const final=state.buffer.slice(state.byteOffset,state.byteOffset+state.byteLength);
  self.postMessage({ok:true,state:final},[final]);
 }catch(error){self.postMessage({ok:false,message:String(error?.message??error)});}
 finally{core?.free();}
};
