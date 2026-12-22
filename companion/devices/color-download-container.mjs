// SPDX-License-Identifier: GPL-3.0-only
// Format reference: tamaemu contributors, tools/dlc.c and tools/dlc.h (GPL-3.0),
// https://github.com/maragotchi/tamaemu/blob/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/tools/dlc.c
// This metadata reader does not implement DLC routing, flash writers or saves.
// Upstream iD uses a 4 MiB image; Tama All's iD runtime uses 8 MiB.
// Upstream 4U/4U+ share geometry, not save identities. Plus Color code-only.
export const COLOR_DOWNLOAD_MAX_BYTES=64*1024*1024;
const modelOffsets=Object.freeze({id:0x4f,idl:0x50,ps:0x50,fouru:0x50,fouruplus:0x50});
const min=0x60, slack=16;
const magic=[84,65,77,65,71,79];
const hasMagic=(b,p)=>magic.every((x,i)=>b[p+i]===x);
const padding=b=>b===0||b===255;
const uint16=(b,p)=>(b[p]<<8)|b[p+1];
const jpegError=()=>new TypeError('Malformed or unsupported JPEG wrapper.');
// Parse JPEG marker framing only, not image coefficients. SOF0/SOF1/SOF2,
// context-aware SOS entropy markers, and APP/COM lengths are supported.
function jpegEnd(b){
 if(uint16(b,0)!==0xffd8)throw jpegError();
 let p=2, frame=null, scans=0, entropy=false, sawEntropy=false;
 while(p<b.length){
  if(entropy){
   if(b[p++]!==0xff){sawEntropy=true;continue;}
   const ff=p-1;
   while(b[p]===0xff)p++;
   const code=b[p];
   if(code===0x00){
    if(p!==ff+1)throw jpegError(); // stuffed 0xFF is exactly FF 00
    sawEntropy=true;p++;continue;
   }
   if(code>=0xd0&&code<=0xd7){if(!sawEntropy)throw jpegError();p++;continue;}
   if(!sawEntropy)throw jpegError();
   entropy=false;p=ff;
  }
  if(b[p++]!==0xff)throw jpegError();
  while(b[p]===0xff)p++;
  const marker=b[p++];
  if(marker===0xd9){
   if(!frame||!scans)throw jpegError();
   return p;
  }
  const sof=marker===0xc0||marker===0xc1||marker===0xc2;
  const segment=sof||[0xc4,0xda,0xdb,0xdd,0xfe].includes(marker)||(marker>=0xe0&&marker<=0xef);
  if(!segment||p+2>b.length)throw jpegError();
  const len=uint16(b,p),d=p+2,end=p+len;
  if(len<2||end>b.length)throw jpegError();
  if(sof){
   if(frame||len<11||!uint16(b,d+1)||!uint16(b,d+3))throw jpegError();
   const n=b[d+5];
   if(n<1||n>4||len!==8+3*n||(marker===0xc0?b[d]!==8:![8,12].includes(b[d])))throw jpegError();
   frame=new Set();
   for(let k=0;k<n;k++){
    const i=d+6+3*k,s=b[i+1];
    if(frame.has(b[i])||!(s>>4)||!(s&15)||(s>>4)>4||(s&15)>4||b[i+2]>3)throw jpegError();
    frame.add(b[i]);
   }
  }else if(marker===0xda){
   const n=b[d];
   if(!frame||!n||n>frame.size||len!==6+2*n)throw jpegError();
   const selected=new Set();
   for(let k=0;k<n;k++){
    const i=d+1+2*k,t=b[i+1];
    if(!frame.has(b[i])||selected.has(b[i])||(t>>4)>3||(t&15)>3)throw jpegError();
    selected.add(b[i]);
   }
   scans++;entropy=true;sawEntropy=false;
  }else if(marker===0xdd&&len!==4)throw jpegError();
  p=end;
 }
 throw jpegError();
}
const clean=s=>s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,'\uFFFD');
export function parseColorDownloadContainer(bytes,{model}={}){
 if(typeof model!=='string'||!Object.hasOwn(modelOffsets,model))throw new TypeError('Select a supported Color download target explicitly.');
 if(!(bytes instanceof Uint8Array)||bytes.length<min||bytes.length>COLOR_DOWNLOAD_MAX_BYTES)
  throw new TypeError('Download is truncated or exceeds the 64 MiB limit.');
 let offset=0,container='raw';
 if(!hasMagic(bytes,0)){
  container='jpeg';
  const eoi=jpegEnd(bytes);
  offset=eoi;
  while(offset-eoi<slack&&padding(bytes[offset])&&!hasMagic(bytes,offset))offset++;
  if(!hasMagic(bytes,offset))throw new TypeError('Expected a TAMAGO record immediately after JPEG EOI or at most 16 padding bytes.');
 }
 const record=bytes.subarray(offset);
 if(record.length<min)throw new TypeError('Truncated TAMAGO record.');
 const declaredLength=new DataView(record.buffer,record.byteOffset,record.byteLength).getUint32(0x48);
 if(declaredLength<min||declaredLength>record.length||record.length-declaredLength>2*slack)
  throw new TypeError('TAMAGO declared length is out of bounds.');
 // The declared length is the minimum. Permit at most 16 understated bytes
 // and at most 16 trailing padding bytes: one and only one checksum boundary.
 const lower=Math.max(declaredLength,record.length-slack);
 const upper=Math.min(record.length,declaredLength+slack);
 let sum=0;
 for(let k=0;k<lower-2;k++)sum=(sum+record[k])&0xffff;
 const candidates=[];
 for(let len=lower;len<=upper;len++){
  if(len>lower)sum=(sum+record[len-3])&0xffff;
  if(uint16(record,len-2)===sum&&record.subarray(len).every(padding))candidates.push(len);
 }
 if(candidates.length!==1)throw new TypeError(candidates.length?'Ambiguous TAMAGO checksum boundary.':'TAMAGO checksum or trailing padding is invalid.');
 const [recordLength]=candidates;
 const categoryOffset=modelOffsets[model];
 const label=new TextDecoder('utf-16be').decode(record.subarray(6,0x34)).replace(/\0+$/u,'').trim();
 let end=0x34;
 while(end<0x48&&record[end])end++;
 const id=clean(String.fromCharCode(...record.subarray(0x34,end)));
 return Object.freeze({stamp:'SOFTWARE TESTED',scope:'record checksum only',model,container,name:clean(label),id,type:record[0x4e],
  category:record[categoryOffset],categoryOffset,flag:record[0x51],recordOffset:offset,declaredLength,recordLength,trailingBytes:record.length-recordLength,
  usedFallback:recordLength!==declaredLength,checksumValid:true,compatibilityVerified:false,installed:false,unlocks:false});
}
