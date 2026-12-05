let x;
globalThis.onmessage=async({data:m})=>{
 try {
  if(m.module){
   x=(await WebAssembly.instantiate(m.module)).exports;
   const ptr=x.params_ptr();
   new Uint8Array(x.memory.buffer,ptr,48).set(m.params);
   x.initialize(ptr);
   postMessage({ready:true});
  } else {
   if(!x||!Number.isInteger(m.start)||!Number.isInteger(m.count))throw Error();
   const result=x.search(m.start,1,m.count);
   // This replies only to the parent preparation worker, never to the page.
   postMessage(result>=0n?{candidate:Number(result)}:{searched:m.count});
  }
 } catch {postMessage({error:true});}
};
