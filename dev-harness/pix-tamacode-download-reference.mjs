// SPDX-License-Identifier: GPL-3.0-or-later
// Isolated generated diagnostic only. Wire format adapted from GMWare.TamaCode,
// Copyright (C) 2021 Yukai Li, pinned 85c22176d17a0247214802200d4525d90d4d4191.
// Source: https://github.com/GMMan/tama-code-lib (GPL-3.0-or-later).
// See pix-tamacode-reference.COPYING. No arbitrary guest or retail scanner use.
import qrcode from '../companion/vendor/qrcode-generator.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const textEncoder=new TextEncoder();
const maskSalt=textEncoder.encode('z7CM9GpFmH7Nq5XSVs48NkDha2SnuZpk');
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join('');
const digest=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
const fixedSeed=Object.freeze([0x46,0x49,0x58]);
// Item download 16412 identified independently from Bandai's public
// original Pix Mission optical reference. No picture/payload copied.
export const ORIGINAL_PIX_DIAGNOSTIC_ITEM=16412;
async function mask(seed,body){
 const source=new Uint8Array(seed.length+maskSalt.length);source.set(seed);source.set(maskSalt,seed.length);
 const key=textEncoder.encode(hex((await digest(source)).subarray(0,16)));source.fill(0);
 const out=body.map((v,i)=>v^key[i%key.length]);key.fill(0);return out;
}
// Only decode exact observed original download layout, not Friend codes,
// Party invitations, version 1 or unknown nonzero reserved fields.
// A format match is not authenticity or stock-guest acceptance.
export async function inspectOriginalPixDownload(input){
 if(nativeByteLength(input)!==53)throw Error('A binary 53-byte original Pix download is required.');
 const owned=new Uint8Array(input);let body;
 try{
  body=await mask(owned.subarray(0,3),owned.subarray(3));
  if(body[0]!==84||body[1]!==77||body[2]!==71||body[3]!==7||body.subarray(6).some(v=>v!==0))
   throw Error('Not a qualifying original Pix download; distinct Party and other code kinds unsupported.');
  const itemId=new DataView(body.buffer).getInt16(4,true);
  return Object.freeze({wireVersion:0,kind:'download',itemId,payloadSha256:hex(await digest(owned)),stockScanVerified:false,guestVerified:false,unlocks:false});
 }finally{owned.fill(0);body?.fill(0);}
}
export async function fixedOriginalPixTamaCodeFrame(caseId='intact'){
 if(!['intact','finder-damaged'].includes(caseId))throw Error('Fixed generated original Pix QR case only.');
 const body=new Uint8Array(50);body.set([84,77,71,7]);new DataView(body.buffer).setInt16(4,ORIGINAL_PIX_DIAGNOSTIC_ITEM,true);
 const seed=Uint8Array.from(fixedSeed),encrypted=await mask(seed,body),payload=new Uint8Array(53);
 payload.set(seed);payload.set(encrypted,3);body.fill(0);encrypted.fill(0);
 const qr=qrcode(3,'L');qr.addData(String.fromCharCode(...payload),'Byte');qr.make();
 const count=qr.getModuleCount();if(count!==29)throw Error('Generated QR geometry mismatch.');
 const w=192,h=144,scale=3,left=Math.floor((w-count*scale)/2),top=Math.floor((h-count*scale)/2);
 const frame=new Uint8Array(w*h*2);frame.fill(255);
 for(let row=0;row<count;row++)for(let col=0;col<count;col++){
  // Remove all three finder patterns in the negative, not a fabricated
  // checksum failure; QR correction may otherwise repair individual bits.
  const finder=caseId==='finder-damaged'&&((row<9&&col<9)||(row<9&&col>=count-9)||(row>=count-9&&col<9));
  if(!finder&&qr.isDark(row,col))for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){
   const i=((top+row*scale+dy)*w+left+col*scale+dx)*2;frame[i]=0;frame[i+1]=0;
  }
 }
 return {payload,frame,receipt:await inspectOriginalPixDownload(payload),caseId};
}
