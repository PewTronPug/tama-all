// Local QA attachment only. Samples numeric cycle continuity, never firmware,
// screen pixels, PCM, user names, input contents, files, or network.
export function observeGuestClock(status,{runId,now=()=>performance.now(),interval=1000,emit}){
 if(!status||!/^[A-Za-z0-9_-]{1,48}$/.test(runId)||typeof emit!=='function'||interval<25)throw TypeError('Invalid local clock observer');
 let recordedAt=-Infinity, sampleAt=-Infinity,lastCycle=null,closed=false;
 const append=(kind,cycles,ms)=>{
   const atMs=Math.max(Math.floor(ms),recordedAt+1);
   recordedAt=atMs;emit(Object.freeze({kind,runId,atMs,guestCycles:cycles}));
 };
 const view=status.ownerDocument?.defaultView;
 function markExit(){
   if(closed)return;
   if(lastCycle!==null)append('discontinuity',lastCycle,now());
   stop();
 }
 const observer=new MutationObserver(()=>{
   if(closed)return;
   const attr=status.getAttribute('data-cycles');
   if(attr===null&&lastCycle===null)return;
   if(attr!==null&&!/^\d+$/.test(attr))return;
   const cycle=attr===null?null:Number(attr);
   if(cycle!==null&&!Number.isSafeInteger(cycle))return;
   const t=now();
   if(cycle===null||lastCycle!==null&&cycle<lastCycle){
     append('discontinuity',lastCycle,t);stop();return;
   }
   lastCycle=cycle;
   if(t-sampleAt>=interval){sampleAt=t;append('observe',cycle,t);}
 });
 function stop(){closed=true;observer.disconnect();view?.removeEventListener('pagehide',markExit);}
 view?.addEventListener('pagehide',markExit,{once:true});
 observer.observe(status,{attributes:true,attributeFilter:['data-cycles']});
 return stop;
}
