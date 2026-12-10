import init,{BrowserCore,rom_sha256} from './pocketpet_wasm.js';
import {supportedOnEdition} from './supported.mjs';
import {isWonderGarden,matchesSnapshotCode,WONDER_GARDEN_REVISION,FLASH_BYTES} from './wonder-garden.mjs';
import {hash,equalDigest} from './replay-receipt.mjs';

async function check({rom,save}){
 if(!(rom instanceof ArrayBuffer)||rom.byteLength!==FLASH_BYTES||
    !(save instanceof ArrayBuffer)||save.byteLength<=FLASH_BYTES||save.byteLength>41_943_040)
  throw Error('Pick matching firmware and an adult backup for both parents.');
 const image=new Uint8Array(rom),snapshot=new Uint8Array(save);
 const edition=supportedOnEdition(rom_sha256(image))??(isWonderGarden(image)?WONDER_GARDEN_REVISION:null);
 if(!edition)throw Error('Use recognized Fairy, Magic, or Wonder Garden firmware for this check.');
 if(!matchesSnapshotCode(image,snapshot))throw Error('A parent backup does not match its firmware.');
 const c=new BrowserCore();
 try{
  c.load(3,image,0,false);
  c.restore(snapshot);
  const p=c.meets_replay_lifecycle();
  if(p.length!==4||p[0]!==4||p[1]<1||p[1]>=65535||p[2]!==1||p[3])
   throw Error('Both parent copies must contain an awake adult.');
  return {edition,generation:p[1]};
 }finally{c.free();}
}
self.onmessage=async({data})=>{
 try{
  if(!data?.a||!data?.b)throw Error('Pick two parent copies.');
  await init();
  const a=await check(data.a);
  const b=await check(data.b);
  if(equalDigest(await hash(new Uint8Array(data.a.save)),await hash(new Uint8Array(data.b.save))))
   throw Error('Choose two different adult backups, not two copies of the same backup.');
  self.postMessage({ok:true,a,b});
 }catch(error){self.postMessage({ok:false,message:String(error?.message??error)});}
};
