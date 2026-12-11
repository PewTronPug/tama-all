const stamp=value=>Number.isSafeInteger(value)&&value>=0;
const conflict=()=>Error('The saved game or its clock replay changed in another tab. Reopen this device to use the latest save.');
export async function replayOfflineClock({candidate,saved,target,stepMs,journal,owns,signal,
  onProgress=()=>{},canRetrySave=()=>false,checkpointWallMs=3000,clock=()=>performance.now()}){
  const requireOwnership=()=>{
    signal?.throwIfAborted();
    if(!owns())throw new DOMException('Clock replay paused. Reopen the same game to resume.','AbortError');
  };
  requireOwnership();
  const base=saved?.capturedAt;
  if(!stamp(base))return null;
  if(!stamp(target)||target<base)throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
  if(base===target)return null;
  const record=await journal.read();
  if(!record)throw conflict();
  let cursor=base,rev=record.revision;
  const partial=record.checkpoint;
  if(partial&&stamp(partial.capturedAt)&&partial.capturedAt>base&&partial.capturedAt<=target&&
     (partial.capturedAt-base)%stepMs===0){
    try{await candidate.restore(new Uint8Array(partial.state));cursor=partial.capturedAt;}
    catch{await candidate.restore(new Uint8Array(saved.state));}
  }
  requireOwnership();onProgress(cursor-base,target-base);
  let deadline=clock()+20,checkpointAt=clock()+checkpointWallMs;
  // 4U uses native 16ms guest steps; P1/P2 retain their original 100ms cadence.
  // Checkpoints always land on complete steps and never round up the final gap.
  while(cursor<target){
    const ms=Math.min(stepMs,target-cursor);
    candidate.tick(ms*1000); cursor+=ms;
    const now=clock();
    if(now>=deadline){
      requireOwnership();
      if(cursor<target&&now>=checkpointAt){
        let state;
        try{state=await candidate.save();}
        catch(error){if(!canRetrySave(error))throw error;}
        requireOwnership();
        if(state){
          const staged=await journal.stage(state,cursor,rev);
          if(!staged)throw conflict();
          rev=staged.revision;
        }
        checkpointAt=clock()+(state?checkpointWallMs:150);
      }
      onProgress(cursor-base,target-base);
      await new Promise(resolve=>setTimeout(resolve,0));
      requireOwnership();deadline=clock()+20;
    }
  }
  requireOwnership();
  const state=await candidate.save();
  requireOwnership();
  const row=await journal.finish(state,cursor,rev);
  if(!row)throw conflict();
  return {row,elapsedMs:target-base};
}
