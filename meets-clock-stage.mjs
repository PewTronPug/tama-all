// Keep Meets/On on its own TG18 core. Reuse the checkpoint/replay pattern,
// not 4U's clock registers, snapshot format, or time limits.
export const MEETS_MAX_GAP_MS = 90_000;
const CHECKPOINT_MS=30_000, STEP_US=16_000;
export async function resumeMeetsClock({candidate,saved,target,commit,signal,owns,onProgress=()=>{}}){
 const active=()=>{
  signal?.throwIfAborted();
  if(!owns())throw new DOMException('Meets / On catch-up interrupted. Reopen the same game to continue.','AbortError');
 };
 active();
 if(saved?.model!=='on'||!Number.isSafeInteger(saved.capturedAt)||saved.capturedAt<0)return null;
 const start=saved.capturedAt;
 if(!Number.isSafeInteger(target)||target<start)throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
 const gap=target-start;
 if(gap>MEETS_MAX_GAP_MS)throw Error('This Meets / On test can catch up 90 seconds. Resume with saved clock to skip the gap.');
 if(gap===0)return null;
 let head=saved, advanced=0, deadline=performance.now()+18;
 while(advanced<gap*1000){
  const edge=Math.min(gap*1000,advanced+CHECKPOINT_MS*1000);
  while(advanced<edge){
   const step=Math.min(STEP_US,edge-advanced);
   candidate.tick(step);
   advanced+=step;
   if(performance.now()>=deadline){
    onProgress(advanced/1000,gap);
    await new Promise(resolve=>setTimeout(resolve,0));
    active();deadline=performance.now()+18;
   }
  }
  active();
  const state=await candidate.save();
  active();
  const next=await commit(state,start+advanced/1000,head);
  if(!next)throw Error('Meets / On checkpoint changed in another tab. Launch again to use the latest save.');
  head=next;active();
 }
 return {row:head,elapsedMs:gap};
}
