const MAX_GAP = 360_000;
const LEGACY_BOUNDARY = 15_000;
const MAX_UNCOMMITTED_GAME_MS = 60_000;
const MAX_UNCOMMITTED_WALL_MS = 450;
const QUANTUM = 16;
export async function stageParadiseClock({
  candidate,saved,target,commit,signal,owns,onProgress=()=>{},onMetrics=()=>{},
  clock=()=>performance.now(),yieldFrame=()=>new Promise(resolve=>setTimeout(resolve,0))
}){
  const valid=()=>{signal?.throwIfAborted();if(!owns())throw new DOMException('Paradise launch interrupted. Launch again.','AbortError');};
  valid();
  const start=saved.capturedAt;
  if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(target))return null;
  const gap=target-start;
  if(!gap)return null;
  if(gap<0)throw Error('This save is newer than the device clock. Correct the clock and launch again.');
  if(gap>MAX_GAP)throw Error('This test build can resume up to six minutes. The saved game is unchanged.');
  const begin=clock();
  let done=0,batch=begin,lastSavedWall=begin,lastSavedGame=0,head=saved;
  let writes=0,checkpointMs=0;
  while(done<gap){
    // Keep the exact old tick partition, even when skipping an IndexedDB write.
    const edge=Math.min(gap,done+LEGACY_BOUNDARY);
    while(done<edge){
      const ms=Math.min(QUANTUM,edge-done);
      candidate.tick(ms*1000);done+=ms;
      if(clock()-batch>=24&&done<edge){
        onProgress(done,gap);await yieldFrame();
        valid();batch=clock();
      }
    }
    valid();
    const elapsedWall=clock()-lastSavedWall;
    const mustSave=done===gap||writes===0||done-lastSavedGame>=MAX_UNCOMMITTED_GAME_MS||elapsedWall>=MAX_UNCOMMITTED_WALL_MS;
    if(!mustSave)continue;
    const writeStart=clock();
    const state=await candidate.save();
    valid();
    const row=await commit(state,start+done,head);
    if(!row)throw Error('Paradise checkpoint changed. Launch again to use the latest save.');
    head=row;writes++;lastSavedGame=done;lastSavedWall=clock();checkpointMs+=lastSavedWall-writeStart;
    valid();
  }
  onMetrics({writes,checkpointMs,totalMs:clock()-begin});
  return {row:head,elapsedMs:gap};
}
