// SPDX-License-Identifier: GPL-3.0-or-later
// Fixed generated TG2 Party card diagnostic, adapted wire fields from
// GMWare.TamaCode, Copyright (C) 2021 Yukai Li, commit
// 85c22176d17a0247214802200d4525d90d4d4191; see pix-tamacode-reference.COPYING.
// Nothing here authorizes a real Party host or stock receiver.
import qrcode from '../companion/vendor/qrcode-generator.mjs';
const enc=new TextEncoder();
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
function packLsb(fields){
 let v=0n,offset=0n;for(const [value,bits] of fields){if(value<0||value>=2**bits)throw Error('Fixed field exceeds bit width');v|=BigInt(value)<<offset;offset+=BigInt(bits);}
 return Uint8Array.from({length:Math.ceil(Number(offset)/8)},(_,i)=>Number((v>>BigInt(i*8))&255n));
}
function nameBits(){
 const alphabet=' 0123456789+-ABCDEFGHIJKLMNOPQRSTUVWXYZ';
 let v=0;for(const c of 'LAB')v=(v<<7)|(0x28+alphabet.indexOf(c));v<<=3;
 return Uint8Array.of(v>>16,(v>>8)&255,v&255);
}
export async function fixedGeneratedPartyTamaCode(){
 const seed=Uint8Array.of(0x50,0x49,0x58),plain=new Uint8Array(50);
 plain.set([84,71,50,8]);new DataView(plain.buffer).setUint32(4,0x3142414c,true);
 plain.set(packLsb([[3,8],[12,10],[0,6],[0,6],[2,8],[10,10]]),8);
 plain.set(packLsb([[1,4],[1,5],[3,4],[0,6]]),14);
 plain.set(nameBits(),17);
 const salt=enc.encode('z7CM9GpFmH7Nq5XSVs48NkDha2SnuZpk'),src=new Uint8Array(3+salt.length);src.set(seed);src.set(salt,3);
 const key=enc.encode(hex((await sha(src)).subarray(0,16)));
 const payload=new Uint8Array(53);payload.set(seed);payload.set(plain.map((v,i)=>v^key[i%32]),3);
 const qr=qrcode(3,'L');qr.addData(String.fromCharCode(...payload),'Byte');qr.make();let n=qr.getModuleCount();if(n!==29)throw Error('Party QR geometry mismatch');
 const rows=Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>qr.isDark(y,x)?'1':'0').join(''));
 plain.fill(0);key.fill(0);src.fill(0);
 return {payload,rows,payloadSha256:hex(await sha(payload)),model:'pixparty',wireVersion:1,kind:'party',syntheticProfile:true,stockScanVerified:false,unlocks:false};
}
export async function generatedPartyYuyv(caseId='intact'){
 if(!['intact','finder-damaged'].includes(caseId))throw Error('Fixed generated Party QR case only.');
 const r=await fixedGeneratedPartyTamaCode(),frame=new Uint8Array(320*240*2);
 for(let y=0;y<240;y++)for(let x=0;x<320;x++){
  const row=Math.floor((y-47)/5),col=Math.floor((x-87)/5),finder=caseId==='finder-damaged'&&((row<9&&col<9)||(row<9&&col>=20)||(row>=20&&col<9));
  const dark=row>=0&&row<29&&col>=0&&col<29&&!finder&&r.rows[row][col]==='1';
  frame[(y*320+x)*2]=dark?16:235;frame[(y*320+x)*2+1]=128;
 }
 return {...r,frame,caseId};
}
