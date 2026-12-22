/* Shared classic/ES module-compatible signed wake envelope.
 * A wake is NOT a live invitation, native playdate, or permission to mutate a game.
 * Future authenticated push relay may deliver it; no sender is configured here. */
(()=>{'use strict';
 const g=globalThis,enc=new TextEncoder(),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
 const editions=new Set(['Land','Water','Sky','Jade Forest','Tropics','Glacier','Neon Planets']);
 const suite={name:'ECDSA',hash:'SHA-256'};
 const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 function decode(s,n){if(typeof s!=='string'||s.length!==Math.ceil(n*4/3)||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid wake signature encoding.');const b=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));if(b.length!==n||b64(b)!==s)throw Error('Noncanonical wake encoding.');return b;}
 function shape(payload,now){
  if(!payload||Object.keys(payload).sort().join(',')!=='edition,expires,from,id,issuedAt,kind,room,signature,to,v'||payload.kind!=='tama-social-wake'||payload.v!==1||![payload.id,payload.room,payload.from,payload.to].every(x=>typeof x==='string'&&uuid.test(x))||payload.from===payload.to||!editions.has(payload.edition)||!Number.isSafeInteger(payload.issuedAt)||!Number.isSafeInteger(payload.expires)||payload.issuedAt>now||payload.expires<=now||payload.expires-payload.issuedAt<=0||payload.expires-payload.issuedAt>60000)throw Error('Invalid, stale or mismatched signed wake.');
  decode(payload.signature,64);return Object.freeze({...payload});
 }
 function canonical(v){return enc.encode(JSON.stringify(['tama-social-wake-v1',v.id,v.room,v.from,v.to,v.edition,v.issuedAt,v.expires]));}
 async function sign({id,room,from,to,edition,issuedAt=Date.now(),expires=issuedAt+60000,privateKey}){
  const fields={kind:'tama-social-wake',v:1,id,room,from,to,edition,issuedAt,expires,signature:b64(new Uint8Array(64))};shape(fields,Date.now());
  const signature=await crypto.subtle.sign(suite,privateKey,canonical(fields));return Object.freeze({...fields,signature:b64(signature)});
 }
 async function verify(payload,proof,now=Date.now()){
  const v=shape(payload,now);if(!proof||proof.algorithm!=='ECDSA-P256-SHA256')throw Error('A pinned friend key is required.');
  const raw=decode(proof.publicKey,65);if(raw[0]!==4||b64(await crypto.subtle.digest('SHA-256',raw))!==proof.fingerprint)throw Error('Pinned wake key mismatch.');
  const key=await crypto.subtle.importKey('raw',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify(suite,key,decode(v.signature,64),canonical(v)))throw Error('Wake signature refused.');
  return v;
 }
 g.TamaSocialWake=Object.freeze({shape,sign,verify});
})();
