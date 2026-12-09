const MAX_GAP = 300_000;
const SAVE_INTERVAL = 15_000;
const QUANTUM = 16;
export async function stageParadiseClock({candidate,saved,target,commit,signal,owns,onProgress=()=>{}}){
  const valid=()=>{signal?.throwIfAborted();if(!owns())throw new DOMException('Paradise launch interrupted. Launch again.','AbortError');};
  valid();
  const start=saved.capturedAt;
  if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(target))return null;
  const gap=target-start;
  if(!gap)return null;
  if(gap<0)throw Error('This save is newer than the device clock. Correct the clock and launch again.');
  if(gap>MAX_GAP)throw Error('This test build can resume up to five minutes. The saved game is unchanged.');
  let done=0,batch=performance.now(),head=saved;
  while(done<gap){
    const edge=Math.min(gap,done+SAVE_INTERVAL);
    while(done<edge){
      const ms=Math.min(QUANTUM,edge-done);
      candidate.tick(ms*1000);
      done+=ms;
      if(performance.now()-batch>=24&&done<edge){
        onProgress(done,gap);await new Promise(resolve=>setTimeout(resolve,0));
        valid();batch=performance.now();
      }
    }
    valid();
    const state=await candidate.save();
    valid();
    const row=await commit(state,start+done,head);
    if(!row)throw Error('Paradise checkpoint changed. Launch again to use the latest save.');
    head=row;
    valid();
  }
  return {row:head,elapsedMs:gap};
}
