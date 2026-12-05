import {readBaselineHeader} from './jpeg-scan-lab.mjs';
const PAGE_BYTES=4096, MAX_IMAGE=32768, MAX_HEADERS=256, FLASH_PAGES=8*1024*1024/PAGE_BYTES;
function equal(a,b) {
 return a.length===b.length&&a.every((v,i)=>v===b[i]);
}
function endScan(bytes,start) {
 for(let p=start;p<bytes.length-1;p++){
  if(bytes[p]!==255)continue;
  const next=bytes[p+1];
  if(next===217)return p+2;
  if(next===0||next>=208&&next<=215){p++;continue;}
  if(next===255)continue;
  return -1; // not a single bounded baseline scan
 }
 return -1;
}
// Match an active, firmware-selected JPEG scan against verified contiguous
// on-device flash pages. Never guess the newest picture or accept a header
// based on the start marker alone. Memory and file access are supplied by
// the current isolated emulator; this routine has no I/O.
export function locateAlbumPhoto(pages,entropy) {
 if(!pages||typeof pages!=='object'||!(entropy instanceof Uint8Array)||entropy.length!==1024||!entropy.some(Boolean))return null;
 const ids=Object.keys(pages).map(Number).filter(i=>Number.isInteger(i)&&i>=0&&i<FLASH_PAGES).sort((a,b)=>a-b);
 let found=null, headers=0;
 for(const start of ids) {
   const first=pages[start];
   if(!Array.isArray(first)||first.length!==PAGE_BYTES)continue;
   for(let u=0;u<first.length-1;u++){
     if(first[u]!==255||first[u+1]!==216)continue;
     if(++headers>MAX_HEADERS)return null; // bound work on malformed flash
     const data=new Uint8Array(MAX_IMAGE);
     let total=0;
     for(let id=start;id<FLASH_PAGES&&total<MAX_IMAGE;id++){
       const block=pages[id];if(!block||block.length!==PAGE_BYTES)break;
       const t=total===0?u:0,n=Math.min(MAX_IMAGE-total,PAGE_BYTES-t);
       data.set(block.slice(t,t+n),total);total+=n;
     }
     const bytes=data.subarray(0,total);
     let offset;try{({offset}=readBaselineHeader(bytes));}catch{continue;}
     const end=endScan(bytes,offset);
     // Small optical shots may finish before one 1 KiB DMA page;
     // match every encoded byte through its actual JPEG end marker.
     // Padding after EOI does not identify a different image.
     const matchSize=Math.min(entropy.length,end-offset);
     if(matchSize<128||!equal(bytes.subarray(offset,offset+matchSize),entropy.subarray(0,matchSize)))continue;
     const result=bytes.slice(0,end);
     if(found&&!equal(found,result))return null;
     found=result;
   }
 }
 return found;
}
