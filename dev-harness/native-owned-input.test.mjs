import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDisposableNfcPane} from './nfc-pane-browser.mjs';
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs';
import {openColorIrDisposable} from './color-ir-browser-runtime.mjs';
import {openSmartGeneratedCard} from './smart-card-browser-runtime.mjs';
import {openDisposableTamaGoFigure} from './t7-figure-browser-runtime.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const asset=name=>readFile(new URL('./'+name,import.meta.url)); // Deliberately a Buffer.
const str='1'.repeat(64);
function scope(model,length,offset,vector){
 const firmware=Buffer.alloc(length),v=new DataView(firmware.buffer);
 if(model==='tamago')v.setUint16(offset,vector,true);else v.setUint32(offset,vector,true);
 return {firmware,review:{model,firmwareSha256:sha(firmware),traceSha256:str},disposableConsent:true};
}
async function afterRealDigest(length,start,mutate){
 const props=Object.getOwnPropertyDescriptor(globalThis,'crypto'), real=globalThis.crypto;
 let release,signal;
 const pause=new Promise(r=>{release=r;}), seen=new Promise(r=>{signal=r;});
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{async digest(a,v){
   const result=await real.subtle.digest(a,v);
   if(v.byteLength===length){signal();await pause;}
   return result;
 }}}});
 try{
   const op=start();
   await Promise.race([seen,op.then(()=>{throw Error('Operation did not cross the intended digest');})]);
   mutate();
   release();
   return await op;
 }finally{release();Object.defineProperty(globalThis,'crypto',props);}
}
test('each exact 4U/4U+ native constructor owns Buffer bytes across digest; native restore failure closes only its pane',async()=>{
 for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
   const args=scope(model,0x800000,0x400000,0x02000200),binary=await asset(model+'-pn512-native-disposable.wasm');
   const pane=await afterRealDigest(binary.length,()=>openDisposableNfcPane({...args,binary,review:{...args.review,format}}),()=>{
     binary[0]^=1;args.firmware.fill(0xAA,0x400000,0x400004);
   });
   try{
     assert.equal(pane.format,format);
     assert.throws(()=>pane.restore(new TextEncoder().encode(format==='CCP1'?'4UQ1':'CCP1')),/same-format/);
     assert.equal(pane.state(),'detached');
     assert.throws(()=>pane.restore(new TextEncoder().encode(format)),/native pane rejected/i);
     assert.throws(()=>pane.begin(),/discarded/);
   }finally{pane.free();}
 }
});
test('Color IR exact P’s and iD L checkpoint decline cannot be followed by native attachment',async()=>{
 for(const model of ['ps','idl']){
   const args=scope(model,0x800000,0x400000,0x02000400),binary=await asset('color-ir-native-disposable.wasm');
   const guest=await afterRealDigest(binary.length,()=>openColorIrDisposable({...args,binary}),()=>{binary[0]^=1;});
   try{
     assert.throws(()=>guest.restore(Uint8Array.of(67,67,80,49)),/discard guest/);
     assert.throws(()=>guest.attach(model==='ps'?{modeFlag:256}:{contextPointer:256}),/discarded/);
   }finally{guest.free();}
 }
});
test('Plus Color cannot schedule after caller-provided pulse data disposed the native pane',async()=>{
 const args=scope('pluscolor',0x400000,0,0x00c00400),binary=await asset('plus-color-gpio-native-disposable.wasm');
 const g=await afterRealDigest(binary.length,()=>openDisposablePlusGpio({...args,binary}),()=>{binary[0]^=1;});
 assert.throws(()=>g.schedule([{get at(){g.free();return 2n;},high:false},{at:4n,high:true}]),/discarded/);
});
test('Smart native runtime cannot compile mutated caller Buffer after its digest',async()=>{
 const binary=await asset('smart-card-native-disposable.wasm');
 const g=await afterRealDigest(binary.length,()=>openSmartGeneratedCard({binary,syntheticConsent:true}),()=>{binary[0]^=1;});
 try{assert.equal(g.probe().nativeCycles,0n);}finally{g.free();}
});
test('Tama-Go exact native restore owns Buffer body and media across digest',async()=>{
 const args=scope('tamago',655360,0x3ffc,0x4000),binary=await asset('t7-figure-native-disposable.wasm'),media=Buffer.from([7,9]);
 const review={...args.review,figureSha256:sha(media),figureType:1,captureSha256:str};
 const setup=()=>openDisposableTamaGoFigure({...args,binary,review});
 const a=await setup(),b=await afterRealDigest(binary.length,setup,()=>{binary[0]^=1;});
 try{
   const baseline=await a.capture(),cp=Buffer.from(baseline);
   await afterRealDigest(cp.length-36,()=>b.restore(cp),()=>{cp[36+4098]=0;});
   assert.deepEqual(await b.capture(),baseline);
   assert(await afterRealDigest(media.length,()=>b.insert(media,b.revision()),()=>{media[0]^=1;}));
   assert(b.eject(b.revision()));
   assert.deepEqual(await b.capture(),baseline);
 }finally{a.free();b.free();}
});

test('shadowed lengths cannot smuggle invalid geometry into digest or native initialization',async()=>{
 const props=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 let digests=0;
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{async digest(){
   digests++;throw Error('unexpected digest');
 }}}});
 const shadow=(value,length)=>Object.defineProperty(value,'length',{value:length});
 const tiny=(length)=>shadow(new Uint8Array(8),length);
 const huge=shadow(new Uint8Array(2*1024*1024+1),1);
 const nfc=(model,format)=>{
   const args=scope(model,0x800000,0x400000,0x02000200);
   return {...args,review:{...args.review,format},binary:new Uint8Array([0])};
 };
 const plus={...scope('pluscolor',0x400000,0,0x00c00400),binary:new Uint8Array([0])};
 const t7=scope('tamago',655360,0x3ffc,0x4000);
 const tama={...t7,review:{...t7.review,figureSha256:str,figureType:1,captureSha256:str},binary:new Uint8Array([0])};
 try {
   for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
     const args=nfc(model,format);
     await assert.rejects(openDisposableNfcPane({...args,firmware:tiny(0x800000)}),/own checkpoint family/);
     await assert.rejects(openDisposableNfcPane({...args,binary:huge}),/own checkpoint family/);
   }
   await assert.rejects(openDisposablePlusGpio({...plus,firmware:tiny(0x400000)}),/4 MiB raw/);
   await assert.rejects(openDisposablePlusGpio({...plus,binary:huge}),/4 MiB raw/);
   await assert.rejects(openSmartGeneratedCard({binary:huge,syntheticConsent:true}),/private generated/);
   await assert.rejects(openDisposableTamaGoFigure({...tama,firmware:tiny(655360)}),/exact reviewed Tama-Go/);
   await assert.rejects(openDisposableTamaGoFigure({...tama,binary:huge}),/exact reviewed Tama-Go/);
   assert.equal(digests,0);
 }finally{Object.defineProperty(globalThis,'crypto',props);}
});
test('exact native backing bytes do not read overridable length properties',async()=>{
 let reads=0;
 class PoisonLength extends Uint8Array {
   get length(){reads++;throw Error('unsafe shadow property access');}
 }
 const bytes=async name=>new PoisonLength(await asset(name));
 for(const [model,format] of [['fouru','4UQ1'],['fouruplus','CCP1']]){
   const args=scope(model,0x800000,0x400000,0x02000200);
   const g=await openDisposableNfcPane({...args,firmware:new PoisonLength(args.firmware),
      binary:await bytes(model+'-pn512-native-disposable.wasm'),review:{...args.review,format}});
   try{assert.equal(g.cycles(),0n);assert.equal(g.format,format);}finally{g.free();}
 }
 const plus=scope('pluscolor',0x400000,0,0x00c00400);
 const g=await openDisposablePlusGpio({...plus,firmware:new PoisonLength(plus.firmware),
   binary:await bytes('plus-color-gpio-native-disposable.wasm')});
 const s=await openSmartGeneratedCard({binary:await bytes('smart-card-native-disposable.wasm'),syntheticConsent:true});
 const t7=scope('tamago',655360,0x3ffc,0x4000);
 const t=await openDisposableTamaGoFigure({...t7,firmware:new PoisonLength(t7.firmware),
   binary:await bytes('t7-figure-native-disposable.wasm'),review:{...t7.review,figureSha256:str,figureType:1,captureSha256:str}});
 try{
   assert.equal(g.cycles(),0n);assert.equal(s.probe().nativeCycles,0n);
   assert((await t.capture()).length>0);assert.equal(reads,0);
 }finally{g.free();s.free();t.free();}
});
