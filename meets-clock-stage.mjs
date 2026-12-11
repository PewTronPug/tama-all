// Keep Meets/On on its own TG18 core. Reuse the checkpoint/replay pattern,
// not 4U's clock registers, snapshot format, or time limits.
const STEP_US=16_000;
export const MEETS_FIRST_DURABLE_MS=30_000;
export const MEETS_MAX_REWORK_WALL_MS=1_500;
export const MEETS_MAX_REWORK_GUEST_MS=30*60_000;
const now=()=>performance.now();
export async function resumeMeetsClock({candidate,saved,target,commit,signal,owns,onProgress=()=>{},checkpointNow=now}){
 const active=()=>{
  signal?.throwIfAborted();
  if(!owns())throw new DOMException('Meets / On catch-up interrupted. Reopen the same game to continue.','AbortError');
 };
 active();
 if(saved?.model!=='on'||!Number.isSafeInteger(saved.capturedAt)||saved.capturedAt<0)return null;
 const start=saved.capturedAt;
 if(!Number.isSafeInteger(target)||target<start)throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
 const gap=target-start;
 if(gap===0)return null;
 let head=saved, advancedMs=0, lastCommitMs=0, lastCommitWall=checkpointNow(), deadline=now()+18;
 while(advancedMs<gap){
  // Inner arithmetic stays bounded to one guest tick. Every provisional write
  // is aligned to a complete native tick; only the requested final edge may
  // be shorter. Wall time bounds rework when native replay is slow. A fast
  // or sleeping guest need not repeatedly serialize identical-sized state.
  const stepMs=Math.min(STEP_US/1000,gap-advancedMs);
  candidate.tick(stepMs*1000);
  advancedMs+=stepMs;
  const shouldYield=now()>=deadline;
  if(shouldYield){
   onProgress(advancedMs,gap);
   await new Promise(resolve=>setTimeout(resolve,0));
   active();deadline=now()+18;
  }
  const progressedSinceCommit=advancedMs-lastCommitMs;
  const mustSave=advancedMs===gap||
   progressedSinceCommit>=(lastCommitMs===0?MEETS_FIRST_DURABLE_MS:MEETS_MAX_REWORK_GUEST_MS)||
   (shouldYield&&checkpointNow()-lastCommitWall>=MEETS_MAX_REWORK_WALL_MS);
  if(!mustSave)continue;
  active();
  const state=await candidate.save();
  active();
  const next=await commit(state,start+advancedMs,head);
  if(!next)throw Error('Meets / On checkpoint changed in another tab. Launch again to use the latest save.');
  head=next;lastCommitMs=advancedMs;lastCommitWall=checkpointNow();active();
 }
 return {row:head,elapsedMs:gap};
}
