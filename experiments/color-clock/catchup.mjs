// A long replay is tied to its original save revision. Only final promotion
// replaces the playable row; a cancelled browser can resume its partial work.
export const validStamp=x=>Number.isSafeInteger(x)&&x>=0;
export function validProgress(p,base,end,replayStart=base.stamp){
  return !!p&&p.base===base.rev&&validStamp(p.stamp)&&(p.replayStart??base.stamp)===replayStart&&p.stamp>replayStart&&p.stamp<=end&&
    p.bytes instanceof Uint8Array&&p.bytes.byteLength>0;
}

export async function restoreAndReplay({open,store,base,key,end,live=()=>true,now=()=>performance.now(),
  pause=()=>new Promise(r=>setTimeout(r,0)),progress=()=>{},checkpointEvery=5000,pauseSignal,latestTarget=()=>null,ignoreThrough=null,modeRev}){
  if(!validStamp(base.stamp)||!validStamp(end)||end<base.stamp)
    throw Error('The phone clock moved backwards. The test save is unchanged.');
  const interrupted=()=>new DOMException('Clock test interrupted. Reopen to continue.','AbortError');
  const otherTab=()=>Error('Another tab changed this test save. Close the extra tab and reopen.');
  const replayStart=validStamp(ignoreThrough)?Math.max(base.stamp,Math.min(end,ignoreThrough)):base.stamp;
  let core=await open(), cursor=replayStart;
  const settings={modeRev,replayStart};
  const paused=async()=>{
    if(!pauseSignal?.aborted)return;
    // Explicit pause, unlike page destruction, can try a final quiet snapshot.
    // Only the journal may move. If this boundary is unsafe or a newer journal
    // already exists, the previous safe journal is never deleted.
    if(cursor>replayStart&&live()){
      const candidate=core.capture();
      if(candidate&&!await store.stage(key,base,cursor,candidate,settings))throw otherTab();
    }
    throw pauseSignal.reason;
  };
  const p=await store.getProgress(key);
  if(validProgress(p,base,end,replayStart)){
    try{core.restore(p.bytes);cursor=p.stamp;}
    catch{core=await open();if(!await store.dropProgress(key,base,p.rev,settings))throw otherTab();}
  }
  if(cursor===replayStart)core.restore(base.bytes);
  await paused();
  let deadline=now()+12, nextSave=now()+checkpointEvery;
  while(true){
    if(!live())throw interrupted();
    if(cursor===end){
      // Include time spent catching up without committing intermediate playable
      // heads. A user's pause still keeps the same pre-launch playable row.
      const later=latestTarget();
      if(validStamp(later)&&later-end>=2500){end=later;}
      else break;
    }
    // Preserve the existing 8 ms execution cadence and guest-side events.
    const step=Math.min(8,end-cursor); core.tick(step*1000); cursor+=step;
    if(now()>=deadline){
      if(!live())throw interrupted();
      await paused();
      progress(cursor-replayStart,end-replayStart);
      if(now()>=nextSave&&cursor<end){
        const candidate=core.capture();
        if(candidate&&!await store.stage(key,base,cursor,candidate,settings))throw otherTab();
        nextSave=now()+checkpointEvery;
      }
      await pause();await paused();deadline=now()+12;
    }
  }
  if(!live())throw interrupted();
  await paused();
  if(end===base.stamp)return {core,cursor,row:base};
  const bytes=core.capture();
  if(!bytes)throw Error('Could not safely save the result. The previous test save is unchanged.');
  let row;
  try{row=await store.put(key,base,end,bytes,{signal:pauseSignal,modeRev});}
  catch(error){await paused();throw error;}
  if(!row)throw otherTab();
  return {core,cursor,row};
}
