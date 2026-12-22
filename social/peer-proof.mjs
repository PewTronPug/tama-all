// Optional locally pinned identity. Proof authenticates possession of a reviewed
// public key and every message, not legal identity or secrecy from a relay.
const encoder=new TextEncoder();
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const proofAlgorithm='ECDSA-P256-SHA256';
const suite={name:'ECDSA',hash:'SHA-256'};
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function decode(s,n){if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s)||s.length!==Math.ceil(n*4/3))throw Error('Invalid proof encoding.');const b=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));if(b.length!==n||b64(b)!==s)throw Error('Noncanonical proof encoding.');return b;}
const digest=async bytes=>b64(await crypto.subtle.digest('SHA-256',bytes));
export function proofShape(proof){if(!proof||Object.keys(proof).sort().join(',')!=='algorithm,fingerprint,publicKey'||proof.algorithm!==proofAlgorithm||decode(proof.publicKey,65)[0]!==4)throw Error('Invalid pinned public key.');decode(proof.fingerprint,32);return Object.freeze({...proof});}
export async function verifiedPublic(proof){const p=proofShape(proof),raw=decode(p.publicKey,65);if(await digest(raw)!==p.fingerprint)throw Error('Public key fingerprint mismatch.');return crypto.subtle.importKey('raw',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);}
export async function generateLocalProof(){
 const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
 if(keys.privateKey.extractable)throw Error('Private identity key must not be exportable.');
 const raw=new Uint8Array(await crypto.subtle.exportKey('raw',keys.publicKey));const proof={algorithm:proofAlgorithm,publicKey:b64(raw),fingerprint:await digest(raw)};
 return Object.freeze({privateKey:keys.privateKey,proof:proofShape(proof)});
}
export async function validateLocalProof(pair){
 if(!pair?.privateKey||pair.privateKey.extractable||pair.privateKey.type!=='private'||pair.privateKey.algorithm?.name!=='ECDSA'||pair.privateKey.algorithm?.namedCurve!=='P-256')throw Error('Local identity key unavailable.');
 const pub=await verifiedPublic(pair.proof),challenge=encoder.encode('Tama All local key consistency v1');
 const sign=await crypto.subtle.sign(suite,pair.privateKey,challenge);
 if(!await crypto.subtle.verify(suite,pub,sign,challenge))throw Error('Pinned key does not match local private key.');
 return pair;
}
function canonical(raw){if(typeof raw!=='string'||encoder.encode(raw).length>4096)throw Error('Proof frame too large.');const p=JSON.parse(raw);if(!Array.isArray(p)||JSON.stringify(p)!==raw)throw Error('Noncanonical proof frame.');return p;}
// Each new connection gets fresh nonces. Roles prevent reflecting a valid proof
// into the opposite direction, and the signed transcript binds session and peer.
export function createPinnedSession({room,ownId,peerId,role,transport,local,peerProof,peerPublic,send,owns=()=>true}){
 if(![room,ownId,peerId].every(x=>UUID.test(x??''))||ownId===peerId||!['offer','answer'].includes(role)||!['direct','relay','secure-relay'].includes(transport)||typeof send!=='function')throw Error('Invalid pinned session identity.');
 const ownProof=proofShape(local.proof),peer=proofShape(peerProof);if(ownProof.fingerprint===peer.fingerprint)throw Error('Peer key is the local key.');
 const otherRole=role==='offer'?'answer':'offer',nonce=b64(crypto.getRandomValues(new Uint8Array(32)));let remoteNonce=null,transcript=null,sent=false,proofSent=false,remoteVerified=false;
 const check=()=>{if(!owns())throw Error('Pinned connection expired.');};
 const emit=p=>{check();const raw=JSON.stringify(p);if(encoder.encode(raw).length>4096)throw Error('Signed frame too large.');send(raw);};
 const ready=()=>proofSent&&remoteVerified;
 const signedBytes=(domain,who,raw=null)=>encoder.encode(JSON.stringify([transcript,domain,who,raw]));
 async function start(){check();if(sent)throw Error('Pinned handshake already started.');sent=true;emit([1,'tama-pin-nonce',room,ownId,peerId,role,ownProof.fingerprint,peer.fingerprint,nonce]);}
 async function handshake(raw){
  check();if(!sent||ready())throw Error('Unexpected proof stage.');const x=canonical(raw);
  if(x[0]===1&&x[1]==='tama-pin-nonce'){
   if(x.length!==9||remoteNonce!==null||x[2]!==room||x[3]!==peerId||x[4]!==ownId||x[5]!==otherRole||x[6]!==peer.fingerprint||x[7]!==ownProof.fingerprint||x[8]===nonce)throw Error('Wrong pinned peer or nonce.');
   decode(x[8],32);remoteNonce=x[8];const offer=role==='offer'?[ownId,ownProof.fingerprint,nonce]:[peerId,peer.fingerprint,remoteNonce],answer=role==='answer'?[ownId,ownProof.fingerprint,nonce]:[peerId,peer.fingerprint,remoteNonce];
   transcript=JSON.stringify([1,'tama-all/pin-proof',room,transport,...offer,...answer]);
   const signature=await crypto.subtle.sign(suite,local.privateKey,signedBytes('proof',role));check();proofSent=true;emit([1,'tama-pin-proof',role,b64(signature)]);return ready();
  }
  if(x[0]===1&&x[1]==='tama-pin-proof'&&x.length===4&&x[2]===otherRole&&transcript&&proofSent&&!remoteVerified){
   const valid=await crypto.subtle.verify(suite,peerPublic,decode(x[3],64),signedBytes('proof',otherRole));check();if(!valid)throw Error('Pinned peer signature failed.');remoteVerified=true;return ready();
  }
  throw Error('Pinned handshake refused.');
 }
 async function wrap(raw){check();if(!ready())throw Error('Pinned handshake incomplete.');const signature=await crypto.subtle.sign(suite,local.privateKey,signedBytes('frame',role,raw));check();const out=JSON.stringify([1,'tama-pin-frame',raw,b64(signature)]);if(encoder.encode(out).length>4096)throw Error('Signed frame too large.');return out;}
 async function unwrap(raw){check();if(!ready())throw Error('Pinned handshake incomplete.');const x=canonical(raw);if(x.length!==4||x[0]!==1||x[1]!=='tama-pin-frame'||typeof x[2]!=='string')throw Error('Missing pinned frame signature.');const valid=await crypto.subtle.verify(suite,peerPublic,decode(x[3],64),signedBytes('frame',otherRole,x[2]));check();if(!valid)throw Error('Signed message refused.');return x[2];}
 return Object.freeze({start,handshake,wrap,unwrap,ready});
}
