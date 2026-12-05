/* Local-only wrapper for the independently sourced GPL My Lab key-search C module;
   encrypted load-table syntax from ParaLab d8d36878a512b9e0b499b910ee2c42ccea3c2782. */
import {supportedStock,prepareOnlyInRam} from './converter.mjs';

async function params(rom) {
 const aes=Uint8Array.from(rom.subarray(0x28,0x48)).reverse();
 const first=Uint8Array.from(rom.subarray(0x1000,0x1010)).reverse();
 const key=await crypto.subtle.importKey('raw',aes,'AES-CBC',false,['encrypt','decrypt']);
 const alg={name:'AES-CBC',iv:new Uint8Array(16)};
 const chosen=first.map(b=>b^16);
 const tail=new Uint8Array(await crypto.subtle.encrypt(alg,key,chosen));
 const pair=new Uint8Array(32);
 pair.set(first);pair.set(tail.subarray(0,16),16);
 const result=new Uint8Array(await crypto.subtle.decrypt(alg,key,pair));
 const p=new Uint8Array(48);
 p.set(aes.subarray(16));p.set(aes.subarray(0,16),16);p.set(result.subarray(0,16),32);
 return p;
}
async function privateSearch(rom,progress) {
 const [p,module]=await Promise.all([
  params(rom),fetch(new URL('./key-search.wasm',import.meta.url),{cache:'no-store'}).then(r=>{
   if(!r.ok)throw Error('Preparation helper unavailable');
   return WebAssembly.compileStreaming(r);
  })
 ]);
 const chunk=0x400000,total=0x100000000;
 const n=Math.max(1,Math.min(6,Math.floor(navigator.hardwareConcurrency||2)));
 return new Promise((resolve,reject)=>{
  const all=[];let next=0,active=0,totalDone=0,done=false;
  const finish=(error,k)=>{
   if(done)return;
   done=true;for(const worker of all)worker.terminate();
   if(error)reject(error);else resolve(k);
  };
  const send=w=>{
   if(done)return;
   if(next<total){w.postMessage({start:next,count:chunk});next+=chunk;active++;}
   else if(!active)finish(Error('No matching local device data found'));
  };
  try{
   for(let i=0;i<n;i++){
    const w=new Worker(new URL('./key-scan-worker.mjs',import.meta.url),{type:'module'});
    all.push(w);w.onerror=()=>finish(Error('Preparation worker unavailable'));
    w.onmessage=({data:r})=>{
     if(r.error)return finish(Error('Preparation worker stopped'));
     if(Number.isInteger(r.candidate))return finish(null,r.candidate.toString(16).padStart(8,'0'));
     if(r.searched){
      active--;totalDone+=r.searched;
      progress(Math.floor(100*totalDone/total));
     }
     send(w);
    };
    w.postMessage({module,params:p});
   }
  }catch(error){finish(error);}
 });
}
export async function stockToSession(rom,progress){
 if(!supportedStock(rom))throw Error('Unsupported stock My Lab revision');
 const digest=b=>crypto.subtle.digest('SHA-256',b).then(p=>new Uint8Array(p));
 const before=await digest(rom);
 const image=await prepareOnlyInRam(rom,await privateSearch(rom,progress));
 const after=await digest(rom);
 if(!before.every((b,i)=>b===after[i]))throw Error('Stock input failed the unchanged check');
 return image;
}
