// Keep the existing game open unless its normal save path acknowledges a durable checkpoint.
export async function prepareLabHandoff({hasCore,hasRom,save,current,suspend=()=>()=>{}}) {
 if(hasCore&&!hasRom)return 'blocked';
 if(!current())return 'stale';
 if(hasCore){
  // Freeze the guest before capturing. Otherwise its last frames can run
  // after save capture and disappear when the host frees the session.
  const resume=suspend();let committed=false;
  try {
   const result=await save();
   if(!current())return 'stale';
   if(result!==true)return 'blocked';
   committed=true;
  } finally {
   if(!committed&&current())resume();
  }
 }
 return 'ready';
}
