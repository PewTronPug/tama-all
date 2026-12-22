import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {exerciseIdPhotoDress,exerciseIdPhotoBackground,exerciseIdMoviePlay} from './id-exclusive-ir-lab.mjs';
const colorWasm=new Uint8Array(readFileSync(new URL('../normal-color/color-core.wasm',import.meta.url)));
const firmware=new Uint8Array(0x800000);new DataView(firmware.buffer).setUint32(0x400000,0x02000400,true);
const hash=b=>createHash('sha256').update(b).digest('hex');
const sha=n=>n.repeat(64);
function jpeg(flag){
 const bytes=new Uint8Array(96),d=new DataView(bytes.buffer);
 bytes.set(new TextEncoder().encode('TAMAGO'));bytes.set([2,3,0,flag],0x4e);
 d.setUint32(0x48,96);d.setUint16(94,bytes.reduce((a,b)=>a+b,0));
 return Uint8Array.of(255,216,255,192,0,11,8,0,1,0,1,1,1,17,0,255,218,0,8,1,1,0,0,63,0,85,255,217,...bytes);
}
for(const [action,run,flag,nativeMenu] of [
 ['photo-dress',exerciseIdPhotoDress,1,'photo-studio-outfit'],
 ['photo-background',exerciseIdPhotoBackground,2,'photo-studio-backdrop'],
 ['movie-play',exerciseIdMoviePlay,null,'cinema-destination']
]){
 test('generated standard iD '+action+' validates only its own format/native evidence and never unlocks',async()=>{
  for(const mode of ['ok','mix','idl','cancel','cold']){
   const target={},loaded={},full={},controller=new AbortController();let disposed=[];
   const download=mode==='mix'?jpeg(flag===1?2:1):flag?jpeg(flag):Uint8Array.of(81,1,2,3);
   const fixture={schema:'id-exclusive-ir-v1',model:mode==='idl'?'idl':'id',variant:'standard-id',profile:'id-ccp1',action,
    sourceLabel:'generated',nativeName:'Evidence item',revision:'generated',firmwareSha256:hash(firmware),downloadSha256:hash(download)};
   const capture={...fixture,schema:'id-exclusive-native-capture-v1',medium:'ir',captureSha256:sha('1'),nativeMenu,
    format:'opaque-measured-movie-trace',playbackCue:'independent generated observation'};
   const job=run({fixture,capture,firmware,colorWasm,download,receiver:target,signal:controller.signal,
    identify:()=>fixture,
    observe:(_,phase)=>({menu:nativeMenu,label:fixture.nativeName,
      count:phase==='before'||phase==='rolled-back'||mode==='cold'&&phase==='cold-reload'?0:1,
      reviewed:true,previewed:true,playbackCue:capture.playbackCue}),
    checkpoint:(_,phase)=>({sha256:sha(phase==='baseline'?'2':'3')}),
    receive:()=>({route:'native-id-ir',action,captureSha256:capture.captureSha256,downloadSha256:fixture.downloadSha256}),
    reopen:()=>loaded,
    rollback:()=>{if(mode==='cancel')controller.abort();return {guest:full,appliedSha256:sha('2'),retainedDisplacedSha256:sha('3')};},
    dispose:xs=>{disposed=xs;}});
   if(mode==='ok'){
     const r=await job;assert.equal(r.action,action);assert.equal(r.documentedContainer,flag!==null);
     assert(!r.guestVerified&&!r.unlocks);assert.equal(disposed.length,3);
   }else{
     await assert.rejects(job);assert(disposed.includes(target));if(mode==='cancel')assert(disposed.includes(full));
   }
  }
 });
}


function genericGameOrOuting(discriminator){
 const bytes=new Uint8Array(128),d=new DataView(bytes.buffer);
 bytes.set(new TextEncoder().encode('TAMAGO'));
 bytes.set([0x14,0x02,0,0],0x4e);bytes[0x64]=discriminator;
 d.setUint32(0x48,128);d.setUint16(126,bytes.reduce((a,b)=>a+b,0));
 return Uint8Array.of(255,216,255,192,0,11,8,0,1,0,1,1,1,17,0,255,218,0,8,1,1,0,0,63,0,85,255,217,...bytes);
}
test('movie diagnostic needs cinema destination separately from generic game or arbitrary native menu',async()=>{
 for(const scenario of ['outing','game','wrong-menu','missing-playback']){
  const download=genericGameOrOuting(scenario==='game'?0x37:0x38);
  const fixture={schema:'id-exclusive-ir-v1',model:'id',variant:'standard-id',profile:'id-ccp1',action:'movie-play',sourceLabel:'generated',nativeName:'Generated cinema candidate',revision:'generated',firmwareSha256:hash(firmware),downloadSha256:hash(download)};
  const capture={...fixture,schema:'id-exclusive-native-capture-v1',medium:'ir',captureSha256:sha('1'),nativeMenu:scenario==='wrong-menu'?'game-centre':'cinema-destination',format:'opaque-measured-movie-trace',playbackCue:scenario==='missing-playback'?'':'generated cue only'};
  let reached=false;
  const run=exerciseIdMoviePlay({fixture,capture,firmware,colorWasm,download,receiver:{},
   identify:()=>fixture,
   observe:(_,phase)=>({menu:capture.nativeMenu,label:fixture.nativeName,count:phase==='before'||phase==='rolled-back'?0:1,previewed:true,playbackCue:capture.playbackCue}),
   checkpoint:(_,phase)=>({sha256:sha(phase==='baseline'?'2':'3')}),
   receive:()=>{reached=true;return {route:'native-id-ir',action:'movie-play',captureSha256:capture.captureSha256,downloadSha256:fixture.downloadSha256};},
   reopen:()=>({}),rollback:()=>({guest:{},appliedSha256:sha('2'),retainedDisplacedSha256:sha('3')}),dispose:()=>{}});
  if(scenario==='outing'){const r=await run;assert(reached&&!r.documentedContainer&&!r.guestVerified&&!r.unlocks);}
  else{await assert.rejects(run,/cinema destination/);assert(!reached);}
 }
});
