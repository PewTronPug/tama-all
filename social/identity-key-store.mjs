import {generateLocalProof,validateLocalProof} from './peer-proof.mjs';
// Never store private keys in cards/backups or game databases.
const DB='tama-social-identity-keys-v1',UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const checkOwner=(id,owns)=>{if(!UUID.test(id??'')||typeof owns!=='function'||!owns())throw Error('Local identity changed.');};
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('keys');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function loadIdentityKey(id,owns=()=>true){
 checkOwner(id,owns);const db=await open();try{checkOwner(id,owns);const row=await new Promise((resolve,reject)=>{const r=db.transaction('keys').objectStore('keys').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});checkOwner(id,owns);
 if(!row)return null;const pair=await validateLocalProof(row);checkOwner(id,owns);return pair;
 }finally{db.close();}
}
export async function createIdentityKey(id,owns=()=>true){
 checkOwner(id,owns);const existing=await loadIdentityKey(id,owns);if(existing)return existing;
 const pair=await generateLocalProof();checkOwner(id,owns);const db=await open();try{checkOwner(id,owns);const stored=await new Promise((resolve,reject)=>{
  const tx=db.transaction('keys','readwrite'),s=tx.objectStore('keys'),r=s.get(id);let result,err;
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(err??tx.error??Error('Identity key write aborted.'));
  r.onsuccess=()=>{try{checkOwner(id,owns);result=r.result??pair;if(!r.result)s.add(pair,id);}catch(e){err=e;tx.abort();}};
 });checkOwner(id,owns);return await validateLocalProof(stored);
 }finally{db.close();}
}
export async function forgetIdentityKey(id,fingerprint,owns=()=>true){
 checkOwner(id,owns);const db=await open();try{checkOwner(id,owns);return await new Promise((res,rej)=>{const t=db.transaction('keys','readwrite'),s=t.objectStore('keys'),r=s.get(id);let e;t.oncomplete=()=>res(true);t.onabort=()=>rej(e??t.error??Error('Identity key removal aborted.'));
  r.onsuccess=()=>{try{checkOwner(id,owns);if(!r.result||r.result.proof.fingerprint!==fingerprint)throw Error('Identity key changed. Review again.');s.delete(id);}catch(err){e=err;t.abort();}};
 });}finally{db.close();}
}
export async function identityFingerprint(id,owns=()=>true){
 checkOwner(id,owns);const db=await open();try{checkOwner(id,owns);const row=await new Promise((res,rej)=>{const r=db.transaction('keys').objectStore('keys').get(id);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});checkOwner(id,owns);return row?.proof?.fingerprint??null;}finally{db.close();}
}
