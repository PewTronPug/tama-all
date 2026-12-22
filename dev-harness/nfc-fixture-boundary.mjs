// Dev-harness fixture admission only. Do not reuse in regular legacy imports.
import {createFouruClockCore,isFouruClockCheckpoint} from '../fouru-clock-core.mjs';
import {createNormalColorCore,isNormalColorCheckpoint} from '../color-normal-runtime.mjs';
const ROM_BYTES=0x800000, MAX_FIXTURE=0x1000000;
const HEX=/^[a-f0-9]{64}$/;
const signature=(bytes,at,tag)=>[...tag].every((c,i)=>bytes[at+i]===c.charCodeAt(0));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const sha256=async bytes=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));

// This shape gate mirrors only documented envelope fields. Native restore
// remains authoritative for exact body layout, CRC and native invariants.
function fixtureDigest(model,bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length>MAX_FIXTURE)throw new TypeError('Invalid checkpoint fixture size.');
 const u=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=p=>u.getUint32(p,true);
 if(model==='fouru'){
  // stock_wasm_v2.c: 32-byte header; nested format in flash_full.c.
  if(bytes.length<32||!isFouruClockCheckpoint(bytes)||w(4)!==0x26093502||w(16)!==3||w(20)||w(24)||w(28))
   throw new TypeError('Expected a 4U full 4UQ1 checkpoint.');
  const start=32+w(8), span=w(12);
  if(!w(8)||start>bytes.length||span<84||start+span+4!==bytes.length||!signature(bytes,start,'4UF4'))
   throw new TypeError('Truncated or unsupported 4UQ1 envelope.');
  return hex(bytes.subarray(start+16,start+48));
 }
 // normal-color 4U+ phone-core.c: 60-byte header, 8192-byte flash sectors.
 if(bytes.length<60||!isNormalColorCheckpoint(bytes)||w(4)!==1||w(8)!==14||w(12)!==ROM_BYTES)
  throw new TypeError('Expected a 4U+ full CCP1 checkpoint.');
 const body=w(16), diff=w(20), live=w(24);
 if(!body||diff>1024||live>8||60+body+(diff+live)*8196+4!==bytes.length)
  throw new TypeError('Truncated or unsupported CCP1 envelope.');
 return hex(bytes.subarray(28,60));
}

export async function admitNfcCheckpointFixture({expectedModel,approvedIdentity,firmware,checkpoint,fixtureMode,authorized=false}={}){
 if(expectedModel!=='fouru'&&expectedModel!=='fouruplus')throw new TypeError('Select 4U or 4U+ explicitly.');
 if(!['synthetic','authorized-stock-diagnostic'].includes(fixtureMode)||fixtureMode==='authorized-stock-diagnostic'&&!authorized)throw new TypeError('Explicit synthetic mode or authorized disposable stock fixture required.');
 if(!approvedIdentity||approvedIdentity.model!==expectedModel||typeof approvedIdentity.sha256!=='string'||!HEX.test(approvedIdentity.sha256))
  throw new TypeError('An explicitly approved model and exact firmware SHA-256 are required.');
 if(!(firmware instanceof Uint8Array)||firmware.byteLength!==ROM_BYTES)throw new TypeError('Expected an exact 8 MiB firmware image.');
 const expectedHash=approvedIdentity.sha256;
 if(fixtureDigest(expectedModel,checkpoint)!==expectedHash)throw new TypeError('Checkpoint firmware identity does not match.');
 // Snapshot all user input before the async digest/native load.
 const image=new Uint8Array(firmware),state=new Uint8Array(checkpoint);
 if(await sha256(image)!==expectedHash)throw new TypeError('Selected firmware SHA-256 does not match.');
 let core;
 try{
  core=expectedModel==='fouru'?await createFouruClockCore(image):await createNormalColorCore(expectedModel,image);
  core.restore(state);
  if(expectedModel==='fouru'?!core.restoredFullClock():core.restoredLegacy())
   throw Error('Native restore did not admit a full fixture.');
 }catch(error){throw new Error('Native checkpoint fixture rejected.',{cause:error});}
 finally{core?.free();}
 return Object.freeze({model:expectedModel,sha256:expectedHash,format:expectedModel==='fouru'?'4UQ1':'CCP1',nativeRestoreAccepted:true,stockVerified:false,unlocks:false,stamp:fixtureMode==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED'});
}

// Deliberately malformed generated memory, not a firmware dump or game boot.
// Exactly the shipped native restore path must reject these beyond JS framing.
export async function runNfcSyntheticDiagnostics(){
 const stamp='SYNTHETIC TEST ONLY',firmware=new Uint8Array(ROM_BYTES);
 new DataView(firmware.buffer).setUint32(0x400000,0x02000200,true);
 const hash=await sha256(firmware),digest=Uint8Array.from(hash.match(/../g),b=>parseInt(b,16));
 const make=model=>{const four=model==='fouru',b=new Uint8Array(four?121:65),view=new DataView(b.buffer),w=(p,n)=>view.setUint32(p,n,true);b.set(new TextEncoder().encode(four?'4UQ1':'CCP1'));
  if(four){w(4,0x26093502);w(8,1);w(12,84);w(16,3);b.set(new TextEncoder().encode('4UF4'),33);b.set(digest,49);}else{w(4,1);w(8,14);w(12,ROM_BYTES);w(16,1);b.set(digest,28);}return b;};
 const receipts=[];
 for(const model of ['fouru','fouruplus']){
  const other=model==='fouru'?'fouruplus':'fouru',opts={expectedModel:model,approvedIdentity:{model,sha256:hash},firmware,checkpoint:make(model),fixtureMode:'synthetic'};
  const checks=[];for(const [check,request,expected] of [['wrong model',{...opts,approvedIdentity:{model:other,sha256:hash}},/approved model/],['other family envelope',{...opts,checkpoint:make(other)},/full/],['raw legacy refusal',{...opts,checkpoint:new Uint8Array(ROM_BYTES)},/full/],['truncation',{...opts,checkpoint:opts.checkpoint.slice(0,-1)},/Truncated/],['wrong hash',{...opts,approvedIdentity:{model,sha256:'ff'.repeat(32)}},/identity/],['real native restore rejects fabricated body',opts,/Native checkpoint fixture rejected/]]){
   let passed=false;try{await admitNfcCheckpointFixture(request)}catch(e){passed=expected.test(e.message)&&(check!=='real native restore rejects fabricated body'||/4U checkpoint rejected|Color save rejected/.test(e.cause?.message??''));}checks.push({stamp,check,passed});}
  receipts.push({stamp,model,unlocks:false,passed:checks.every(x=>x.passed),checks});
 }
 return receipts;
}
