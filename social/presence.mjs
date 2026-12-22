// Local observation only; never asserts global online status from cached cards.
const DB='tama-social-presence-v1',UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('seen');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function noteSeen(id,transport,owns){
 if(typeof id!=='string'||!UUID.test(id)||!['direct','relay','secure-relay','configured-webrtc'].includes(transport)||typeof owns!=='function'||!owns())return false;
 const observedAt=Date.now();if(!Number.isSafeInteger(observedAt)||observedAt<0)throw Error('Invalid observation time.');
 const d=await open();try{return await new Promise((resolve,reject)=>{
  const t=d.transaction('seen','readwrite'),s=t.objectStore('seen');let written=false,error;
  t.oncomplete=()=>resolve(written);t.onabort=()=>reject(error??t.error??Error('Presence ownership changed.'));
  const check=()=>{if(!owns())throw Error('Presence ownership changed.');};
  try{check();const get=s.get(id);get.onsuccess=()=>{try{check();
   // Observation time is captured before asynchronous storage. A delayed
   // or rewound update may not overwrite a newer cached reachability record.
   if(get.result&&Number.isSafeInteger(get.result.at)&&get.result.at>=observedAt)return;
   const put=s.put({id,transport,at:observedAt},id);put.onsuccess=()=>{try{check();written=true;}catch(e){error=e;t.abort();}};
  }catch(e){error=e;t.abort();}};}catch(e){error=e;t.abort();}
 });}finally{d.close();}
}
export async function readSeen(){const d=await open();try{return await new Promise((resolve,reject)=>{const r=d.transaction('seen').objectStore('seen').getAll();r.onsuccess=()=>resolve(Object.fromEntries(r.result.map(x=>[x.id,x])));r.onerror=()=>reject(r.error);});}finally{d.close();}}
