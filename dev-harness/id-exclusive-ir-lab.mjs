// Three separate standard iD native acceptance paths; no iD L conversion.
import {parseColorDownloadContainer} from '../companion/devices/color-download-container.mjs';
import {verifyIdGeometry} from './id-standard-ir-lab.mjs';
const routes=Object.freeze({
 'photo-dress':Object.freeze({flag:1,menu:'photo-studio-outfit'}),
 'photo-background':Object.freeze({flag:2,menu:'photo-studio-backdrop'}),
 'movie-play':Object.freeze({flag:null,menu:'cinema-destination'})
});
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const text=x=>typeof x==='string'&&!!x.trim()&&x.length<=128;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
async function review(action,{fixture,download,firmware,colorWasm,capture}={}){
 const route=routes[action],f=fixture&&{...fixture},c=capture&&{...capture};
 if(!f||f.schema!=='id-exclusive-ir-v1'||f.model!=='id'||f.variant!=='standard-id'||f.profile!=='id-ccp1'||f.action!==action||
    !text(f.sourceLabel)||!text(f.nativeName)||!text(f.revision)||!hash(f.firmwareSha256)||!hash(f.downloadSha256))
   throw Error('Require a distinct standard iD fixture; iD L and other editions do not qualify.');
 if(!(download instanceof Uint8Array)||!download.length||download.length>16*1024*1024)throw Error('Local download is missing or oversized.');
 const bytes=download.slice();
 if(!c||c.schema!=='id-exclusive-native-capture-v1'||c.action!==action||c.medium!=='ir'||!hash(c.captureSha256)||
    c.firmwareSha256!==f.firmwareSha256||c.downloadSha256!==f.downloadSha256||c.revision!==f.revision||c.sourceLabel!==f.sourceLabel)
   throw Error('Require an independently matched native capture for this exact iD action.');
 if(route.flag!==null){
   const parsed=parseColorDownloadContainer(bytes,{model:'id'});
   if(parsed.container!=='jpeg'||parsed.categoryOffset!==0x4f||parsed.type!==2||parsed.category!==3||
      parsed.flag!==route.flag||parsed.id!==''||parsed.usedFallback||parsed.trailingBytes||c.nativeMenu!==route.menu)
     throw Error('Wrong exact original iD Photo Studio category or menu.');
 }else{
   // Bandai Home Station+ printed p16 explicitly identifies its completed
   // film as a downloadable outing to the cinema (おでかけ先). This is
   // a semantic evidence tag, not an assumed on-screen string or wire code.
   // The archived original iD downloader splits generic game and outing
   // records by byte 0x64. A generic outing is only a candidate, never film proof.
   if(c.format!=='opaque-measured-movie-trace'||c.nativeMenu!==route.menu||!text(c.playbackCue))
     throw Error('Movie format unsupported; require independently measured cinema destination and actual playback cue.');
   let known;
   try{known=parseColorDownloadContainer(bytes,{model:'id'});}catch{/* Unknown is not validation. */}
   if(known){
    const header=known.type===0x14&&known.category===0x02&&known.flag===0&&known.id==='';
    if(!header||known.recordLength<=0x64||known.usedFallback||known.trailingBytes||
       bytes[known.recordOffset+0x64]===0x37)
      throw Error('Do not relabel another known record or generic Game Centre title as a cinema destination.');
   }
 }
 const [sourceHash]=await Promise.all([digest(bytes),verifyIdGeometry(firmware,colorWasm,f.firmwareSha256)]);
 if(sourceHash!==f.downloadSha256)throw Error('The original iD download fingerprint differs from the measured fixture.');
 return {f:Object.freeze(f),c:Object.freeze(c),bytes};
}

async function exercise(action,options={}){
 const {receiver,signal,identify,observe,checkpoint,receive,reopen,rollback,dispose}=options;
 const guests=new Set(receiver?[receiver]:[]);
 const check=()=>{if(signal?.aborted)throw Error('iD action canceled; discard disposable guests.');};
 const call=async(fn,...args)=>{check();const result=await fn(...args);check();return result;};
 const allocate=async(fn,...args)=>{
   check();const result=await fn(...args),guest=fn===rollback?result?.guest:result;
   if(!guest||guests.has(guest))throw Error('Cold reload/rollback must open distinct native iD guests.');
   guests.add(guest);check();return result;
 };
 try{
   check();const {f,c,bytes}=await review(action,options);check();
   if(!receiver||![identify,observe,checkpoint,receive,reopen,rollback,dispose].every(fn=>typeof fn==='function'))
     throw Error('A native isolated standard-iD receiver adapter is required.');
   async function identity(guest){
     const i=await call(identify,guest);
     if(i?.model!=='id'||i.profile!=='id-ccp1'||i.variant!=='standard-id'||
        i.revision!==f.revision||i.firmwareSha256!==f.firmwareSha256)
       throw Error('Wrong native standard iD identity.');
   }
   async function view(guest,phase,present){
     const o=await call(observe,guest,phase);
     if(o?.menu!==c.nativeMenu||o.label!==f.nativeName||o.count!==(present?1:0)||
        present&&(o.previewed!==true||action==='movie-play'&&o.playbackCue!==c.playbackCue))
       throw Error('Native menu count and preview/playback observation did not match.');
   }
   await identity(receiver);await view(receiver,'before',false);
   const baseline=await call(checkpoint,receiver,'baseline'),start=baseline?.sha256;
   if(!hash(start))throw Error('Missing exact baseline native save.');
   const result=await call(receive,{receiver,action,capture:c,download:bytes});
   if(result?.route!=='native-id-ir'||result.action!==action||result.captureSha256!==c.captureSha256||
      result.downloadSha256!==f.downloadSha256)throw Error('No native iD receipt for this exact action/source.');
   await view(receiver,'received',true);
   const cold=await allocate(reopen,receiver);await identity(cold);await view(cold,'cold-reload',true);
   const displaced=await call(checkpoint,cold,'displaced'),end=displaced?.sha256;
   if(!hash(end)||start===end)throw Error('Missing exact distinct displaced checkpoint.');
   const undo=await allocate(rollback,{baseline,displaced,cold});
   if(undo.appliedSha256!==start||undo.retainedDisplacedSha256!==end)
     throw Error('Preserve displaced checkpoint and restore exact original.');
   await identity(undo.guest);await view(undo.guest,'rolled-back',false);
   return Object.freeze({action,model:'id',status:'REQUIRES INDEPENDENT RETAIL REVIEW',
     documentedContainer:action!=='movie-play',guestVerified:false,unlocks:false});
 }finally{if(typeof dispose==='function')await dispose([...guests]);}
}
export const exerciseIdPhotoDress=options=>exercise('photo-dress',options);
export const exerciseIdPhotoBackground=options=>exercise('photo-background',options);
export const exerciseIdMoviePlay=options=>exercise('movie-play',options);
