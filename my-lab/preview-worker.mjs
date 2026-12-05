// GPL-3.0-only.
import init,{BrowserCore} from './pocketpet_wasm.js';
import {identifyMyLabFirmware} from './mylab-profile.mjs';
import {ABI,digest,inventory,addSave,readSave,deleteSave} from './lab-store.mjs';
import {pwmSignal} from './lab-audio.mjs';
let core, image, identity, opening=false, outstanding=false, then=0, visible=false, busy=false;
const reply=(type,fields={})=>postMessage({type,...fields});
let audioEnabled=false,audioLast='',audioLastAt=0;
const stamp=()=>performance.timeOrigin+performance.now();
function audioSample(){
  const sig=pwmSignal(core.mylab_pwm_snapshot());
  const signature=sig?sig.hz+':'+sig.duty:'quiet', now=stamp();
  if(signature===audioLast&&(!sig||now-audioLastAt<30))return;
  audioLast=signature;audioLastAt=now;
  reply('audio',{stamp:now,...sig});
}

async function list(){
 try{reply('saves',{slots:await inventory(identity)});}
 catch{reply('storageUnavailable');}
}
function frame(){
 const pixels=core.frame();
 if(pixels.length!==65536)return;
 if(!visible&&pixels.some((b,i)=>i%4!==3&&b!==pixels[i%4])){visible=true;reply('displayActive');}
 outstanding=true;
 postMessage({type:'frame',rgba:pixels.buffer},[pixels.buffer]);
}
async function manage(m){
 if(busy||!visible)return;
 busy=true;
 let candidate;
 try{
  core.input(0,0);audioLast='';reply('audio',{stamp:stamp()});
  if(m.type==='save'){
   await addSave(identity,core.save());
   reply('saved');
  }else if(m.type==='deleteSave'){
   await deleteSave(identity,m.id);
   reply('saveDeleted');
  }else if(m.type==='restore'){
   const bytes=await readSave(identity,m.id);
   candidate=new BrowserCore();
   candidate.load_mylab_compat(image);
   candidate.restore(bytes);
   candidate.input(0,0);
   core.free();core=candidate;candidate=null;
   frame();
   reply('restored');
  }
 }catch(e){
  const reason=e?.message;
  reply('saveError',{why:reason==='full'||reason==='size'?reason:m.type==='restore'?'invalid':m.type==='deleteSave'?'delete':'storage'});
 }finally{candidate?.free();then=performance.now();busy=false;await list();}
}
globalThis.onmessage=async({data:m})=>{
 try{
  if(m.type==='open'&&!core&&!opening&&m.bytes instanceof ArrayBuffer&&m.bytes.byteLength===16777216){
   opening=true;
   const raw=new Uint8Array(m.bytes), revision=identifyMyLabFirmware(raw);
   if(revision?.version!=='v1.0.00')throw Error('Unsupported revision');
   const sourceId=await digest(raw);
   image=raw;
   if(!revision.compatibility){
    const prepare=await import('./prepare-stock.mjs');
    reply('prepare',{percent:0});
    image=await prepare.stockToSession(raw,percent=>reply('prepare',{percent}));
   }
   identity=ABI+':'+sourceId+':'+await digest(image);
   await init();core=new BrowserCore();core.load_mylab_compat(image);
   then=performance.now();reply('ready');await list();
  }else if(m.type==='audioControl'&&core&&typeof m.enabled==='boolean'){audioEnabled=m.enabled;audioLast='';if(audioEnabled)audioSample();}
  else if(m.type==='frameShown'){outstanding=false;}
  else if((m.type==='save'||m.type==='restore'||m.type==='deleteSave')&&core&&identity)await manage(m);
  else if(m.type==='input'&&core&&!busy&&Number.isInteger(m.mask)&&m.mask>=0&&m.mask<=7)core.input(m.mask,0);
 }catch{core?.free();core=null;image=null;reply('error');}
};
setInterval(()=>{
 if(!core||busy)return;
 try {
  const now=performance.now(), us=Math.floor(Math.max(0,Math.min(16,now-then))*1000);then=now;
  if(us){
    if(!audioEnabled)core.tick(us);
    else for(let left=us;left>0;){const n=Math.min(left,8000);core.tick(n);left-=n;audioSample();}
  }
  if(!outstanding)frame();
 } catch {core.free();core=null;image=null;reply('error');}
},16);
