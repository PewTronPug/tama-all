export const classicCaptureField = model => ({p1:'p1CapturedAt',p2:'p2CapturedAt'})[model];

const MAX_REPLAY_MS = 60_000;
const validMarker=value=>Number.isSafeInteger(value)&&value>=0;

export async function replayClassicCheckpoint(core,saved,now,commit,{signal}={}){
  const field=classicCaptureField(saved.model);
  if(!field||saved[field]===undefined)return 0;
  if(!validMarker(saved[field])||!validMarker(now))
    throw Error('Classic checkpoint capture time is invalid. The saved checkpoint was kept.');
  const elapsed=now-saved[field];
  if(elapsed<0||elapsed>MAX_REPLAY_MS)
    throw Error('Classic clock replay supports up to 60 seconds without a clock rollback. The saved checkpoint was kept.');
  if(elapsed===0)return 0;
  for(let advanced=0;advanced<elapsed;){
    signal?.throwIfAborted();
    const step=Math.min(100,elapsed-advanced);
    core.tick(step*1000);
    advanced+=step;
    if(advanced<elapsed&&advanced%1000===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  signal?.throwIfAborted();
  const state=core.save();
  signal?.throwIfAborted();
  await commit({...saved,state:state.buffer.slice(state.byteOffset,state.byteOffset+state.byteLength),
    [field]:now,updated:now});
  signal?.throwIfAborted();
  return elapsed;
}

export async function replaceClassicCheckpoint(db,previous,next){
  const field=classicCaptureField(previous.model);
  const database=await db;
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('saves','readwrite'),store=tx.objectStore('saves');
    let failure;
    const request=store.get(previous.id);
    request.onsuccess=()=>{
      const current=request.result;
      const oldBytes=new Uint8Array(previous.state);
      const newBytes=current?.state instanceof ArrayBuffer?new Uint8Array(current.state):null;
      if(current?.model!==previous.model||current.romHash!==previous.romHash||current[field]!==previous[field]||
        current.updated!==previous.updated||newBytes?.length!==oldBytes.length||
        !oldBytes.every((byte,i)=>byte===newBytes[i])){
        failure=Error('Another session changed this Classic checkpoint. Reopen to use the latest save.');
        tx.abort();
        return;
      }
      store.put(next);
    };
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(failure??tx.error??Error('Classic checkpoint write aborted.'));
    tx.onerror=()=>{};
  });
}
