import {nativeByteLength} from './native-byte-length.mjs';
export const MEETS_GENERATED_CPU_RADIO_PIN='1666fe3a5c2ce4f660300bc551fa0bbf6c608eb31878ff416805a6cfdc9e4ec1';
const expected=[
 [416,2440,13,4056,24,1,28,1,6880,24,536872608,162,1,1,1,0],
 [416,2440,13,4056,24,1,28,1,6880,24,536872608,163,1,1,1,0],
 [416,2440,13,4056,24,1,14,1,29672,12,536872224,0,0,1,0,0],
 [416,2440,13,0,0,0,0,0,0,0,0,0,0,1,0,0]
];
export async function proveGeneratedMeetsCpuRadio(input){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','model','fault'].includes(k))||!['binary','model'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated Meets CPU app-radio only.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated data values only.');
 const {binary,model,fault='none'}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value])),idx=['none','corrupt','truncate','cancel'].indexOf(fault);
 if(model!=='on'||idx<0||nativeByteLength(binary)<1||nativeByteLength(binary)>128*1024)throw Error('Fixed generated Meets model / fault / radio software only.');
 const bytes=new Uint8Array(binary);
 try{
  if(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')!==MEETS_GENERATED_CPU_RADIO_PIN)throw Error('Generated CPU app-radio pin mismatch.');
  const mod=await WebAssembly.compile(bytes);if(WebAssembly.Module.imports(mod).length)throw Error('Unexpected native radio imports.');
  const {exports:e}=await WebAssembly.instantiate(mod);
  try{
   e._initialize();
   if(e.meets_cpu_radio_prove(idx)!==idx+1)throw Error('Native CPU app-radio proof failed.');
   const w=Array.from(new Uint32Array(e.memory.buffer,e.meets_cpu_radio_result(),16));
   if(w.some((x,i)=>x!==expected[idx][i])||e.meets_cpu_radio_prove(4)!==0)throw Error('Native radio witness/invalid probe mismatch.');
   return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,fault,actualGuestCpu:true,nativeModeledAppRadioSpi:true,diagnosticAccepted:idx===0,baselineCycles:w[0],partialUploadCycles:w[1],partialUploadBytes:w[2],completeUploadCycles:w[3],nativePhoneCallbackBytes:w[4],nativePhoneCallbacks:w[5],pendingIncomingBytes:w[6],capacityRefusal:!!w[7],terminalOrWaitCycles:w[8],nativeGuestPayloadBytes:w[9],pc:w[10],designatedNativeSramByte:w[11],freshDetachedNativeExact:!!w[12],rollbackExact:!!w[13],displacedRetained:!!w[14],nativeToyUartBytes:w[15],activeRadioStateRestored:false,stockVerified:false,stationVerified:false,unlocks:false});
  }finally{new Uint8Array(e.memory.buffer).fill(0);}
 }finally{bytes.fill(0);}
}
