import {encodeScanRgba,readBaselineHeader} from './jpeg-scan-lab.mjs';
import {locateAlbumPhoto} from './locate-album-photo.mjs';
const JPEG=0x200, STRIP=2048, IMAGE=16*STRIP;
const PSRAM=0x30000000, PSRAM_BYTES=0x800000;
const SRAM=0x18000000, SRAM_BYTES=0x20000;
const pending=1, ENABLE=0x8000;
const decoder=new TextDecoder();

function arrayWithin(raw,base,offset,length,capacity){
 if(!Number.isInteger(base)||base<=0||!Number.isInteger(offset)||offset<0||
    !Number.isInteger(length)||length<=0||offset+length>capacity||
    base+offset+length>raw.memory.buffer.byteLength)return null;
 return new Uint8Array(raw.memory.buffer,base+offset,length);
}
function codecHeader(raw,base,output){
 const span=Math.min(output,1024);
 const bytes=arrayWithin(raw,base,output-span,span,PSRAM_BYTES);
 if(!bytes)return null;
 for(let p=bytes.length-2;p>=0;p--){
   if(bytes[p]!==255||bytes[p+1]!==216)continue;
   const h=bytes.subarray(p);
   try{if(readBaselineHeader(h).offset===h.length)return h.slice();}catch{}
 }
 return null;
}
async function decodeLocal(bytes){
 const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
 try{
  if(bitmap.width!==128||bitmap.height!==128)throw Error('Unsupported dimensions');
  const canvas=new OffscreenCanvas(128,128),ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('No local 2D canvas');
  ctx.drawImage(bitmap,0,0);
  const s=ctx.getImageData(0,0,128,128).data;
  const out=new Uint8Array(IMAGE),d=new DataView(out.buffer);
  for(let p=0;p<out.length/2;p++){
    const i=4*p;
    d.setUint16(p*2,((s[i]&248)<<8)|((s[i+1]&252)<<3)|(s[i+2]>>3),true);
  }
  return out;
 }finally{bitmap.close();}
}

// A small, scoped backend for the traced 128x128 firmware photo profiles.
// Media bytes never cross the Worker network boundary; serialized flash is
// inspected only after a real JPEG decoder DMA has selected a file.
export function createPixPhotoCodec(raw,{onError=()=>{},onTrace=()=>{}}={}){
 const required=['pix_photo_bind','pix_photo_scaler','pix_photo_sram','pix_photo_psram','ci_event'];
 if(!required.every(name=>typeof raw[name]==='function')||
    typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function')return null;
 try{if(!new OffscreenCanvas(1,1).getContext('2d'))return null;}catch{return null;}
 const reg=raw.__wbindgen_malloc(1024,4);
 new Uint8Array(raw.memory.buffer,reg,1024).fill(0);raw.pix_photo_bind(reg);
 let closed=false,time=0,captureUntil=0,retries=0,decode=null,seenDecoder=false;
 let warned=false;
 const error=()=>{if(!warned){warned=true;onError('The original Pix photo operation could not be verified in this browser.');}};
 function scalerIO(){
   const k=raw.pix_photo_scaler();
   return k&&k+0x1200<=raw.memory.buffer.byteLength?new DataView(raw.memory.buffer,k,0x1200):null;
 }
 function startDecode(core,d,psram){
   const ptr=d.getUint32(0x100,true)-PSRAM;
   const entropy=arrayWithin(raw,psram,ptr,d.getUint32(0x104,true),PSRAM_BYTES);
   if(entropy?.length!==1024)throw Error('Unexpected JPEG source buffer');
   const scan=entropy.slice();
   // Yield to a later Worker turn so a costly snapshot never blocks more
   // than the guest's existing I/O wait, and cancel if the core closed.
   const job={media:null,invalid:false,steps:0,start:-1,stamp:time};
   decode=job;onTrace('decode start',ptr);
   Promise.resolve().then(async()=>{
    if(closed||decode!==job)return;
    const save=JSON.parse(decoder.decode(core.save()));
    const machine=JSON.parse(decoder.decode(Uint8Array.from(save.payload))).machine;
    const jpeg=locateAlbumPhoto(machine.pages_flash,scan);
    if(!jpeg)throw Error('No exact matching photo in guest flash');
    onTrace('matched',jpeg.length);const pixels=await decodeLocal(jpeg);onTrace('decoded',pixels.length);
    if(!closed&&decode===job)job.media=pixels;
   }).catch(()=>{if(!closed&&decode===job){job.invalid=true;onTrace("decode rejected");error();}});
 }
 function serviceDecoder(core,d,sc){
   const control=d.getUint32(0,true);
   if(!(control&ENABLE)){
     if(seenDecoder)onTrace('disable',decode?.steps);
     seenDecoder=false;
     if(!decode||time-decode.stamp>500000){decode=null;return;}
   }
   const i=d.getUint32(0x108,true),o=d.getUint32(0x118,true),scOut=sc.getUint32(0x1118,true);
   if((control&ENABLE)&&!seenDecoder&&(i&1)&&(o&1)){
     seenDecoder=true;
     try{startDecode(core,d,raw.pix_photo_psram());}catch{error();}
   }
   if(!decode||!decode.media||decode.invalid)return;
   const j=decode;
   let lo=0,hi=0;
   const scIn=sc.getUint32(0x1108,true),scAddr=sc.getUint32(0x1100,true);
   if(j.steps>0&&(scIn&1)&&sc.getUint32(0x1104,true)===STRIP&&(scAddr===0||scAddr===0x180080c0)){
     sc.setUint32(0x1108,scIn&~pending,true);hi|=1<<(50-32);
   }
   if(i&1){d.setUint32(0x108,i&~pending,true);lo|=1<<13;}
   if((control&ENABLE)&&((o&1)||j.steps>0)&&(scOut&1)&&sc.getUint32(0x1114,true)===STRIP&&j.steps<16){
     const target=sc.getUint32(0x1110,true)-SRAM;
     if(j.steps===0)j.start=target;
     const dest=arrayWithin(raw,raw.pix_photo_sram(),target,STRIP,SRAM_BYTES);
     if(!dest||target!==j.start+j.steps*STRIP){j.invalid=true;error();return;}
     dest.set(j.media.subarray(j.steps*STRIP,(j.steps+1)*STRIP));
     d.setUint32(0x118,o&~pending,true);sc.setUint32(0x1118,scOut&~pending,true);
     lo|=1<<14;hi|=1<<(51-32);
     onTrace('strip',j.steps,target);if(++j.steps===16)d.setUint32(4,ENABLE,true);
   }
   if(lo||hi)raw.ci_event(0,lo,hi);
 }
 function serviceEncoder(core,e,sc,live){
   if(time>captureUntil||retries>=8||!(e.getUint32(0,true)&ENABLE)||
      (e.getUint32(0x118,true)&3)!==3)return;
   const ps=raw.pix_photo_psram(),out=e.getUint32(0x110,true)-PSRAM;
   const hdr=codecHeader(raw,ps,out);
   if(!hdr)return;
   const max=e.getUint32(0x114,true);
   if(max<1024||max>32768)return;
   try{
    const encoded=encodeScanRgba(core.frame({composeCameraText:live}),hdr);
    const dest=arrayWithin(raw,ps,out,encoded.length,PSRAM_BYTES);
    if(!dest||encoded.length>max)throw Error('JPEG bridge bounds');
    dest.set(encoded);retries++;
    e.setUint32(0x114,encoded.length,true);e.setUint32(0x118,0,true);e.setUint32(4,ENABLE,true);
    for(const k of [0x1108,0x1118]){
      if(sc.getUint32(k-4,true)===STRIP)sc.setUint32(k,sc.getUint32(k,true)&~pending,true);
    }
   }catch{captureUntil=0;error();}
 }
 return {
  shutter(down){if(down&&!closed){captureUntil=time+10000000;retries=0;warned=false;}},
  tick(core,us,live){
   if(closed)return;time+=us;
   const e=new DataView(raw.memory.buffer,reg,512),d=new DataView(raw.memory.buffer,reg+JPEG,512);
   if(!(e.getUint32(0,true)&ENABLE)&&!(d.getUint32(0,true)&ENABLE)&&!seenDecoder&&!decode)return;
   const sc=scalerIO();if(!sc)return;
   if(decode&&!decode.media&&time-decode.stamp>7000000){decode.invalid=true;error();}
   serviceEncoder(core,e,sc,live);
   serviceDecoder(core,d,sc);
  },
  get waiting(){return !!decode&&!decode.media&&!decode.invalid;},
  close(){
   if(closed)return;closed=true;decode=null;raw.pix_photo_bind(0);raw.__wbindgen_free(reg,1024,4);
  }
 };
}
