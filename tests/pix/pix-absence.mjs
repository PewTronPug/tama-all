export const PIX_REPLAY_CHUNK_MS = 15_000;
const STEP_US = 5_000;
const YIELD_EVERY = 80;
const WORK_SLICE_MS = 120;
const PROGRESS_EVERY = 200;
const nextTurn = () => new Promise(ok => setTimeout(ok, 0));

// Floor only the final sub-tick remainder; chunks do not cap the total gap.
export function planPixReplay(savedAt, targetAt) {
  if (!Number.isSafeInteger(savedAt) || !Number.isSafeInteger(targetAt) ||
      savedAt < 0 || targetAt < savedAt) return null;
  const wholeMs = Math.floor((targetAt-savedAt)/(STEP_US/1000)) * (STEP_US/1000);
  return {from:savedAt, through:savedAt+wholeMs, guestUs:wholeMs*1000};
}

// The candidate must be isolated. The caller commits the snapshot and
// watermark together, and discards the candidate on cancellation/failure.
export async function replayPixAbsence(plan, {tick, wake, snapshot, signal, yieldHost=nextTurn, onProgress=()=>{}, onHeartbeat=()=>{}, now=()=>performance.now()}) {
  if (!plan || !Number.isSafeInteger(plan.guestUs) || plan.guestUs<0 ||
      plan.guestUs%STEP_US!==0 || plan.guestUs>PIX_REPLAY_CHUNK_MS*1000 || !Number.isSafeInteger(plan.from) || plan.from<0 ||
      !Number.isSafeInteger(plan.through) || (plan.through-plan.from)*1000!==plan.guestUs)
    throw new RangeError('Invalid Pix replay chunk');
  let left=plan.guestUs, count=0, batch=0, wakes=0, sliceStarted=now();
  signal?.throwIfAborted();
  while(left>0) {
    const us=Math.min(left,STEP_US);
    tick(us);
    if(wake())wakes++;
    left-=us;
    count++; batch++;
    if(count%PROGRESS_EVERY===0)onProgress((plan.guestUs-left)/1000);
    if(left>0&&(batch>=YIELD_EVERY||now()-sliceStarted>=WORK_SLICE_MS)) {
      onHeartbeat();
      await yieldHost();
      signal?.throwIfAborted();
      batch=0; sliceStarted=now();
    }
  }
  signal?.throwIfAborted();
  const state=await snapshot();
  signal?.throwIfAborted();
  return {state,from:plan.from,through:plan.through,wakes};
}
