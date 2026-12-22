import {openColorIrDisposable} from './color-ir-browser-runtime.mjs?v=native-companion-owned-2';
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs?v=native-companion-owned-2';
import {openDisposableNfcPane} from './nfc-pane-browser.mjs?v=native-companion-owned-2';
import {openSmartGeneratedCard} from './smart-card-browser-runtime.mjs?v=native-companion-owned-2';
import {openDisposableTamaGoFigure} from './t7-figure-browser-runtime.mjs?v=native-companion-owned-2';

const catalog={
 ps:['P’s · IR download','color-ir-native-disposable.wasm','Exact authorized P’s revision and disposable CCP1; original decoded IR capture for one native item, positive native menu, cold reload and rollback. Deco Pierce separate.'],
 'ps-pierce':['P’s · Deco Pierce slot (generated card)','ps-pierce-native-mutable-generated.wasm','Exact authorized P’s region/revision and original identified Deco Pierce pack; measured native select/SIO power/detect, real café or pack menu, cold reload and rollback. IR proof does not satisfy this path.'],
 idl:['iD L · IR download','color-ir-native-disposable.wasm','Exact authorized iD L revision and disposable CCP1; original measured iD L IR download and native menu, cold reload and rollback. No iD photo/movie content.'],
 pluscolor:['Plus Color · IR GPIO','plus-color-gpio-native-disposable.wasm','Exact authorized Plus Color revision and disposable CCP1; independently measured GPIO pulse timing for one original compatible exchange, native receipt/reload and rollback.'],
 fouru:['4U · PN512','fouru-pn512-native-disposable.wasm','Exact authorized 4U revision and matching 4UQ1; scoped original Touch Card interaction capture, native item/event, cold reload and rollback.'],
 fouruplus:['4U+ · PN512','fouruplus-pn512-native-disposable.wasm','Exact authorized 4U+ revision and matching CCP1; independent 4U+ Touch Card interaction capture and native item/event, reload and rollback. Do not reuse 4U evidence.'],
 smart:['Smart · TamaSma card','smart-card-native-disposable.wasm','Exact authorized Smart revision and original card pack/capture; native insertion and active-pet dependency check before replacement, native receipt, cold reload and exact rollback. Smart Station separate.'],
 tamago:['Tama-Go · Gotchi Figure','t7-figure-native-disposable.wasm','Exact authorized Tama-Go revision/T7P1 with original measured figure identity, media and SPI capture; native shop/game, cold reload and exact rollback. Friends excluded.'],
};
export const nativeCandidateChoices=Object.freeze(Object.entries(catalog).map(([id,v])=>Object.freeze({id,label:v[0]})));
const ensure=(ok,step)=>{if(!ok)throw new Error('Native candidate failed: '+step);};
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
async function generated(model,length,offset,vector) {
 const firmware=new Uint8Array(length), view=new DataView(firmware.buffer);
 if(model==='tamago')view.setUint16(offset,vector,true);else view.setUint32(offset,vector,true);
 return {firmware,review:{model,firmwareSha256:await hex(firmware)},disposableConsent:true};
}
const generatedTrace='1'.repeat(64); // Synthetic marker only, never claimed to be a real capture.
async function artifactBytes(response) {
 if(!response.body)throw new Error('Missing native diagnostic artifact body');
 const reader=response.body.getReader(), buffer=new Uint8Array(128*1024);
 let size=0;
 try{
   while(true){
     const {done,value}=await reader.read();
     if(done)return buffer.subarray(0,size);
     if(size+value.length>buffer.length)throw new Error('Native diagnostic artifact exceeds fixed limit');
     buffer.set(value,size);size+=value.length;
   }
 }finally{await reader.cancel();}
}
export async function runNativeCandidate(options) {
 const model=options?.model, mode=options?.mode;
 if(!options||Reflect.ownKeys(options).length!==2||!Object.hasOwn(options,'model')||
  !Object.hasOwn(options,'mode')||mode!=='generated'||typeof model!=='string'||
  !Object.hasOwn(catalog,model)) throw new Error('Only a known generated diagnostic route can execute. No stock fixture is admitted here.');
 const [label,artifact,d2Prerequisite]=catalog[model];
 const response=await fetch(new URL(artifact,import.meta.url),{redirect:'error',mode:'same-origin',credentials:'omit'});
 if(!response.ok)throw new Error('Exact native diagnostic artifact missing: '+artifact);
 const binary=await artifactBytes(response); // Exact artifact pin enforced before native compile.
 const checks=[];
 const expect=(ok,step)=>{ensure(ok,step);checks.push(step);};
 if(model==='ps-pierce'){
   const {runMutablePierceFixture}=await import('./ps-pierce-native-mutable-fixture.mjs');
   const r=await runMutablePierceFixture(binary);
   expect(r.model==='ps'&&r.stamp==='GENERATED NATIVE MUTABLE CARD ONLY'&&!r.guestVerified&&!r.unlocks,'Exact pinned private P’s generated card completed native select/SIO program/erase sequence');
   expect(!r.unlocks,'Separate P’s slot/native CCP1 internal NOR isolation, fault and busy eject guard assertions completed; no unlock');
 }else if(model==='ps'||model==='idl'){
   const g=await openColorIrDisposable({binary,...await generated(model,0x800000,0x400000,0x02000400)});
   try{
     expect(g.cycles()===0n,'Zero guest cycles');
     expect(!g.attach(model==='ps'?{contextPointer:256}:{modeFlag:256}),'Other model’s endpoint refused');
     expect(g.attach(model==='ps'?{modeFlag:256}:{contextPointer:256}),'Native endpoint attached to correct model mode');
     expect(g.state()==='not-armed'&&!g.offer(Uint8Array.of(7))&&g.take().length===0,'No unarmed bytes or invented reply');
     expect(g.detach()&&g.state()==='detached','Native detach clean');
   }finally{g.free();}
 }else if(model==='pluscolor'){
   const params=await generated(model,0x400000,0,0x00c00400);
   const g=await openDisposablePlusGpio({binary,...params,review:{...params.review,traceSha256:generatedTrace}});
   try{
    expect(g.cycles()===0n&&!g.schedule([{at:0n,high:false},{at:4n,high:true}]),'Stale pulse refused at zero cycles');
    expect(g.schedule([{at:2n,high:false},{at:4n,high:true}])&&g.observed()===0,'Native sidecar scheduled two future edges but observed none');
    expect(g.abort()&&g.state()==='discard-required','Cancel requires discard');
   }finally{g.free();}
 }else if(model==='fouru'||model==='fouruplus'){
   const params=await generated(model,0x800000,0x400000,0x02000200),format=model==='fouru'?'4UQ1':'CCP1';
   const g=await openDisposableNfcPane({binary,...params,review:{...params.review,format,traceSha256:generatedTrace}});
   try{
     let refused=false;try{g.restore(new TextEncoder().encode(format==='CCP1'?'4UQ1':'CCP1'));}catch{refused=true;}
     expect(g.cycles()===0n&&g.format===format&&refused,'Exact format; foreign envelope refused at zero guest cycles');
     expect(g.begin()&&g.take()===null&&!g.offer(1,Uint8Array.of(7)),'Modeled UART started with no unsolicited RX or TX');
     expect(g.finish()&&g.begin()&&g.abort()&&!g.begin(),'Finish cleanly; abort prevents reuse');
   }finally{g.free();}
 }else if(model==='smart'){
   const g=await openSmartGeneratedCard({binary,syntheticConsent:true});
   try{
     const p=g.probe();
     expect(p.nativeCycles===0n&&p.cardReads===0&&p.chipSelected&&!p.mounted,'Native selected-bus state on generated bank; no actual card mounted');
     expect(!p.internalNorBusy&&!g.mount(p.revision)&&!g.eject(p.revision),'Internal NOR remains idle and selected bus rejects changes');
   }finally{g.free();}
 }else{
   const params=await generated(model,655360,0x3ffc,0x4000),media=Uint8Array.of(7,9);
   const setup=async()=>openDisposableTamaGoFigure({binary,...params,review:{...params.review,figureSha256:await hex(media),figureType:1,captureSha256:generatedTrace}});
   const g=await setup();
   try{
     const baseline=await g.capture(),rev=g.revision();
     expect(await g.insert(media,rev)&&!await g.insert(media,rev),'Generated figure mounts, stale revision rejected');
     let refused=false;try{await g.capture();}catch{refused=true;}
     expect(refused&&g.eject(g.revision()),'No checkpoint while attached; exact revision eject works');
     const cold=await setup();
     try{const checkpoint=await g.capture();await cold.restore(checkpoint);
       expect(same(baseline,checkpoint)&&same(await cold.capture(),checkpoint),'Byte-identical detached baseline and independent native restore');
     }finally{cold.free();}
   }finally{g.free();}
 }
 return Object.freeze({stamp:'GENERATED NATIVE DIAGNOSTIC ONLY',status:'SOFTWARE TESTED',model:model==='ps-pierce'?'ps':model,routeId:model,
  route:label,runtime:artifact,checks:Object.freeze(checks),d2Prerequisite,
  verifiedInGame:false,stockVerified:false,transferLocksGranted:0,unlocks:false});
}
