// Isolated original Friends BFF source-reference envelope, NOT a guest radio.
// Public Proxmark transmitter timings (Silvanovich, 2014; pinned source in md).
// No Web NFC/Bluetooth, T7 GPIO mapping, native receipt, or stock gate.
const PROFILE='friends-original-bff-proxmark-reference-v1';
const LENGTHS=Object.freeze([19,9]), PER_BYTE=18;
const TIME=Object.freeze({start:540,zero:270,one:650,pulse:150,end:210,gap:100000});
const validInt=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const checksum=bytes=>bytes.slice(1,-1).reduce((sum,b)=>(sum+b)&255,0);
function packet(raw,lane){
 if(!(raw instanceof Uint8Array)||raw.length!==LENGTHS[lane])throw Error('Use the separate documented 19/9-byte BFF reference packets.');
 const bytes=raw.slice();
 if(bytes[0]!==0xf0||checksum(bytes)!==bytes.at(-1))throw Error('BFF reference header or checksum mismatch.');
 return bytes;
}
const pulse=(level,us)=>Object.freeze({level,us});
function encodePacket(bytes){
 const out=[];
 for(const byte of bytes){
  out.push(pulse(1,TIME.start));
  for(let bit=7;bit>=0;bit--)out.push(pulse(0,byte&(1<<bit)?TIME.one:TIME.zero),pulse(1,TIME.pulse));
  out.push(pulse(0,TIME.end));
 }
 return Object.freeze(out);
}
// Only this source-reference envelope is defined. The inter-packet delay is
// the published author's scripted experiment, not a required retail timeout.
export function encodeFriendsBffEnvelope(first,second){
 const a=packet(first,0),b=packet(second,1);
 return Object.freeze({profile:PROFILE,packets:Object.freeze([encodePacket(a),encodePacket(b)]),gapUs:TIME.gap});
}
function decodePacket(raw,lane,tolerance){
 if(!Array.isArray(raw)||raw.length!==LENGTHS[lane]*PER_BYTE)throw Error('Incomplete or extra BFF envelope pulse.');
 const out=new Uint8Array(LENGTHS[lane]);
 const match=(x,level,us)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Reflect.ownKeys(x).length===2&&
  Object.hasOwn(x,'level')&&Object.hasOwn(x,'us')&&x.level===level&&validInt(x.us,1,1000000)&&Math.abs(x.us-us)<=tolerance;
 const expect=(x,level,us)=>{if(!match(x,level,us))throw Error('Wrong BFF envelope phase/width.');};
 for(let i=0;i<out.length;i++){
  const at=i*PER_BYTE;expect(raw[at],1,TIME.start);
  let byte=0;
  for(let j=0;j<8;j++){
   const low=raw[at+1+2*j];let bit;
   if(match(low,0,TIME.zero))bit=0;else if(match(low,0,TIME.one))bit=1;else throw Error('Unclassified BFF reference bit gap.');
   expect(raw[at+2+2*j],1,TIME.pulse);byte=(byte<<1)|bit;
  }
  expect(raw[at+17],0,TIME.end);out[i]=byte;
 }
 return packet(out,lane);
}
export function decodeFriendsBffEnvelope(input,{toleranceUs=0}={}){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).length!==3||input.profile!==PROFILE||
  !Array.isArray(input.packets)||input.packets.length!==2||input.gapUs!==TIME.gap||!validInt(toleranceUs,0,40))throw Error('Expected exact original Friends BFF reference envelope; no other NFC profile.');
 const first=decodePacket(input.packets[0],0,toleranceUs),second=decodePacket(input.packets[1],1,toleranceUs);
 return Object.freeze({profile:PROFILE,first,second,pulseCounts:Object.freeze([first.length*PER_BYTE,second.length*PER_BYTE]),
  // An independent real hardware capture must establish a usable receiver mapping.
  referenceOnly:true,physicalCaptureVerified:false,guestVerified:false,unlocks:false});
}
export const friendsBffEnvelopeTiming=TIME;
