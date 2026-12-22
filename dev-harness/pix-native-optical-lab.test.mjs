import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderOriginalPixFrame,presentOriginalPixCode,exerciseOriginalPixOptical,
 exercisePixPartyOptical,exercisePixPartyPlaydate} from './pix-native-optical-lab.mjs';
const sha=n=>n.repeat(64), hash=b=>createHash('sha256').update(b).digest('hex');
test('whole centered square becomes original Pix RGB565; this is not scanner evidence',()=>{
 const rgba=new Uint8Array(16*16*4);for(let i=0;i<rgba.length;i+=4)rgba.set([255,0,0,255],i);
 const image=renderOriginalPixFrame({rgba,side:16});
 assert.equal(image.length,192*144);assert.equal(image[0],65535);
 assert.equal(image[12*192+36],0xf800);assert.equal(image[131*192+155],0xf800);assert.equal(image[132*192+155],65535);
 assert.throws(()=>renderOriginalPixFrame({rgba,side:12}),/square/);
 return assert.rejects(presentOriginalPixCode({identity:{model:'pixparty',modelId:15}}),/Original Pix camera/);
});
for(const [model,action,run] of [['pix','optical-reward',exerciseOriginalPixOptical],
 ['pixparty','optical-reward',exercisePixPartyOptical],['pixparty','party-playdate',exercisePixPartyPlaydate]]){
 test('generated '+model+' '+action+' evidence stays separate and never unlocks',async()=>{
  for(const mode of ['ok','cross-camera','direction','dma-only','cold','rollback','cancel']){
   // Deliberately generated opaque acceptance artifact. The actual original
   // frame path independently uses a decoded PNG in the Chromium test.
   const image=new Uint8Array(24);image.set([137,80,78,71,13,10,26,10]);
   const source={},cold={},restored={},ctl=new AbortController();let disposed=[];
   const fixture={schema:'pix-optical-native-v1',model,modelId:model==='pix'?14:15,action,
    firmwareSha256:sha('1'),codeSha256:hash(image),sourceReference:'generated only',revision:'generated',
    nativeMenu:'generated persistent menu',nativeEntry:'generated',senderFirmwareSha256:sha('8'),senderRevision:'generated sender'};
   const input=model==='pix'?'original-pix-native-camera':'independent-pixparty-native-camera';
   const capture={...fixture,schema:model==='pix'?'pix-optical-review-v1':'pixparty-optical-review-v1',input:
    mode==='cross-camera'?(model==='pix'?'independent-pixparty-native-camera':'original-pix-native-camera'):input,
    host:'pixparty',sender:mode==='direction'?'pixparty':'pix',senderMenu:'playdate-tama-code',hardwareReference:'generated only'};
   const first=Uint8Array.of(1),after=Uint8Array.of(2);
   const job=run({fixture,capture,receiver:source,pngBytes:image,signal:ctl.signal,identify:()=>fixture,
    observe:(_,phase)=>({menu:fixture.nativeMenu,entry:fixture.nativeEntry,
     count:phase==='before'||phase==='rolled-back'||mode==='cold'&&phase==='cold-reload'?0:1,nativeReceipt:mode!=='dma-only',visitorShown:true}),
    checkpoint:(g,phase)=>{let reads=0;return {model,firmwareSha256:fixture.firmwareSha256,get bytes(){assert.equal(++reads,1,'single exact native buffer admission');return phase==='displaced'?after:first;}};},
    present:()=>({route:input,codeSha256:fixture.codeSha256}),reopen:()=>cold,
    rollback:()=>{if(mode==='cancel')ctl.abort();return {guest:restored,appliedSha256:hash(first),
     retainedDisplacedSha256:mode==='rollback'?sha('7'):hash(after)};},dispose:gs=>{disposed=gs;}});
   if(mode==='ok'||mode==='direction'&&action!=='party-playdate'){
    const out=await job;assert(!out.opticalScanStateConfirmed&&!out.guestVerified&&!out.unlocks);assert.equal(disposed.length,3);
   }else{
    await assert.rejects(job);assert(disposed.includes(source));if(mode==='cancel')assert(disposed.includes(restored));
   }
  }
 });
}
