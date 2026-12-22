// Native 4U/4U+ no-sender control. No PN512 attach, RX injection or NFC identity inference.
import {openDisposablePacedNfcPane} from './nfc-pane-paced-stock.mjs';
import {nativeByteLength} from './native-byte-length.mjs';
const formats=Object.freeze({fouru:'4UQ1',fouruplus:'CCP1'});
const labels=['idle','peer-menu','app-menu','cancel'];
const h=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const bounded=(x,m,n)=>Number.isInteger(x)&&x>=m&&x<=n;
function bootCode(){
 const f=new Uint8Array(0x800000),v=new DataView(f.buffer);
 v.setUint32(0x400000,0x02000200,true);
 // Synthetic-only S1C33 CPU writes valid day/month via original RTC MMIO.
 // The 4U+ CCP1 snapshot rejects an unset calendar.
 const base=0x301900,code=[0xc000|((base>>>19)&0x1fff),0xc000|((base>>>6)&0x1fff),0x6c00|((base&63)<<4)|1,
  0x6c02,0xc008,0x3412,0xc00c,0x3412,0x6c12,0xc01c,0x3412,0xc020,0x3412,0x1efb];
 code.forEach((op,i)=>v.setUint16(0x200+i*2,op,true));
 return f;
}
function ownedRecord(v,fields){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Require plain data-only native plan.');
 const proto=Object.getPrototypeOf(v);
 if(proto!==Object.prototype&&proto!==null)throw Error('Require plain data-only native plan.');
 const d=Object.getOwnPropertyDescriptors(v);
 if(Reflect.ownKeys(d).length!==fields.length||fields.some(k=>!Object.hasOwn(d,k)||!Object.hasOwn(d[k],'value')))
  throw Error('Reject accessor or unexpected native plan field.');
 return Object.fromEntries(fields.map(k=>[k,d[k].value]));
}
function ownedArray(v,min,max){
 if(!Array.isArray(v)||Object.getPrototypeOf(v)!==Array.prototype)throw Error('Require bounded native plan array.');
 const d=Object.getOwnPropertyDescriptors(v),n=d.length?.value;
 if(!bounded(n,min,max)||Reflect.ownKeys(d).length!==n+1)throw Error('Require bounded dense native plan array.');
 const out=[];
 for(let i=0;i<n;i++){
  if(!Object.hasOwn(d,i)||!Object.hasOwn(d[i],'value'))throw Error('Reject accessor or sparse native plan array.');
  out.push(d[i].value);
 }
 return out;
}
function inspectPlan(plan,generated){
 const cues=new Set(),out=[];
 for(const [i,raw] of ownedArray(plan,4,4).entries()){
  const p=ownedRecord(raw,['label','frameSha256','steps']);
  if(p.label!==labels[i]||(generated?p.frameSha256!==null:!h(p.frameSha256))||
     (!generated&&cues.has(p.frameSha256)&&!(i===3&&p.frameSha256===out[0].frameSha256)))
   throw Error('Require distinct reviewed model-specific LCD cues and bounded steps.');
  const steps=ownedArray(p.steps,1,128).map(rawStep=>{
   const s=ownedRecord(rawStep,['mask','us']);
   if(!bounded(s.mask,0,7)||!bounded(s.us,1,8000))throw Error('Invalid native buttons or timing.');
   return s;
  });
  if(steps.at(-1).mask!==0||i&&!steps.some(s=>s.mask))throw Error('Require ordinary released keys and an independent menu action.');
  cues.add(p.frameSha256);out.push({label:p.label,frameSha256:p.frameSha256,steps});
 }
 return out;
}
export async function observeNfcNativeMenuWindows({binary,firmware,firmwareSha256,baseline,baselineSha256,model,revision,authorized,plan,signal,generated=false}={}){
 if(typeof model!=='string'||!Object.hasOwn(formats,model)||authorized!==true||typeof generated!=='boolean'||!bounded(nativeByteLength(binary),1,1024*1024)||
    (generated?firmware!==undefined||firmwareSha256!==undefined||baseline!==undefined||baselineSha256!==undefined:
    nativeByteLength(firmware)!==0x800000||!bounded(nativeByteLength(baseline),4,16*1024*1024)||!h(baselineSha256)||!h(firmwareSha256)||typeof revision!=='string'||!revision.trim()||revision.length>120))
  throw Error('Authorized local exact 4U/4U+ profile and owned buffers required.');
 const windows=inspectPlan(plan,generated),rom=generated?bootCode():new Uint8Array(firmware),wasm=new Uint8Array(binary),guests=[],initial=generated?null:new Uint8Array(baseline);
 const live=()=>{if(signal?.aborted)throw Error('Detached NFC observation canceled.');};
 try{
  live();const th=await sha(rom);live();
  if(!generated){
   const gen=bootCode();try{const synthetic=await sha(gen);live();if(th!==firmwareSha256||th===synthetic)throw Error('Exact stock identity mismatch or generated substitute.');}
   finally{gen.fill(0);}
  }
  if(initial){
   const pin=await sha(initial);live();
   if(pin!==baselineSha256||String.fromCharCode(...initial.subarray(0,4))!==formats[model])
    throw Error('Reviewed native baseline checkpoint pin/family mismatch.');
  }
  // The pane already pins a different binary/checkpoint family for each model.
  // The trace binding is a no-sender namespace, never an incoming capture.
  const provenance=await sha(new TextEncoder().encode('detached-nfc-menu-v1:'+model+':'+th));live();
  const open=()=>openDisposablePacedNfcPane({binary:wasm,firmware:rom,review:{model,format:formats[model],
   firmwareSha256:th,traceSha256:provenance},disposableConsent:true});
  for(let i=0;i<2;i++){const guest=await open();guests.push(guest);live();
   if(initial){guest.restore(initial);const saved=guest.capture();try{const pin=await sha(saved);live();if(pin!==baselineSha256)throw Error('Reviewed native baseline did not restore exactly.');}finally{saved.fill(0);}}
  }
  const [a,b]=guests,rows=[];
  for(const p of windows){
   const start=a.cycles();let samples=0;
   for(const s of p.steps){
    live();
    for(const g of guests){g.input(s.mask);g.tick(s.us);}
    const f=b.frame();f.fill(0);samples++;
   }
   const end=a.cycles();
   if(typeof end!=='bigint'||end<=start||end!==b.cycles())throw Error('Native tick parity failed.');
   for(const g of guests){
    const c=g.consumption();
    if(g.state()!=='detached'||c.receiveBytes!==0||c.completedTurns!==0)throw Error('Capture was not detached/no-sender.');
   }
   const owned=[];
   try{
    owned.push(a.frame(),b.frame());
    try{owned.push(a.capture());owned.push(b.capture());}
    catch(e){throw Error(model+" "+p.label+" checkpoint not eligible: "+e.message);}
    if(owned.slice(2).some(c=>String.fromCharCode(...c.subarray(0,4))!==formats[model]))throw Error('Cross-family native checkpoint.');
    const [fa,fb,sa,sb]=await Promise.all(owned.map(sha));live();
    if(fa!==fb||sa!==sb||!generated&&fb!==p.frameSha256)throw Error('Native LCD/checkpoint parity or independent cue differs.');
   }finally{owned.forEach(v=>v.fill(0));}
   rows.push({label:generated?'synthetic-'+p.label:p.label,cycles:String(end-start),lcdSamples:samples,nativeStateAndLcdExact:true});
  }
  live();return {model,format:formats[model],generated,windows:rows,detachedPn512:true,
   nativeRfObserved:false,nativeReceiveVerified:false,unlocks:false};
 }finally{guests.forEach(g=>g.free());rom.fill(0);wasm.fill(0);initial?.fill(0);}
}
