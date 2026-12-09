import init,{BrowserCore,rom_sha256} from './pocketpet_wasm.js';
import {supportedOnEdition} from './supported.mjs';
import {BUILD} from './build-stamp.mjs';
import {CAPS,hash,parseReceipt} from './replay-receipt.mjs';
import {ReplayTrial} from './replay-session.mjs';

const postcard=(type,extra={},transfers=[])=>postMessage({type,...extra},transfers);
let trial,busy=false,frameId=0,pending=0,t=0;
const frame=()=>{
  if(!trial||pending)return;
  const rgba=trial.engine.frame();
  if(rgba.length===65536){
    const outStable=trial.observe(rgba);trial.capture(rgba);
    pending=++frameId;postcard('frame',{rgba,id:pending,outStable,replayReady:trial.eligible},[rgba.buffer]);
  }
};
async function dispatch(m) {
  if(m.type==='frameConsumed'){if(m.id===pending)pending=0;return;}
  if(busy)return;
  busy=true;
  let candidate;
  try {
    if(m.type==='open'){
      if(trial||!(m.rom instanceof Uint8Array)||m.rom.length!==8388608||
         !(m.save instanceof Uint8Array)||m.save.length<8388608||m.save.length>41943040||
         (m.receipt!==undefined&&(!(m.receipt instanceof Uint8Array)||m.receipt.length<176||m.receipt.length>CAPS.bytes)))
        throw Error('A supported ROM, matching adult copy, and valid optional replay are required.');
      await init();
      const rom=rom_sha256(m.rom);
      if(!supportedOnEdition(rom))throw Error('This firmware has not been verified for Meets Studio.');
      const c=new BrowserCore();
      if(typeof c.meets_growth_begin==='function'||typeof c.meets_replay_lifecycle!=='function'){c.free();throw Error('The wrong trial core is installed.');}
      try{
        const adult=await hash(m.save);
        const identity={rom,adult,build:BUILD};
        const recipe=m.receipt?await parseReceipt(m.receipt,identity):null;
        c.load(3,m.rom,0,false);c.restore(m.save);
        candidate=new ReplayTrial(c,identity);
        if(recipe)await candidate.restoreChecked(recipe,(done,total)=>postcard('progress',{done,total,id:m.id}));
        trial=candidate;candidate=null;
      }catch(e){c.free();candidate=null;throw e;}
      frame();
    }else{
      if(!trial)throw Error('Load a disposable copy first.');
      if(m.type==='receipt'){
        const bytes=await trial.receipt();
        postcard('receipt',{bytes,id:m.id,phase:trial.engine.phase},[bytes.buffer]);
        return;
      }
      trial.action(m.type,m.mask);
    }
    postcard('state',{phase:trial.engine.phase,result:trial.engine.result??null,id:m.id});
  }catch(error){
    // Never offer an automatic retry/restore after partial work. Close the
    // worker and start an entirely fresh disposable instance.
    if(m.type==='open'&&!trial)postcard('error',{message:error instanceof Error?error.message:'Could not open this game copy.',phase:'discard',id:m.id});
    else postcard('error',{message:error instanceof Error?error.message:'Could not open this game copy.',phase:trial?.engine.phase??'unopened',id:m.id});
  }finally{busy=false;t=performance.now();}
}
globalThis.onmessage=({data})=>{if(data&&typeof data==='object')void dispatch(data);};
setInterval(()=>{
  const now=performance.now(),elapsed=Math.min(40,Math.floor(now-t));t=now;
  if(!trial||busy||elapsed<1||trial.engine.phase==='discard')return;
  try{trial.pump(elapsed);frame();}
  catch{trial.engine.phase='discard';postcard('error',{phase:'discard',message:'The trial was interrupted. Close this disposable copy.'});}
},20);
