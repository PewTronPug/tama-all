const MAX_GAP_MS=86_460_000, SHORT_COMMIT_MS=15_000, LONG_COMMIT_MS=300_000, STEP_MS=16;
export async function resumeFouruClock({candidate,saved,target,commit,owns,signal,onProgress=()=>{}}){
  const valid=()=>{signal?.throwIfAborted();if(!owns())throw new DOMException('4U launch interrupted','AbortError');};
  valid();
  const start=saved?.capturedAt;
  if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(target))return null;
  if(target<start)throw Error('This 4U save is newer than the device clock. Correct the clock and launch again.');
  const gap=target-start;
  if(gap>MAX_GAP_MS)throw Error('This local 4U build only catches up gaps up to 24 hours. Your save is unchanged.');
  let done=0,head=saved,deadline=performance.now()+20;
  const commitEvery=gap<=900_000?SHORT_COMMIT_MS:LONG_COMMIT_MS;
  while(done<gap){
    const edge=Math.min(gap,done+commitEvery);
    while(done<edge){
      const ms=Math.min(edge-done,STEP_MS);
      candidate.tick(ms*1000);done+=ms;
      if(performance.now()>=deadline){onProgress(done,gap);await new Promise(r=>setTimeout(r,0));valid();deadline=performance.now()+20;}
    }
    valid();
    let state;try{state=await candidate.save();}catch(error){if(done<gap&&/safe checkpoint/.test(error.message))continue;throw error;}
    valid();
    const committed=await commit(state,start+done,head);
    if(!committed)throw Error('4U save changed in another tab. Launch again.');
    head=committed;
    valid();
  }
  return {row:head,elapsedMs:gap};
}
