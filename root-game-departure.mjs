// A root workspace/ROM selection may replace the active core only after its
// previous checkpoint commits. The owner callback is live through the await.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function saved(receipt,kidMode,legacyPix){
  if(receipt===true)return true;
  if(!kidMode||!receipt||typeof receipt!=='object')return false;
  return typeof receipt.revision==='string'&&uuid.test(receipt.revision)||
    legacyPix&&Number.isSafeInteger(receipt.revision)&&receipt.revision>0;
}
export async function prepareRootGameDeparture({session,protectedCheckpoint,current,pause,save,dispose,kidMode=false,legacyPix=false}){
  if(!current())return false;
  if(session&&!protectedCheckpoint){
    pause();
    if(!saved(await save(),kidMode,legacyPix)||!current())return false;
  }
  if(!current())return false;
  dispose();
  return true;
}
