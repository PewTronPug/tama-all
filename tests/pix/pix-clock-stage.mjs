import {commitPixReplay} from './pix-clock-commit.mjs';
import {planPixReplay} from './pix-absence.mjs';

// The old checkpoint stays authoritative until a single read/write transaction wins.
// Caller retains ownership checks through the next adoption and frees if superseded.
export async function stagePixClock({db,row,id,romHash,through,createCandidate,signal,owns=()=>true,onCommitted=()=>{},onProgress=()=>{},timeoutMs}){
  const from=row?.pixClockThrough;
  const plan=planPixReplay(from,through);
  if(row?.id!==id||row?.model!=='pix'||row?.romHash!==romHash||
     !row?.pixStorageRevision||!(row.state instanceof ArrayBuffer)||!row.state.byteLength||
     !plan||plan.guestUs===0) return null;
  function check(){signal?.throwIfAborted();if(!owns())throw new DOMException('Pix session changed','AbortError');}
  check();
  const candidate=await createCandidate();
  let retained=false;
  try{
    check();
    const replay=await candidate.replayClock({state:new Uint8Array(row.state),from,through:plan.through,signal,timeoutMs:timeoutMs??Math.min(150_000,Math.max(5500,4000+2.5*(plan.through-from))),
      onProgress:elapsed=>{if(!signal?.aborted&&owns())onProgress(elapsed,plan.through-from);}});
    check();
    if(replay.from!==from||replay.through!==plan.through)throw Error('Unexpected Pix clock watermark');
    const checkpoint=await commitPixReplay(db,{id,romHash,revision:row.pixStorageRevision,from,through:plan.through,state:replay.state,signal});
    if(!checkpoint)return null;
    onCommitted(checkpoint);
    // A committed checkpoint stays valid even if the foreground was subsequently lost.
    check();
    retained=true;
    return {candidate,checkpoint,wakes:replay.wakes};
  }finally{if(!retained)candidate.free();}
}
