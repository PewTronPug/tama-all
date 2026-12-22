// Diagnostic wire facts from GMMan/tama-para-research protocols/tcp.md
// pinned 3fe2cc57835895c5797ae01db347ce7202287e7b. The actual shared
// retail secret is not present; this host uses synthetic-only secret.
import {nativeByteLength} from './native-byte-length.mjs';
const enc=new TextEncoder(),secret=enc.encode('TAMAALL-GENERATED-DIAGNOSTIC-ONLY');
export const DEMO_SESSION=0x13572468;
export const syntheticLabData=()=>Uint8Array.from({length:36},(_,i)=>(i*37+23)&255);
export function crc16Arc(data){let crc=0;for(const b of data){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xa001:0);}return crc;}
export async function generatedTcpChunk(input={}){
 if(!input||Reflect.ownKeys(input).some(k=>!['nonce','session','type','index','payload','crcFlip'].includes(k)))throw Error('Bounded generated Paradise TCP fixture only.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Bounded generated Paradise TCP fixture only.');
 const {nonce,session=DEMO_SESSION,type,index=0,payload,crcFlip=false}=Object.fromEntries(Object.entries(d).map(([k,v])=>[k,v.value]));
 if(typeof crcFlip!=='boolean')throw Error('Bounded generated Paradise TCP fixture only.');
 if(!Number.isSafeInteger(nonce)||nonce<0||nonce>0xffffffff||!Number.isSafeInteger(session)||session<1||session>0xffffffff||
 ![0x13,0x03,0x02,0x12,0x01,0x11].includes(type)||!Number.isInteger(index)||index<0||index>255||nativeByteLength(payload)<1||nativeByteLength(payload)>4096)throw Error('Bounded generated Paradise TCP fixture only.');
 const bytes=new Uint8Array(payload),header=new Uint8Array(12+bytes.length),v=new DataView(header.buffer);v.setUint32(0,session,true);header.set([84,67,80,type,index,255-index],4);
 v.setUint16(10,crc16Arc(bytes)^(crcFlip?1:0),true);header.set(bytes,12);
 const n=new Uint8Array(4+secret.length),dv=new DataView(n.buffer);dv.setUint32(0,nonce,true);n.set(secret,4);
 const key=new Uint8Array(await crypto.subtle.digest('SHA-256',n)),wire=new Uint8Array(4+header.length);wire.set(n.subarray(0,4));n.fill(0);
 for(let i=0;i<header.length;i++){const k=i&31;wire[i+4]=header[i]^key[k];key[k]=(key[k]*2+1)&255;}
 key.fill(0);header.fill(0);bytes.fill(0);return wire;
}
export function generatedTcpCommand(len){if(!Number.isInteger(len)||len<1||len>1048576)throw Error('Bounded TCP packet length');return enc.encode('PKT '+len+'\r\n');}
