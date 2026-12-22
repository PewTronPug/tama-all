// Separate disposable native Tama-Go figure lab, no Friends or normal player.
import {nativeByteLength} from './native-byte-length.mjs';
import {openDisposableTamaGoFigure} from './t7-figure-browser-runtime.mjs';
const isHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const bound=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const copy=(v,cap)=>{const n=nativeByteLength(v);if(n<1||n>cap)throw Error('Invalid bounded figure lab file.');return new Uint8Array(v);};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export async function openTamaGoFigureDiagnostic({binary,firmware,baseline,media,capture,review,authorized,signal}={}){
 const r=review&&{...review};
 if(authorized!==true||!exact(r,['mode','model','revision','figureType','firmwareSha256','baselineSha256','figureSha256','captureSha256'])||r.model!=='tamago'||!['generated','authorized-stock-diagnostic'].includes(r.mode)||!bound(r.figureType,1,3)||typeof r.revision!=='string'||!r.revision.trim()||r.revision.length>120||![r.firmwareSha256,r.baselineSha256,r.figureSha256,r.captureSha256].every(isHash))throw Error('Require exact authorized Tama-Go figure identity; Friends is not supported.');
 const rom=copy(firmware,655360),base=copy(baseline,6532),pack=copy(media,0x100000),trace=copy(capture,512*1024),wasm=copy(binary,1024*1024);
 if(rom.length!==655360||base.length!==6532||String.fromCharCode(...base.subarray(0,4))!=='T7P1')throw Error('Require exact Tama-Go firmware and native T7P1 checkpoint.');
 const measured=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(trace));
 if(!exact(measured,['schema','model','revision','figureType','figureSha256','firmwareSha256','baselineSha256','reference'])||measured.schema!=='tamago-figure-'+r.mode+'-v1'||measured.model!=='tamago'||measured.revision!==r.revision||measured.figureType!==r.figureType||measured.figureSha256!==r.figureSha256||measured.firmwareSha256!==r.firmwareSha256||measured.baselineSha256!==r.baselineSha256||typeof measured.reference!=='string'||!measured.reference.trim()||measured.reference.length>300)throw Error('Supply independent matching figure capture reference and exact file identities.');
 const active=()=>{if(signal?.aborted)throw Error('Canceled private figure lab.');};
 active();const hashes=await Promise.all([digest(rom),digest(base),digest(pack),digest(trace)]);active();
 if(!same(hashes,[r.firmwareSha256,r.baselineSha256,r.figureSha256,r.captureSha256]))throw Error('Reviewed fixture digest mismatch.');
 let alive=true,pending=false,stage='baseline',guest=null,displaced=null,displacedSha256=null;
 const owned=new Set(),observations={};
 const owns=()=>{active();if(!alive)throw Error('Private figure lab closed.');};
 const ready=()=>{owns();if(pending)throw Error('Wait for the current figure operation.');};
 const requireStage=s=>{ready();if(stage!==s)throw Error('Wrong private figure stage: '+stage);};
 const snapshot=async g=>{const bytes=await g.capture();owns();return bytes;};
 const boot=async checkpoint=>{owns();const g=await openDisposableTamaGoFigure({binary:wasm,firmware:rom,review:r,disposableConsent:true});owned.add(g);try{owns();await g.restore(checkpoint);owns();if(!same(await snapshot(g),checkpoint))throw Error('Fresh native T7P1 restoration differs.');return g;}catch(e){g.free();owned.delete(g);throw e;}};
 const discard=()=>{signal?.removeEventListener?.('abort',discard);alive=false;stage='discarded';for(const g of owned)g.free();owned.clear();guest=null;displaced=null;};
 signal?.addEventListener?.('abort',discard,{once:true});
 const perform=async fn=>{ready();pending=true;try{const result=await fn();owns();return result;}catch(e){discard();throw e;}finally{pending=false;}};
 try{guest=await boot(base);}catch(e){discard();throw e;}
 const record=(s,text)=>{requireStage(s);if(typeof text!=='string'||!text.trim()||text.length>300)throw Error('Record the actual visible menu observation, with no private information.');observations[s]=text.trim();};
 const receipt=()=>Object.freeze({stamp:r.mode==='generated'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'tamago',revision:r.revision,figureType:r.figureType,baselineSha256:r.baselineSha256,displacedSha256,stage,operatorObservations:Object.freeze({...observations}),guestVerified:false,unlocks:false});
 return Object.freeze({
  get receipt(){return receipt();},
  frame(){ready();return guest.frame();},
  tick(us){ready();if(r.mode==='generated'||stage==='complete')throw Error('Generated or completed figure fixture cannot execute guest firmware.');try{guest.tick(us);}catch(e){discard();throw e;}},
  input(mask){ready();if(r.mode==='generated'||stage==='complete')throw Error('Generated or completed figure fixture cannot execute guest firmware.');try{guest.input(mask);}catch(e){discard();throw e;}},
  observeBaseline(text){record('baseline',text);},
  async insert(){requireStage('baseline');if(!observations.baseline)throw Error('Record baseline native menu first.');return perform(async()=>{if(!await guest.insert(pack,guest.revision()))throw Error('Native slot not quiet for exact figure insertion.');owns();stage='inserted';return receipt();});},
  observeInserted(text){record('inserted',text);},
  async cold(){requireStage('inserted');if(!observations.inserted)throw Error('Record inserted figure native menu first.');return perform(async()=>{
    if(!guest.eject(guest.revision()))throw Error('Native slot busy, selected or powered; discard.');
    displaced=await snapshot(guest);displacedSha256=await digest(displaced);owns();
    guest.free();owned.delete(guest);const fresh=await boot(displaced);owns();guest=fresh;
    if(!await guest.insert(pack,guest.revision()))throw Error('Original figure cannot be reattached on cold native instance.');owns();
    stage='cold';return receipt();
  });},
  observeCold(text){record('cold',text);},
  async rollback(){requireStage('cold');if(!observations.cold)throw Error('Record cold figure menu first.');return perform(async()=>{
    if(!guest.eject(guest.revision()))throw Error('Native slot busy at rollback; discard.');
    guest.free();owned.delete(guest);const fresh=await boot(base);owns();guest=fresh;stage='rollback';return receipt();
  });},
  observeRollback(text){record('rollback',text);stage='complete';return receipt();},
  displaced(){ready();if(stage!=='complete'||!displaced)throw Error('Complete independent rollback first.');return displaced.slice();},
  close(){discard();}
 });
}
