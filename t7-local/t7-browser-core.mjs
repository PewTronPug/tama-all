// Code-only T7 model adapter for a BrowserCore consumer.
// Each instance owns a separate Wasm memory; opens and restores are staged.
import {openLocalT7,stageLocalT7} from './local-entry.mjs';
const TAG=Uint8Array.of(84,55,80,49); // T7P1: header + pair binding + native EEPROM + T7L4.
const MAGIC=Uint8Array.of(84,55,76,52);
const HEAD=36, EEPROM=4098, LIVE=2398, TOTAL=HEAD+EEPROM+LIVE;
const models=Object.freeze({11:'tamago',12:'friends'});
const hex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
const unhex=a=>Uint8Array.from(a.match(/../g),x=>parseInt(x,16));
const digest=async a=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',a)));
function pack(row){
  const file=new Uint8Array(TOTAL);
  file.set(TAG);file.set(unhex(row.bindingSha),4);
  file.set(row.legacy,HEAD);file.set(row.slice,HEAD+EEPROM);return file;
}
async function unpack(source,model){
  if(!(source instanceof Uint8Array)||source.length!==TOTAL||
     !TAG.every((v,i)=>source[i]===v))throw Error('Expected a full T7 checkpoint; battery-only saves are not RTC checkpoints.');
  const data=new Uint8Array(source); // Snapshot before any async work.
  const legacy=data.subarray(HEAD,HEAD+EEPROM),slice=data.subarray(HEAD+EEPROM);
  if(!MAGIC.every((v,i)=>slice[i]===v))throw Error('Unsupported T7 runtime format.');
  return {version:1,format:'T7L4',model,hash:hex(slice.subarray(12,44)),legacy,slice,
    expectedLegacySha:await digest(legacy),bindingSha:hex(data.subarray(4,HEAD))};
}
export async function createT7BrowserCore({id,bytes,wasm,checkpoint=null}){
  const model=models[id];
  if(!model||!(bytes instanceof Uint8Array))throw Error('Expected Tama-Go/Friends bytes and model ID 11/12.');
  const firmware=new File([bytes],'local-firmware.bin'); // File creates an isolated copy; no storage or network.
  const options={model,firmware,wasm,disposableConsent:true};
  let device=checkpoint===null?await openLocalT7(options):await stageLocalT7(options,await unpack(checkpoint,model));
  function live(){if(!device)throw Error('T7 BrowserCore is closed.');return device;}
  return Object.freeze({
    width(){live();return 48;},height(){live();return 31;},
    input(mask,wheel=0){if(wheel!==0)throw Error('T7 has no wheel input.');live().buttons(mask);},
    tick(us){
      const session=live();
      if(!Number.isInteger(us)||us<0||us>500000)throw Error('Invalid T7 BrowserCore tick.');
      for(let remain=us;remain;){const step=Math.min(remain,50000);session.tick(step);remain-=step;}
    },
    frame(){return live().frame();},
    audio_hz(){return live().audioHz();},
    battery(){return live().nativeBackup();},
    async save(){return pack(await live().captureTentative());},
    free(){device=undefined;},
  });
}
