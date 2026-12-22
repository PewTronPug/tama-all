// Original Pix private observation; no camera media input, shutter injection, or optical certification.
import {nativeByteLength} from './native-byte-length.mjs';
import {createPixVirtualCamera} from '../tests/pix/pix-virtual-camera.mjs';
const PIN='295323665fd507b1b834a569a63813d54c21fa745275951936fc1ac1278b0564';
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
const h=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const labels=['idle','photo','scan','cancel'];
let nonce=0;
function generatedBoot(){
 const b=new Uint8Array(0x800000),d=new DataView(b.buffer);
 b.set(new TextEncoder().encode('SNC7320'));
 for(const [off,x] of [[0x1f8,0x5a5a0033],[0x10,0x10001000],[0x14,0x100],[0x1000,0x20005000],[0x1004,0x21]])d.setUint32(off,x,true);
 // Original native Thumb executes MOVS, ADDS, B in a generated loop; no camera stimulus.
 for(const [off,x] of [[0x1020,0x2000],[0x1022,0x3001],[0x1024,0xe7fd]])d.setUint16(off,x,true);
 return b;
}
function copyPlan(plan,generated){
 if(!Array.isArray(plan)||plan.length!==4)throw Error('Expected idle, photo, scan, cancel windows.');
 const seen=new Set(),out=[];
 for(let i=0;i<4;i++){
  const r=plan[i];
  if(r?.label!==labels[i]||!Array.isArray(r?.masks)||r.masks.length<1||r.masks.length>100||
     !r.masks.every(m=>Number.isInteger(m)&&m>=0&&m<=7)||r.masks.at(-1)!==0||
     (i>0&&!r.masks.some(Boolean))||(generated?r.frameSha256!==null:!h(r.frameSha256))||
     (!generated&&seen.has(r.frameSha256)&&!(i===3&&r.frameSha256===out[0].frameSha256)))throw Error('Invalid distinct native window or released-button plan.');
  seen.add(r.frameSha256);out.push({label:r.label,masks:[...r.masks],frameSha256:r.frameSha256});
 }
 return out;
}
export async function observeOriginalPixWindows({binary,firmware,firmwareSha256,revision,authorized,plan,signal,generated=false}={}){
 const size=nativeByteLength(binary);
 if(authorized!==true||size<=0||size>8*1024*1024||typeof generated!=='boolean'||
    (generated?(firmware!==undefined||firmwareSha256!==undefined):(nativeByteLength(firmware)!==8*1024*1024||!h(firmwareSha256)||typeof revision!=='string'||!revision.trim()||revision.length>120)))
  throw Error('Require bounded native Pix engine and exact authorized local original Pix firmware, or generated-only mode.');
 const windows=copyPlan(plan,generated),rawBin=new Uint8Array(binary),rom=generated?generatedBoot():new Uint8Array(firmware);
 const live=()=>{if(signal?.aborted)throw Error('Original Pix observation canceled.');};
 const guests=[];
 try{
  live();const engine=await sha(rawBin);live();const identity=await sha(rom);live();
  if(engine!==PIN||!generated&&identity!==firmwareSha256)throw Error('Original Pix executable or firmware pin mismatch.');
  if(!generated){const fixture=generatedBoot();try{if(identity===await sha(fixture))throw Error('Generated firmware cannot stand in for stock.');}finally{fixture.fill(0);}live();}
  for(let i=0;i<2;i++){
   const m=await import('../tests/pix/pkg/pocketpet_wasm.js?opticalObserver='+nonce++);live();
   await m.default({module_or_path:rawBin});live();
   const core=new m.BrowserCore(),g={core,camera:null,raw:null};guests.push(g);
   core.load(14,rom,0,false);g.raw=m.pixCameraExports();g.raw.pix_take_rtc_wake_edge();g.camera=createPixVirtualCamera(g.raw,{photoCodec:true});
  }
  const [a,b]=guests,results=[];
  for(const p of windows){
   const s=a.core.execution_cycles(),n=new Set(),audio=[[],[]];let dma0=b.camera.captureDiagnostics().transfers;
   for(const mask of p.masks){
    live();
    for(const [i,g] of guests.entries()){
     g.core.input(mask,0);g.camera.tick(g.core,5000,v=>audio[i].push(v));
     if(g.raw.pix_take_rtc_wake_edge())throw Error('Unplanned native RTC wake in optical window.');
    }
    const d=b.camera.captureDiagnostics();n.add([d.captureRunning,d.sourceBusy,d.outputBusy,d.dmaReady,d.lastDmaCompleted].join(':'));
   }
   const ca=a.core.execution_cycles(),cb=b.core.execution_cycles();
   if(ca!==cb||ca<=s||audio[0].join(',')!==audio[1].join(','))throw Error('Native Pix cycle/audio parity failed.');
   const arrays=guests.flatMap(g=>[g.core.save(),g.core.frame({composeCameraGuide:true})]);
   try{
    const [sa,fa,sb,fb]=await Promise.all(arrays.map(sha));live();
    if(sa!==sb||fa!==fb||!generated&&fb!==p.frameSha256)throw Error('Native Pix full-save/LCD parity or reviewed cue missing.');
   }finally{arrays.forEach(x=>x.fill(0));}
   const da=a.camera.captureDiagnostics(),db=b.camera.captureDiagnostics();
   if(JSON.stringify(da)!==JSON.stringify(db))throw Error('Original Pix camera diagnostic parity failed.');
   results.push({window:generated?'generated-'+p.label:p.label,cycleDelta:String(ca-s),samples:p.masks.length,
    dmaCompleted:db.transfers-dma0,uniqueCaptureStates:n.size,stateFrameAudioExact:true});
  }
  live();return {model:'pix',generated,windows:results,opticalScanStateConfirmed:false,stockScanVerified:false,unlocks:false};
 }finally{for(const g of guests){g.camera?.close();g.core.free();}rom.fill(0);rawBin.fill(0);}
}
