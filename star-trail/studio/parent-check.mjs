const form=document.querySelector('#starParents');
const status=document.querySelector('#starParentStatus');
const btn=document.querySelector('#starCheckParents');
function get(id){return document.querySelector('#'+id).files[0];}
form.addEventListener('submit',async event=>{
 event.preventDefault();btn.disabled=true;status.textContent='Checking two disposable adults…';
 try {
  const files=['starParentARom','starParentASave','starParentBRom','starParentBSave'].map(get);
  if(files.some((f,i)=>!f||(i%2===0?f.size!==8388608:f.size<=8388608||f.size>41943040)))
   throw Error('Choose an 8 MiB firmware image and matching awake-adult backup for each parent.');
  const [ar,as,br,bs]=await Promise.all(files.map(f=>f.arrayBuffer()));
  const result=await new Promise((resolve,reject)=>{
   const w=new Worker(new URL('./parent-check-worker.mjs',import.meta.url),{type:'module'});
   const finish=()=>{clearTimeout(timer);w.terminate();};
   const timer=setTimeout(()=>{finish();reject(Error('Parent check timed out. Your files were not changed.'));},20000);
   w.onerror=()=>{finish();reject(Error('The separate parent verifier could not start.'));};
   w.onmessage=({data})=>{finish();if(data?.ok)resolve(data);else reject(Error(data?.message??'Parent check failed.'));};
   w.postMessage({a:{rom:ar,save:as},b:{rom:br,save:bs}},[ar,as,br,bs]);
  });
  status.textContent='Two awake adults verified: '+result.a.edition+' (generation '+result.a.generation+
   ') and '+result.b.edition+' (generation '+result.b.generation+'). This checks the parents only; marriage and inherited genes are not verified.';
 }catch(error){status.textContent=error.message||String(error);}
 finally{btn.disabled=false;}
});
