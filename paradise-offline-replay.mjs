// Local experiment: native guest cadence from the existing Paradise clock path.
const STEP=16, BOUNDARY=15_000, EVERY_WALL_MS=3000;
const stamp=n=>Number.isSafeInteger(n)&&n>=0;
export async function replayParadiseShadow({open,base,target,journal,commit,signal,owns=()=>true,onProgress=()=>{},onStage=()=>{},clock=()=>performance.now()}){
  const guard=()=>{signal?.throwIfAborted();if(!owns())throw new DOMException('Paradise catch-up interrupted','AbortError');};
  guard();
  if(!stamp(base?.capturedAt)||!stamp(target)||target<base.capturedAt||!base?.storageRevision)
    throw Error('Paradise save clock is invalid. The previous save is unchanged.');
  const start=base.capturedAt;let cursor=start,core=await open();
  try{
    const partial=await journal.read(base.storageRevision);
    if(partial?.base===base.storageRevision&&stamp(partial.at)&&partial.at>start&&partial.at<=target&&
      (partial.at-start)%BOUNDARY===0&&partial.state instanceof Uint8Array){
      try{core.restore(partial.state);cursor=partial.at;}
      catch{core.free();core=await open();}
    }
    if(cursor===start)core.restore(new Uint8Array(base.state));
    let deadline=clock()+24,lastWall=clock(),lastStage=cursor;
    guard();
    if(cursor===target&&target===start)return {core,row:base,elapsedMs:0};
    while(cursor<target){
      const end=cursor+Math.min(target-cursor,BOUNDARY-(cursor-start)%BOUNDARY);
      while(cursor<end){
        const n=Math.min(STEP,end-cursor);
        core.tick(n*1000);cursor+=n;
        if(clock()>=deadline){onProgress(cursor-start,target-start);await new Promise(r=>setTimeout(r,0));guard();deadline=clock()+24;}
      }
      guard();
      if(cursor<target&&(lastStage===start||clock()-lastWall>=EVERY_WALL_MS)){
        await journal.stage(base.storageRevision,cursor,core.save(),signal);
        lastStage=cursor;lastWall=clock();await onStage(cursor);guard();
      }
    }
    guard();
    const row=await commit(core.save(),cursor,base,signal);
    if(!row)throw Error('Paradise changed in another tab. Reopen it to use the latest checkpoint.');
    // Promotion is durable and revision-keyed; cleanup cannot affect the next save.
    try{await journal.clear(base.storageRevision);}catch{}
    return {core,row,elapsedMs:cursor-start};
  }catch(e){core.free();throw e;}
}
