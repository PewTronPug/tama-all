import {isT7Full} from './t7-normal-core.mjs';
const nativeSliceMs=16, frameBudgetMs=8, shadowPeriodMs=900;
export async function replayT7Normal({candidate,saved,target,owns,signal,commit,onProgress=()=>{}}){
 const active=()=>{signal?.throwIfAborted();if(!owns())throw new DOMException('T7 launch interrupted. Reopen the same game to continue.','AbortError');};
 active();
 if(!isT7Full(saved?.state)||!Number.isSafeInteger(saved.capturedAt)||saved.capturedAt<0||
   !Number.isSafeInteger(target)||target<saved.capturedAt)throw Error('Invalid T7 clock checkpoint. The original save was kept.');
 const start=saved.capturedAt;
 let at=start,head=saved;
 // Both intervals share the same native 4 MHz adapter/debt. No clock register
 // injection, guessed growth, skip around time of day, or legacy replay.
 let lastWrite=-Infinity;
 while(at<target){
  const until=performance.now()+frameBudgetMs;
  do {
   const span=Math.min(nativeSliceMs,target-at);
   candidate.tick(span*1000);
   at+=span;
  } while(at<target && performance.now()<until);
  active();
  if(at===target || performance.now()-lastWrite>=shadowPeriodMs){
   const state=await candidate.save();
   active();
   head=await commit(state,at,head);
   if(!head)throw Error('The T7 save changed while replaying. Reopen to load the latest checkpoint.');
   lastWrite=performance.now();
   onProgress(at);
  }
  if(at<target)await new Promise(r=>setTimeout(r,0));
  active();
 }
 return head;
}
