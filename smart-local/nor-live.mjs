import {localReopen,makeDelta} from './nor-delta.mjs';
import {readNor,writeNor} from './local-nor-store.mjs';
const N=16*1024*1024;
const CHECK_SECONDS=2; // real wall-clock observation; never advances emulation
const QUIET_SECONDS=.75;
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);

// One instance per Worker/firmware. Open and periodic sampling are sequenced
// with interpreter calls, so a memory view is never held across an async wait.
export async function openLiveNor(original,hash,read=readNor,write=writeNor){
 const source=new Uint8Array(original);
 const record=await read(hash);
 const image=localReopen(source,hash,record);
 let saved=record?.delta??new Uint8Array(0);
 const restored=new Uint8Array(4096), selected=new Uint8Array(4096);
 const recordView=new DataView(saved.buffer,saved.byteOffset,saved.byteLength);
 for(let i=0;i<saved.byteLength;i+=5)restored[recordView.getUint32(i,true)>>>12]=1;
 let pending=null,observedAt=-Infinity,lastCheck=-Infinity,previousRevision=null,writing=false,closed=false;
 return {
  image,
  async sample(exports,nowSeconds){
    if(closed||writing||!Number.isFinite(nowSeconds)||nowSeconds-lastCheck<CHECK_SECONDS)return false;
    const revision=exports.web_flash_revision?.()??null;
    if(revision!==null&&revision===previousRevision&&!pending)return false;
    const slot=exports.web_flash_snapshot();
    if(!slot)return false;
    lastCheck=nowSeconds;previousRevision=revision;
    const live=new Uint8Array(exports.memory.buffer,slot,N);
    const pageSlot=exports.web_flash_touched_pages?.()??0;
    if(pageSlot){
      const touched=new Uint8Array(exports.memory.buffer,pageSlot,4096);
      for(let i=0;i<4096;i++)selected[i]=touched[i]|restored[i];
    }
    const actual=makeDelta(source,live,pageSlot?selected:null);
    if(equal(actual,saved)){pending=null;return false;}
    // Two stable, bounded measurements protect against a probable multi-page
    // update. Do not try to complete a pending NOR write on app shutdown.
    if(!pending||!equal(actual,pending)){pending=actual;observedAt=nowSeconds;return false;}
    if(nowSeconds-observedAt<QUIET_SECONDS)return false;
    writing=true;
    try{
      await write(hash,actual);
      saved=actual;pending=null;return true;
    }finally{writing=false;}
  },
  close(){closed=true;pending=null;},
 };
}
