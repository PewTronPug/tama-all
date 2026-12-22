// Only an acknowledged durable save permits departure from a live unprotected
// Pix session. A deliberately protected fresh/recovery preview is discarded.
const revision=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const acknowledged=(result,kidMode)=>result===true||Boolean(kidMode&&result&&typeof result.revision==='string'&&revision.test(result.revision));
export async function preparePixDeparture({session,protectedCheckpoint,current,pause,save,dispose,kidMode=false}){
 if(!current())return false;
 if(session&&!protectedCheckpoint){
   pause();
   if(!acknowledged(await save(),kidMode)||!current())return false;
 }
 if(!current())return false;
 dispose();
 return true;
}
