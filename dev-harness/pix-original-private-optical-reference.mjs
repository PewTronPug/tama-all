// Optional PRIVATE command-line-only optical parity run. No input source is
// fetched, distributed, decoded, or included; output is a local copy of the
// actual generated guest CPU RAM, not recognition of a retail QR reward.
import {readFile,writeFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {proveOriginalPixGeneratedFullFrame} from './pix-original-generated-cpu-dma.mjs';
const source=process.env.PIX_PRIVATE_REF_RGB565,output=process.env.PIX_PRIVATE_NATIVE_RGB565;
if(process.env.PIX_PRIVATE_REF_APPROVED!=='1'||!source||!output||!isAbsolute(source)||!isAbsolute(output)||source===output)
 throw Error('Explicit local optical-review approval and separate absolute input/output paths required.');
const binary=await readFile(new URL('../tests/pix/pkg/pix_fast_bg.wasm',import.meta.url));
const reference=await readFile(source);
try{
 const {nativeOpticalReference, ...receipt}=await proveOriginalPixGeneratedFullFrame({binary,reference,approvedReference:true,returnNativeReference:true});
 try{await writeFile(output,nativeOpticalReference,{flag:'wx',mode:0o600});console.log(JSON.stringify(receipt,null,2));}
 finally{nativeOpticalReference.fill(0);}
}finally{reference.fill(0);binary.fill(0);}
