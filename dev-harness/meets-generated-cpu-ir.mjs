import {nativeByteLength} from './native-byte-length.mjs';
export const MEETS_GENERATED_CPU_IR_PIN='cbcb2a70a1abb607a5e62d664a9a12c879f8de9bda53c6f0bd34e2e5d0a4b495';
const expected=[
 [482,24,24,193600,193600,536872020,536872020,24,24,1,1,1],
 [482,24,24,193600,193600,536872020,536872020,24,24,1,1,1],
 [1001,24,24,400816,400816,536872020,536871996,24,23,0,1,0],
 [161,8,8,65208,65208,536871576,536871576,2,2,0,1,0]
];
export async function proveGeneratedMeetsCpuIr(input){
 if(!input||Reflect.ownKeys(input).some(k=>!['binary','model','fault'].includes(k))||!['binary','model'].every(k=>Object.hasOwn(input,k)))throw Error('Fixed generated Meets CPU IR only.');
 const d=Object.getOwnPropertyDescriptors(input);if(Object.values(d).some(x=>!Object.hasOwn(x,'value')))throw Error('Fixed generated data values only.');
 const {binary,model,fault='none'}=Object.fromEntries(Object.entries(d).map(([k,x])=>[k,x.value])),idx=['none','corrupt','truncate','cancel'].indexOf(fault);
 if(model!=='on'||idx<0||nativeByteLength(binary)<1||nativeByteLength(binary)>128*1024)throw Error('Fixed generated Meets model / fault / software only.');
 const bytes=new Uint8Array(binary);
 try{
  if(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')!==MEETS_GENERATED_CPU_IR_PIN)throw Error('Generated CPU IR pin mismatch.');
  const mod=await WebAssembly.compile(bytes);if(WebAssembly.Module.imports(mod).length)throw Error('Unexpected generated native imports.');
  const {exports:e}=await WebAssembly.instantiate(mod);
  try{
   e._initialize();
   if(e.meets_cpu_ir_prove(idx)!==idx+1)throw Error('Native CPU IR proof failed.');
   const w=Array.from(new Uint32Array(e.memory.buffer,e.meets_cpu_ir_result(),12));
   if(w.some((x,i)=>x!==expected[idx][i])||e.meets_cpu_ir_prove(4)!==0)throw Error('Native witness/invalid probe mismatch.');
   return Object.freeze({stamp:'SYNTHETIC TEST ONLY',model,fault,actualGuestCpu:true,nativeToyUart:true,diagnosticAccepted:idx===0,nativeGuestBytes:[w[7],w[8]],nativeTxBytes:[w[1],w[2]],cycles:[w[3],w[4]],pc:[w[5],w[6]],barrierCycles:400,rounds:w[0],freshNativeExact:!!w[9],rollbackExact:!!w[10],displacedRetained:!!w[11],stockVerified:false,stationVerified:false,unlocks:false});
  }finally{new Uint8Array(e.memory.buffer).fill(0);}
 }finally{bytes.fill(0);}
}
