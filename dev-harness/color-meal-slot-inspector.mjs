import {createNormalColorCore} from '../color-normal-runtime.mjs';
import {parseColorDownloadContainer} from '../companion/devices/color-download-container.mjs';

// Read-only meal geometry from tamaemu, GPLv3, pinned commit:
// https://github.com/maragotchi/tamaemu/blob/7a068d0dc8a19cb72b5d3b62e1a20dc7e0bf6ce9/tools/dlc.c
// P's and iD L have distinct layouts. A shared TAMAGO header is not model
// attribution; native restore validates checkpoint/profile, not guest DLC.
const profiles=Object.freeze({
 ps:Object.freeze({edition:13,base:0x5a0000,flag:null}),
 idl:Object.freeze({edition:12,base:0x590000,flag:1}),
});
const romSize=0x800000, head=60, body=98064, full=head+body;
const sectorSize=8192, entry=sectorSize+4, slots=20, slotSize=0x800;
const crcTable=Uint32Array.from({length:256},(_,c)=>{
 for(let j=0;j<8;j++)c=(c>>>1)^((-(c&1))&0xedb88320);
 return c>>>0;
});
const makeError=s=>Error('Color meal preflight: '+s);
const hex=x=>Array.from(x,b=>b.toString(16).padStart(2,'0')).join('');
const view=x=>new DataView(x.buffer,x.byteOffset,x.byteLength);
function crc32(b,n){
 let v=0xffffffff;
 for(let i=0;i<n;i++)v=(v>>>8)^crcTable[(v^b[i])&0xff];
 return (~v)>>>0;
}
function copy(b,lo,hi,label){
 if(!(b instanceof Uint8Array)||b.length<lo||b.length>hi)throw makeError(label+' length/type rejected.');
 return new Uint8Array(b);
}
export async function inspectColorMealSlot({model,rom,firmwareHash,checkpoint,record,slot,disposableAuthorized,fixtureMode="synthetic"}={}){
 if(!['synthetic','authorized-stock-diagnostic'].includes(fixtureMode))throw makeError('Explicit diagnostic mode required.');
 if(disposableAuthorized!==true)throw makeError('Authorized local disposable fixture required.');
 if(typeof model!=='string'||!Object.hasOwn(profiles,model))throw makeError('Choose P’s or iD L explicitly.');
 if(typeof firmwareHash!=='string'||!/^[0-9a-f]{64}$/.test(firmwareHash))throw makeError('Exact firmware SHA-256 required.');
 if(!Number.isInteger(slot)||slot<0||slot>=slots)throw makeError('Select one meal slot (0–19).');
 const p=profiles[model],r=copy(rom,romSize,romSize,'firmware'),b=copy(checkpoint,full+4,full+romSize/sectorSize*entry+4,'checkpoint');
 const m=copy(record,0x60,16*1024*1024,'meal record');
 const parsed=parseColorDownloadContainer(m,{model});
 if(parsed.recordLength!==parsed.declaredLength||parsed.recordLength>slotSize||parsed.usedFallback||
    parsed.type!==0x81||parsed.category!==0x02||(p.flag!==null&&parsed.flag!==p.flag))
   throw makeError('Only a bounded exact meal record with the selected model’s header route is supported.');
 const h=view(b),w=k=>h.getUint32(k,true);
 if(String.fromCharCode(...b.subarray(0,4))!=='CCP1'||w(4)!==1||w(8)!==p.edition||
    w(12)!==romSize||w(16)!==body)throw makeError('Wrong native checkpoint format or model.');
 if(w(24)!==0)throw makeError('Live overlays are not eligible for this inspection.');
 const count=w(20);
 if(count>romSize/sectorSize||full+count*entry+4!==b.length)throw makeError('Checkpoint length mismatch.');
 if(hex(b.subarray(28,60))!==firmwareHash)throw makeError('Checkpoint firmware identity mismatch.');
 if(w(b.length-4)!==crc32(b,b.length-4))throw makeError('Checkpoint CRC mismatch.');
 if(hex(new Uint8Array(await crypto.subtle.digest('SHA-256',r)))!==firmwareHash)
   throw makeError('Actual firmware hash mismatch.');
 let candidate;
 try{
  candidate=await createNormalColorCore(model,r);
  candidate.restore(b);
  if(candidate.restoredLegacy())throw makeError('Legacy restore is not eligible.');
 }catch(error){throw new Error('Color meal preflight: native restore rejected.',{cause:error});}
 finally{candidate?.free();}
 // 2 KiB slots are aligned; every slot falls wholly within one 8 KiB
 // bank. Native restore above also validates committed entries and ordering.
 const off=p.base+slot*slotSize, sector=off-(off%sectorSize);
 let material=r.subarray(off,off+slotSize),source='original-firmware';
 for(let i=0;i<count;i++){
  const at=full+i*entry;
  if(w(at)===sector){
   const start=at+4+off-sector;
   material=b.subarray(start,start+slotSize);source='committed-checkpoint-sector';break;
  }
 }
 const status=material.every(x=>x===0xff)?'erased':
  String.fromCharCode(...material.subarray(0,6))==='TAMAGO'?'record-marker-present':'non-erased';
 return Object.freeze({stamp:fixtureMode==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',scope:'read-only meal-slot preflight',model,slot,
  slotBytes:slotSize,status,source,container:parsed.container,recordBytes:parsed.recordLength,nativeRestoreAccepted:true,compatibilityVerified:false,stockVerified:false,acceptedByGuest:false,installed:false,unlocks:false});
}
