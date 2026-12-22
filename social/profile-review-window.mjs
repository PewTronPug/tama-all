// Elapsed review lifetime never extends on wall-clock rewind, delayed IDB,
// background timer throttling or a later retry. This is local-only policy.
export function createProfileReviewWindow({wall=()=>Date.now(),mono=()=>performance.now(),ttl=60000}={}){
 if(!Number.isSafeInteger(ttl)||ttl<1||ttl>60000)throw Error('Invalid review lifetime.');
 const startedWall=wall(),startedMono=mono();let terminal=false;
 const wallDeadline=startedWall+ttl,monoDeadline=startedMono+ttl;
 function open(){
  if(terminal)return false;
  const w=wall(),m=mono();
  if(![startedWall,startedMono,w,m].every(Number.isFinite)||w<startedWall||m<startedMono||w>=wallDeadline||m>=monoDeadline){terminal=true;return false;}
  return true;
 }
 return Object.freeze({open,remaining(){if(!open())return 0;return Math.max(0,Math.min(wallDeadline-wall(),monoDeadline-mono()));}});
}
