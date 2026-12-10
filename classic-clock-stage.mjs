export const classicClockModel = model => model === 'p1' || model === 'p2';
export const CLASSIC_MAX_MS = 35 * 60 * 1000;
const CHECKPOINT_MS = 15_000;
const MARKER = value => Number.isSafeInteger(value) && value >= 0;

export async function stageClassicClock({candidate,saved,target,commit,signal,owns,onProgress=()=>{}}) {
  const valid=()=>{
    signal?.throwIfAborted();
    if(!owns())throw new DOMException('Classic launch interrupted. Open the same game to resume.','AbortError');
  };
  valid();
  if (!classicClockModel(saved?.model) || !MARKER(saved.capturedAt)) return null;
  if (!MARKER(target) || target < saved.capturedAt) throw Error('Device clock is earlier than your save. Your checkpoint was kept.');
  const start=saved.capturedAt, gap=target-start;
  if (gap>CLASSIC_MAX_MS) throw Error('Classic clock catch-up supports 35 minutes. Resume from save to keep the saved clock.');
  if (!gap) return null;
  let done=0, head=saved, lastYield=performance.now();
  while(done<gap) {
    const edge=Math.min(gap,done+CHECKPOINT_MS);
    while(done<edge) {
      const step=Math.min(100,edge-done);
      candidate.tick(step*1000);
      done+=step;
      if(performance.now()-lastYield>20){
        onProgress(done,gap);
        await new Promise(resolve=>setTimeout(resolve,0));
        valid();
        lastYield=performance.now();
      }
    }
    valid();
    const state=await candidate.save();
    valid();
    const next=await commit(state,start+done,head);
    if(!next)throw Error('The checkpoint changed in another tab. Reopen the device to use the latest save.');
    head=next;
    valid();
    onProgress(done,gap);
  }
  return {row:head,elapsedMs:gap};
}
