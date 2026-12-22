// An ephemeral same-origin handshake proves only that a root Paradise
// workspace was ready when the invitation picker was opened. It never proves
// stock firmware, edition, connection, or permission to mutate a game.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const isUuid=value=>typeof value==='string'&&uuid.test(value);
const prefix='tama-paradise-picker-v1:';
const keys=(obj,wanted)=>obj!==null&&typeof obj==='object'&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).sort().join(',')===wanted;
const defaults={channel:name=>new BroadcastChannel(name),random:()=>crypto.randomUUID(),mono:()=>performance.now(),wall:()=>Date.now(),schedule:(fn,ms)=>setTimeout(fn,ms),unschedule:id=>clearTimeout(id)};
const lifetime=8000,receiptLifetime=120000;
const planets=new Set(['Land','Water','Sky','Jade Forest','Tropics','Glacier','Neon Planets']);
function validity(deps,limit=lifetime){
 const mono=deps.mono(),wall=deps.wall();
 return ()=>{const m=deps.mono()-mono,w=deps.wall()-wall;return Number.isFinite(m)&&Number.isFinite(w)&&m>=0&&w>=0&&m<limit&&w<limit;};
}
export function parseParadisePickerNonce(hash){
 if(typeof hash!=='string'||!hash.startsWith('#paradise-ready='))return null;
 const nonce=hash.slice(16);return isUuid(nonce)?nonce:null;
}
function safeOwn(owns){try{return owns()===true;}catch{return false;}}
export function createParadisePickerOffer({owns,onReceipt,mode="running",deps:overrides={}}){
 const deps={...defaults,...overrides};
 if(!safeOwn(owns)||!["running","paused"].includes(mode))return null;
 let channel=null,timer,closed=false,nonce,seen=null,receiptValid=null;
 const valid=validity(deps);
 const close=()=>{if(closed)return;closed=true;if(timer!==undefined)deps.unschedule(timer);if(channel){channel.onmessage=null;channel.close();}};
 try{
  nonce=deps.random();if(!isUuid(nonce))return null;
  channel=deps.channel(prefix+nonce);
  channel.onmessage=event=>{
   if(closed)return;
   if(!(seen?receiptValid():valid())||!safeOwn(owns)){close();return;}
   const d=event.data;
   if(seen){
    if(!keys(d,'challenge,edition,kind,v')||d.v!==1||d.kind!=='accepted-invite'||d.challenge!==seen||!planets.has(d.edition))return;
    // Advisory only: same-origin data is not a native connection or proof of
    // firmware identity, and may not be used to authorize any state change.
    try{onReceipt(d.edition);}finally{close();}return;
   }
   if(!keys(d,'challenge,kind,v')||d.v!==1||d.kind!=='probe'||!isUuid(d.challenge))return;
   // One response only. No guest details, no data from saved files.
   if(typeof onReceipt==='function'){seen=d.challenge;receiptValid=validity(deps,receiptLifetime);deps.unschedule(timer);timer=deps.schedule(close,receiptLifetime);}
   try{channel.postMessage({v:1,kind:mode==='paused'?'paused-ready':'ready',challenge:d.challenge});}finally{if(!seen)close();}
  };
  timer=deps.schedule(close,lifetime);
  if(!safeOwn(owns)){close();return null;}
  return Object.freeze({nonce,close});
 }catch{close();return null;}
}
export function verifyParadisePickerOffer(nonce,{owns,deps:overrides={},signal,onConfirmed}={}){
 if(!isUuid(nonce)||!safeOwn(owns)||signal?.aborted)return Promise.resolve(false);
 const deps={...defaults,...overrides};
 return new Promise(resolve=>{
  let channel=null,timer,closed=false;const valid=validity(deps);
  const finish=ok=>{if(closed)return;closed=true;if(timer!==undefined)deps.unschedule(timer);if(channel){channel.onmessage=null;channel.close();}signal?.removeEventListener('abort',cancel);resolve(ok);};
  const cancel=()=>finish(false);
  try{
   const challenge=deps.random();if(!isUuid(challenge))return finish(false);
   channel=deps.channel(prefix+nonce);
   channel.onmessage=event=>{
    if(closed)return;
    if(!valid()||!safeOwn(owns)||signal?.aborted)return finish(false);
    const d=event.data;if(keys(d,'challenge,kind,v')&&d.v===1&&['ready','paused-ready'].includes(d.kind)&&d.challenge===challenge){
     const receiptValid=validity(deps,receiptLifetime);let sent=false;
     const publish=edition=>{if(sent||!receiptValid()||!safeOwn(owns)||signal?.aborted||!planets.has(edition))return false;
      let outgoing;try{outgoing=deps.channel(prefix+nonce);outgoing.postMessage({v:1,kind:'accepted-invite',challenge,edition});sent=true;return true;}catch{return false;}finally{outgoing?.close();}};
     try{if(typeof onConfirmed==='function')onConfirmed(publish,d.kind==='paused-ready'?'paused':'running');}finally{finish(true);}
    }
   };
   timer=deps.schedule(cancel,lifetime);signal?.addEventListener('abort',cancel,{once:true});
   if(!safeOwn(owns)||signal?.aborted)return finish(false);
   channel.postMessage({v:1,kind:'probe',challenge});
  }catch{finish(false);}
 });
}
