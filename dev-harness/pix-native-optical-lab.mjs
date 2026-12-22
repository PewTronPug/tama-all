// Opt-in disposable test harness only. Never decode, generate or certify a
// retail Tama Code, and never grant scan state on a camera/DMA result.
import {runArchivedPixDmaWasmFixture} from './pix-dma-wasm-runner.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const models=Object.freeze({pix:14,pixparty:15});
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const label=x=>typeof x==='string'&&Boolean(x.trim())&&x.length<=120;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const png=(b)=>nativeByteLength(b)>=24&&nativeByteLength(b)<=4*1024*1024&&
 [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);

export function renderOriginalPixFrame({rgba,side}={}){
 if(!(rgba instanceof Uint8Array||rgba instanceof Uint8ClampedArray)||!Number.isInteger(side)||side<16||side>2048||
    rgba.length!==side*side*4)throw Error('Require a bounded square PNG raster, not Tama Code bytes.');
 const w=192,h=144,s=120,frame=new Uint16Array(w*h);frame.fill(65535);
 const left=(w-s)/2,top=(h-s)/2;
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const i=(Math.floor(y*side/s)*side+Math.floor(x*side/s))*4;
    // Composite transparent source onto white without changing encoded geometry.
    const a=rgba[i+3],rgb=[rgba[i],rgba[i+1],rgba[i+2]].map(v=>Math.round((v*a+255*(255-a))/255));
    frame[(top+y)*w+left+x]=((rgb[0]>>3)<<11)|((rgb[1]>>2)<<5)|(rgb[2]>>3);
 }
 return frame;
}

async function decodePng(bytes){
 if(typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function')throw Error('A local browser PNG decoder is required.');
 const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
 try{
   const side=image.width;
   if(side!==image.height||side<16||side>2048)throw Error('Retain the complete original square code raster and its quiet zone.');
   const canvas=new OffscreenCanvas(side,side),ctx=canvas.getContext('2d',{willReadFrequently:true});
   if(!ctx)throw Error('Local browser PNG decoder unavailable.');
   ctx.drawImage(image,0,0);
   return {side,rgba:ctx.getImageData(0,0,side,side).data};
 }finally{image.close();}
}

export async function presentOriginalPixCode({camera,identity,fixture,pngBytes,dmaWasm,scanner,owns=()=>false,observeScan,signal}={}){
 const frameMethod=camera?.setFrame;
 if(!identity||identity.model!=='pix'||identity.modelId!==14||fixture?.model!=='pix'||identity.firmwareSha256!==fixture.firmwareSha256||
    !hash(fixture.firmwareSha256)||!hash(fixture.codeSha256)||!png(pngBytes)||typeof frameMethod!=='function'||
    typeof observeScan!=='function'||scanner?.model!=='pix'||scanner?.firmwareSha256!==fixture.firmwareSha256||
    scanner?.nativeMode!=='tama-code-camera'||scanner?.independentlyObserved!==true)
   throw Error('Original Pix camera requires exact reviewed disposable scanner readiness and code.');
 const bytes=new Uint8Array(pngBytes);
 const expectedCode=fixture.codeSha256, setFrame=frame=>frameMethod.call(camera,frame);
 const view=new DataView(bytes.buffer);
 const w=view.getUint32(16),h=view.getUint32(20);
 if(!w||w!==h||w<16||w>2048||bytes[12]!==73||bytes[13]!==72||bytes[14]!==68||bytes[15]!==82)
   throw Error('Refuse oversized or malformed original code raster before image decoding.');
 const current=()=>{if(signal?.aborted||!owns())throw Error('The isolated Pix scanner selection changed or was canceled.');};
 current();
 const [source,dma]=await Promise.all([digest(bytes),runArchivedPixDmaWasmFixture(dmaWasm)]);current();
 if(source!==expectedCode||!dma.passed)throw Error('Original code or archived DMA fixture identity mismatch.');
 const frame=renderOriginalPixFrame(await decodePng(bytes));current();
 try{await setFrame(frame);current();await observeScan();current();}
 finally{await setFrame(null);}
 return Object.freeze({route:'original-pix-native-camera',codeSha256:expectedCode,cameraFramePresented:true,opticalScanStateConfirmed:false,guestVerified:false,unlocks:false});
}

async function exercise(model,action,{fixture,pngBytes,capture,receiver,signal,identify,observe,checkpoint,
  present,reopen,rollback,dispose}={}){
 const guests=new Set(receiver?[receiver]:[]);
 const guard=()=>{if(signal?.aborted)throw Error('Native optical run canceled; discard disposable state.');};
 const call=async(fn,...args)=>{guard();const result=await fn(...args);guard();return result;};
 const allocate=async(fn,...args)=>{
   guard();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
   if(!guest||guests.has(guest))throw Error('Cold reload and rollback each require fresh native optical guests.');
   guests.add(guest);guard();return result;
 };
 try{
   guard();const f=fixture&&{...fixture},c=capture&&{...capture};
   if(!f||f.schema!=='pix-optical-native-v1'||f.model!==model||f.modelId!==models[model]||f.action!==action||
      !hash(f.firmwareSha256)||!hash(f.codeSha256)||!label(f.revision)||!label(f.sourceReference)||
      !label(f.nativeMenu)||!label(f.nativeEntry)||!png(pngBytes))throw Error('Exact model-specific original optical fixture required.');
   if(!c||c.schema!==(model==='pix'?'pix-optical-review-v1':'pixparty-optical-review-v1')||c.model!==model||
      c.modelId!==models[model]||c.action!==action||c.firmwareSha256!==f.firmwareSha256||c.revision!==f.revision||
      c.codeSha256!==f.codeSha256||c.sourceReference!==f.sourceReference||
      c.input!==(model==='pix'?'original-pix-native-camera':'independent-pixparty-native-camera')||
      action==='party-playdate'&&(c.host!=='pixparty'||c.sender!=='pix'||c.senderMenu!=='playdate-tama-code'||
        !hash(f.senderFirmwareSha256)||c.senderFirmwareSha256!==f.senderFirmwareSha256||!label(f.senderRevision)||c.senderRevision!==f.senderRevision)||
      typeof c.hardwareReference!=='string'||!c.hardwareReference.trim())
     throw Error('Require matching independent native optical evidence; no borrowed Pix DMA/Pix Party route.');
   const pngCopy=new Uint8Array(pngBytes);
   if(await digest(pngCopy)!==f.codeSha256)throw Error('Original Tama Code image fingerprint mismatch.');
   guard();
   if(!receiver||![identify,observe,checkpoint,present,reopen,rollback,dispose].every(fn=>typeof fn==='function'))
     throw Error('Real native optical adapter and disposable callbacks required.');
   async function identity(guest){
     const q=await call(identify,guest);
     if(q?.model!==model||q.modelId!==models[model]||q.firmwareSha256!==f.firmwareSha256||q.revision!==f.revision)
       throw Error('Wrong exact optical guest edition or firmware revision.');
   }
   async function evidence(guest,phase,count){
     const e=await call(observe,guest,phase);
     if(e?.menu!==f.nativeMenu||e.entry!==f.nativeEntry||e.count!==count||
        phase==='received'&&(e.nativeReceipt!==true||action==='party-playdate'&&e.visitorShown!==true))
       throw Error('Expected native optical receipt and named menu evidence, not DMA/camera state.');
   }
   async function state(guest,phase){
     const cp=await call(checkpoint,guest,phase),raw=cp?.bytes,n=nativeByteLength(raw);
     if(cp?.model!==model||cp.firmwareSha256!==f.firmwareSha256||n<1||
        n>32*1024*1024)throw Error('Require scoped native disposable checkpoint.');
     const bytes=new Uint8Array(raw),sha256=await digest(bytes);guard();return {bytes,sha256};
   }
   await identity(receiver);await evidence(receiver,'before',0);
   const baseline=await state(receiver,'baseline'),before=baseline.sha256;
   const presented=await call(present,{receiver,pngBytes:pngCopy,fixture:Object.freeze(f),capture:Object.freeze(c)});
   if(presented?.route!==c.input||presented.codeSha256!==f.codeSha256)
     throw Error('Wrong native optical input path or code image identity.');
   await evidence(receiver,'received',1);
   const cold=await allocate(reopen,receiver);
   await identity(cold);await evidence(cold,'cold-reload',1);
   const displaced=await state(cold,'displaced'),after=displaced.sha256;
   if(after===before)throw Error('Require a distinct native displaced checkpoint.');
   const recovery=await allocate(rollback,{baseline,displaced,cold});
   if(recovery.appliedSha256!==before||recovery.retainedDisplacedSha256!==after)
     throw Error('Restore exact native baseline and retain displaced checkpoint.');
   await identity(recovery.guest);await evidence(recovery.guest,'rolled-back',0);
   if((await state(recovery.guest,'rolled-back')).sha256!==before)throw Error('Fresh native rollback checkpoint does not match exactly.');
   return Object.freeze({model,action,opticalScanStateConfirmed:false,guestVerified:false,unlocks:false,
       status:'REQUIRES INDEPENDENT RETAIL REVIEW'});
 }finally{if(typeof dispose==='function')await dispose([...guests]);}
}

export const exerciseOriginalPixOptical=options=>exercise('pix','optical-reward',options);
export const exercisePixPartyOptical=options=>exercise('pixparty','optical-reward',options);
// Single measured native direction: Party host scans original Pix PLAYDATE code.
export const exercisePixPartyPlaydate=options=>exercise('pixparty','party-playdate',options);
