// Private original P's slot observation. No card writes, protection changes,
// media modifications, simulated user content, or normal shelf integration.
import {nativeByteLength} from './native-byte-length.mjs';
export const PS_STOCK_PIN='95a05b1de07f7b4c3dfead6e5bfddc24bd1e1729a6e240afbf4ac32f17093e20';
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const clone=(b,min,max)=>{if(!int(nativeByteLength(b),min,max))throw Error('Invalid bounded original P’s fixture.');return new Uint8Array(b);};
export function parsePierceReadOnlyReference(capture){
 const c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(clone(capture,1,1024*1024)));
 if(!exact(c,['schema','model','revision','part','firmwareSha256','mediaSha256','jedecId','idleStatus'])||c.schema!=='ps-original-pierce-readonly-v1'||c.model!=='ps'||typeof c.revision!=='string'||!c.revision.trim()||c.revision.length>120||typeof c.part!=='string'||!c.part.trim()||c.part.length>120||!hash(c.firmwareSha256)||!hash(c.mediaSha256)||!Array.isArray(c.jedecId)||c.jedecId.length!==3||!c.jedecId.every(x=>int(x,0,255))||!c.jedecId.some(Boolean)||!int(c.idleStatus,0,255)||(c.idleStatus&3))throw Error('Exact original P’s reviewed chip identity and idle status required; no inferred protection bits.');
 return c;
}
export async function openPierceReadOnly({binary,firmware,media,capture,review,authorized,baseline,baselineSha256,fixtureMode='authorized-stock-diagnostic'}={}){
 const r=review&&{...review};
 if(authorized!==true||!['synthetic','authorized-stock-diagnostic'].includes(fixtureMode)||!exact(r,['model','revision','firmwareSha256','mediaSha256','captureSha256'])||r.model!=='ps'||typeof r.revision!=='string'||!r.revision.trim()||r.revision.length>120||![r.firmwareSha256,r.mediaSha256,r.captureSha256].every(hash))throw Error('Exact authorized P’s and reviewed disposable slot fixture required.');
 const fw=clone(firmware,0x800000,0x800000),card=clone(media,0x40000,0x40000),cap=clone(capture,1,1024*1024),wasm=clone(binary,1,1024*1024),cp=baseline?clone(baseline,60,16*1024*1024):null;
 let e;
 try{
  if(cp&&(!hash(baselineSha256)||await digest(cp)!==baselineSha256)||!cp&&baselineSha256)throw Error('Reviewed baseline digest mismatch.');
  const c=parsePierceReadOnlyReference(cap);if(c.revision!==r.revision||c.firmwareSha256!==r.firmwareSha256||c.mediaSha256!==r.mediaSha256)throw Error('Wrong P’s receiver or media review.');
  const hs=await Promise.all([digest(fw),digest(card),digest(cap),digest(wasm)]);if(!equal(hs,[r.firmwareSha256,r.mediaSha256,r.captureSha256,PS_STOCK_PIN]))throw Error('P’s firmware, media, reference, or native program digest mismatch.');
  const mod=await WebAssembly.compile(wasm);if(WebAssembly.Module.imports(mod).length)throw Error('Unexpected P’s read-only imports.');
  ({exports:e}=await WebAssembly.instantiate(mod));e._initialize();const view=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
  view(e.color_rom(),fw.length).set(fw);view(e.color_digest(),32).set(Uint8Array.from(r.firmwareSha256.match(/../g),v=>parseInt(v,16)));
  if(e.ps_stock_open()!==1)throw Error('Original P’s native firmware failed geometry.');
  if(cp){
   if(String.fromCharCode(...cp.subarray(0,4))!=='CCP1'||new DataView(cp.buffer).getUint32(8,true)!==13||cp.length>e.color_max())throw Error('Separate original P’s CCP1 only.');
   view(e.color_blob(),cp.length).set(cp);if(e.ps_stock_restore(cp.length)!==1||e.ps_stock_save()!==cp.length||!equal(view(e.color_blob(),cp.length),cp))throw Error('Exact native P’s CCP1 restore refused.');
  }
  const mediaPtr=e.ps_stock_media_input();if(!mediaPtr)throw Error('Native P’s empty slot unavailable.');
  let alive=true,busy=false,keys=0,revision=0,start=null,post=null,baseBytes=null,postBytes=null;
  const owns=()=>{if(!alive||busy)throw Error('P’s diagnostic closed or snapshot pending.');};
  const flags=()=>{const n=e.ps_stock_flags();return {mounted:Boolean(n&1),selected:Boolean(n&2),pending:Boolean(n&4),fault:Boolean(n&8),used:Boolean(n&16),selectHigh:Boolean(n&32)};};
  function quiet(){const f=flags();return !f.fault&&!f.mounted&&!f.selected&&!f.pending&&f.selectHigh&&keys===0;}
  const identity=()=>({cycle:String(e.color_cycles()),revision});
  return Object.freeze({model:'ps',guestVerified:false,unlocks:false,
   input(mask){owns();if(!int(mask,0,7))throw Error('Use actual P’s buttons.');if(mask!==keys){keys=mask;e.color_keys(mask);revision++;}},
   tick(us){owns();if(!int(us,1,8000)||e.ps_stock_tick(us)!==1)throw Error('Native P’s stopped or card read-only fault; discard.');revision++;},
   frame(){owns();return view(e.color_frame(),65536).slice();},
   probe(){owns();return Object.freeze({...flags(),...identity(),offered:e.ps_stock_offered(),consumed:e.ps_stock_received(),dataReads:e.ps_stock_data_reads()});},
   async snapshot(stage){owns();const f=flags();if(!quiet()||!(stage==='baseline'&&!f.used||stage==='post'&&f.used&&start&&!post))throw Error('Require exact quiet detached P’s slot and released buttons.');
    const n=e.ps_stock_save();if(!n)throw Error('Original P’s native checkpoint not ready.');busy=true;const bytes=view(e.color_blob(),n).slice(),at=identity();
    try{const sha256=await digest(bytes);if(!alive){bytes.fill(0);throw Error('P’s capture canceled.');}const result=Object.freeze({...at,sha256,bytes:n});
     if(stage==='baseline'){baseBytes?.fill(0);baseBytes=bytes;start=result;}else{postBytes=bytes;post=result;}return result;
    }finally{busy=false;}
   },
   mount(){owns();const at=identity();if(!quiet()||flags().used||!start||at.cycle!==start.cycle||at.revision!==start.revision)return false;
    view(mediaPtr,card.length).set(card);const ok=e.ps_stock_mount(c.jedecId[0]<<16|c.jedecId[1]<<8|c.jedecId[2],c.idleStatus)===1;if(ok)revision++;else view(mediaPtr,card.length).fill(0);return ok;
   },
   eject(){owns();const f=flags();if(!f.mounted||f.selected||f.pending||f.fault||!f.selectHigh||keys!==0)return false;const ok=e.ps_stock_eject()===1;if(ok)revision++;return ok;},
   async verifyFresh(){owns();if(!start||!post||!baseBytes||!postBytes||!quiet())throw Error('Capture detached pre/post native checkpoints first.');busy=true;
    const clones=[];try{
     for(const [bytes,expected] of [[baseBytes,start],[postBytes,post]]){if(!alive)throw Error('P’s fresh verification canceled.');const {exports:x}=await WebAssembly.instantiate(mod);clones.push(x);if(!alive)throw Error('P’s fresh verification canceled.');x._initialize();const v=(p,n)=>new Uint8Array(x.memory.buffer,p,n);v(x.color_rom(),fw.length).set(fw);v(x.color_digest(),32).set(Uint8Array.from(r.firmwareSha256.match(/../g),v=>parseInt(v,16)));if(!x.ps_stock_open())throw Error('Fresh P’s native open refused.');v(x.color_blob(),bytes.length).set(bytes);if(!x.ps_stock_restore(bytes.length)||x.ps_stock_save()!==bytes.length||!equal(v(x.color_blob(),bytes.length),bytes)||await digest(bytes)!==expected.sha256||!alive)throw Error('Fresh exact P’s checkpoint restore mismatch.');}
     return Object.freeze({baselineExact:true,displacedExact:true,browserColdReloadObserved:false,nativeMenuObserved:false,guestVerified:false,unlocks:false});
    }finally{for(const x of clones){new Uint8Array(x.memory.buffer,x.color_rom(),fw.length).fill(0);new Uint8Array(x.memory.buffer,x.color_blob(),Math.min(x.color_max(),x.memory.buffer.byteLength-x.color_blob())).fill(0);}busy=false;}
   },
   receipt(){owns();return Object.freeze({stamp:fixtureMode==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model:'ps',revision:r.revision,part:c.part,baseline:start,post,reviewedDeviceId:c.jedecId.slice(),reviewedIdleStatus:c.idleStatus,meaningfulResponses:e.ps_stock_offered(),guestReads:e.ps_stock_received(),dataReads:e.ps_stock_data_reads(),mediaWrites:0,nativeMenuObserved:false,browserColdReloadObserved:false,guestVerified:false,unlocks:false});},
   close(){if(alive){alive=false;fw.fill(0);card.fill(0);view(mediaPtr,0x40000).fill(0);view(e.color_rom(),0x800000).fill(0);baseBytes?.fill(0);postBytes?.fill(0);}}
  });
 }catch(error){fw.fill(0);card.fill(0);throw error;}finally{cap.fill(0);cp?.fill(0);}
}
