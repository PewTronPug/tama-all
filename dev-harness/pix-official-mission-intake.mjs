import {nativeByteLength} from './native-byte-length.mjs';
import {renderOriginalPixFrame} from './pix-native-optical-lab.mjs';

export const PIX_OFFICIAL_MISSION_REFERENCES=Object.freeze([
  'https://tamagotchi-official.com/us/news/02_412/',
  'https://tamagotchi-official.com/gb/news/02_412/',
]);
const signature=[137,80,78,71,13,10,26,10];
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const integer=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
function reviewedCrop(crop){
 const names=['left','top','side','margin'];
 if(!crop||Reflect.ownKeys(crop).length!==names.length)throw Error('Require a reviewed square crop with explicit bright margin');
 const out={};
 for(const key of names){
   const d=Object.getOwnPropertyDescriptor(crop,key);
   if(!d||!Object.hasOwn(d,'value'))throw Error('Require plain reviewed crop coordinates');
   out[key]=d.value;
 }
 if(!integer(out.left,0,2047)||!integer(out.top,0,2047)||!integer(out.side,24,2048)||
    !integer(out.margin,4,Math.floor(out.side/4)))throw Error('Invalid reviewed crop bounds or margin');
 return Object.freeze(out);
}
export async function prepareOriginalPixMissionRaster({
 model,action,sourceReference,expectedImageSha256,pngBytes,crop,
 localReviewAccepted,owns=()=>false,signal
}={}) {
 if(model!=='pix'||action!=='optical-reward'||localReviewAccepted!==true||
    !PIX_OFFICIAL_MISSION_REFERENCES.includes(sourceReference)||
    typeof expectedImageSha256!=='string'||!/^[a-f0-9]{64}$/.test(expectedImageSha256))
   throw Error('This intake is only for a locally reviewed original Pix Mission reward; no Party or live sender');
 const current=()=>{if(signal?.aborted||!owns())throw Error('Original Pix Mission image review was canceled or changed');};
 current();
 const region=reviewedCrop(crop);
 const n=nativeByteLength(pngBytes);
 if(n<33||n>4*1024*1024)throw Error('Choose a bounded local PNG poster');
 const bytes=new Uint8Array(pngBytes),header=new DataView(bytes.buffer);
 if(!signature.every((v,i)=>bytes[i]===v)||header.getUint32(8)!==13||header.getUint32(12)!==0x49484452)
   throw Error('Choose a bounded local PNG poster');
 const width=header.getUint32(16),height=header.getUint32(20);
 if(!integer(width,24,2048)||!integer(height,24,2048)||region.left+region.side>width||region.top+region.side>height)
   throw Error('Reviewed crop must fit within the bounded PNG poster');
 const imageSha256=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
 current();
 if(imageSha256!==expectedImageSha256)throw Error('Local poster image fingerprint differs from the reviewed bytes');
 if(typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function')throw Error('Local browser PNG decoder required');
 const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
 try{
   current();
   if(image.width!==width||image.height!==height)throw Error('Poster dimensions changed during local decode');
   const {left,top,side,margin}=region;
   const canvas=new OffscreenCanvas(side,side),ctx=canvas.getContext('2d',{willReadFrequently:true});
   if(!ctx)throw Error('Local browser PNG decoder unavailable');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side);
   ctx.drawImage(image,left,top,side,side,0,0,side,side);
   const rgba=ctx.getImageData(0,0,side,side).data;
   let darkCenter=false;
   for(let y=0;y<side;y++)for(let x=0;x<side;x++){
     const i=(y*side+x)*4;
     if(y<margin||x<margin||side-y<=margin||side-x<=margin){
       if(rgba[i]<240||rgba[i+1]<240||rgba[i+2]<240)throw Error('Reviewed crop cuts into the image margin');
     }else if(rgba[i]<48&&rgba[i+1]<48&&rgba[i+2]<48)darkCenter=true;
   }
   if(!darkCenter)throw Error('Reviewed crop contains no dark marks');
   current();
   const frame=renderOriginalPixFrame({rgba,side});
   return Object.freeze({frame,receipt:Object.freeze({
     stamp:'LOCAL OPTICAL RASTER ONLY',model,sourceReference,imageSha256,crop:region,
     sourceAuthenticityVerified:false,payloadParsed:false,opticalScanStateConfirmed:false,
     guestVerified:false,unlocks:false
   })});
 }finally{image.close();}
}
