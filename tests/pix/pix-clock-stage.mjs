import {readPixReplayJournal,stagePixReplayJournal,finalizePixReplayJournal} from './pix-clock-commit.mjs?v=pix-combined-rtc-2-owned';
import {planPixReplay,PIX_REPLAY_CHUNK_MS} from './pix-absence.mjs?v=pix-combined-rtc-1';

// The original playable head is never modified by a partial replay.
// Parallel tabs race on the shadow cursor and final CAS, not on live game state.
export async function stagePixClock({db,row,id,romHash,model='pix',through,createCandidate,signal,owns=()=>true,onCommitted=()=>{},onProgress=()=>{},timeoutMs}){
  const initial=row?.pixClockThrough, plan=planPixReplay(initial,through);
  if(row?.id!==id||row?.model!==model||row?.romHash!==romHash||
     !row?.pixStorageRevision||!(row.state instanceof ArrayBuffer)||!row.state.byteLength||
     !plan||plan.through===initial) return null;
  function check(){signal?.throwIfAborted();if(!owns())throw new DOMException('Pix session changed','AbortError');}
  check();
  const identity={id,romHash,model,initial,revision:row.pixStorageRevision,signal,owns};
  const copy=await readPixReplayJournal(db,identity);
  if(!copy)return null;
  if(copy.shadow?.through>plan.through)
    throw Error('The device clock moved backwards. Original Pix save and catch-up progress are unchanged.');
  check();
  const candidate=await createCandidate();
  let retained=false, cursor={version:copy.shadow?.version??null,through:copy.shadow?.through??initial}, wakes=0, first=true;
  try{
    if(copy.shadow)onProgress(cursor.through-initial,plan.through-initial);
    do{
      check();
      const from=cursor.through,end=from+Math.min(PIX_REPLAY_CHUNK_MS,plan.through-from);
      // If the existing journal already reached this exact target, a zero-time
      // restore rebuilds the live worker without computing the interval again.
      const replay=await candidate.replayClock({state:first?new Uint8Array(copy.shadow?.state??copy.baseState):undefined,from,through:end,signal,
        timeoutMs,
        onProgress:elapsed=>{if(!signal?.aborted&&owns())onProgress(from-initial+elapsed,plan.through-initial);}});
      check();
      if(replay.from!==from||replay.through!==end)throw Error('Unexpected Pix clock watermark');
      if(end>from){
        const staged=await stagePixReplayJournal(db,{...identity,prior:cursor.version,from,through:end,state:replay.state});
        if(!staged)return null;
        cursor=staged;wakes+=replay.wakes;
      }
      first=false;
    }while(cursor.through<plan.through);
    check();
    const checkpoint=await finalizePixReplayJournal(db,{...identity,prior:cursor.version,through:plan.through});
    if(!checkpoint)return null;
    onCommitted(checkpoint);
    check();
    retained=true;
    return {candidate,checkpoint,wakes};
  }finally{if(!retained)candidate.free();}
}
