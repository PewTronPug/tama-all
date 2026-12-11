export const LOCK_KEY='tama-all:kids-lock:v1';
const ATTEMPTS='tama-all:kids-attempts:v1';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const reHex=/^[0-9a-f]+$/;
const encode=s=>new TextEncoder().encode(s);
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(s.match(/../g),v=>Number.parseInt(v,16));
const recoveryFormat=s=>String(s).toUpperCase().replace(/[\s-]/g,'');
const newSalt=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const validPin=s=>typeof s==='string'&&/^\d{6,10}$/.test(s)&&!/^(\d)\1+$/.test(s);
const isHash=s=>typeof s==='string'&&s.length===64&&reHex.test(s);
const isSalt=s=>typeof s==='string'&&s.length===32&&reHex.test(s);
const safeId=/^[0-9a-f]{24}$/;
function valid(c){return c?.v===1&&typeof c.active==='boolean'&&safeId.test(c.profile||'')&&isHash(c.pinHash)&&isHash(c.recoveryHash)&&isSalt(c.pinSalt)&&isSalt(c.recoverySalt);}
export function getLock(storage=localStorage){
 const raw=storage.getItem(LOCK_KEY);
 if(raw===null)return null;
 let value;try{value=JSON.parse(raw);}catch{}
 if(!valid(value))return {active:true,invalid:true}; // don't reveal adult tools for malformed lock state
 return value;
}
async function hash(secret,salt){
 const raw=await crypto.subtle.importKey('raw',encode(secret),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:150000},raw,256));
}
const equal=(a,b)=>{let d=a.length^b.length;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
function newCode(){
 const a=crypto.getRandomValues(new Uint8Array(24));return Array.from(a,v=>alphabet[v&31]).join('').match(/.{4}/g).join('-');
}
export async function createLock(pin,{profile,active=false,rtc=false,sound=false}={},storage=localStorage){
 if(!validPin(pin))throw Error('Choose 6–10 digits, not the same digit repeated.');
 const prior=getLock(storage);
 if(prior?.active)throw Error('Unlock Kids Mode before changing parent settings.');
 const recovery=newCode(),pinSalt=newSalt(),recoverySalt=newSalt();
 const [pinHash,recoveryHash]=await Promise.all([hash(pin,pinSalt),hash(recoveryFormat(recovery),recoverySalt)]);
 if(getLock(storage)?.active)throw Error('Kids Mode is already locked.');
 const next={v:1,active,profile:profile??prior?.profile??hex(crypto.getRandomValues(new Uint8Array(12))),rtc:rtc===true,sound:sound===true,pinSalt,recoverySalt,pinHash,recoveryHash};
 if(!valid(next))throw Error('Invalid profile.');
 const stored=JSON.stringify(next);storage.setItem(LOCK_KEY,stored);
 if(storage.getItem(LOCK_KEY)!==stored)throw Error('This browser could not keep the parent lock.');
 storage.removeItem(ATTEMPTS);
 return {recovery,config:next};
}
export function enableKids({rtc,sound},storage=localStorage){
 const cfg=getLock(storage);if(!valid(cfg)||cfg.active)throw Error('Set or unlock the parent PIN first.');
 const next={...cfg,active:true,rtc:rtc===true,sound:sound===true};storage.setItem(LOCK_KEY,JSON.stringify(next));return next;
}
function readAttempts(storage,now){
 let m;try{m=JSON.parse(storage.getItem(ATTEMPTS)??'null');}catch{}
 if(!Number.isSafeInteger(m?.count)||m.count<0||!Number.isSafeInteger(m.until)||m.until<0)return {count:0,until:0};
 return m.until&&now>=m.until?{count:0,until:0}:m;
}
let checking=false;
export async function unlockKids(secret,{recovery=false,now=Date.now}={},storage=localStorage){
 const cfg=getLock(storage);if(!valid(cfg)||!cfg.active)return {ok:false,kind:'inactive'};
 if(checking)return {ok:false,kind:'busy'};
 const attempts=readAttempts(storage,now());
 if(!recovery&&attempts.until>now())return {ok:false,kind:'cooldown',seconds:Math.ceil((attempts.until-now())/1000)};
 checking=true;
 try{
  const input=recovery?recoveryFormat(secret):String(secret);
  const shaped=recovery?/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{24}$/.test(input):/^\d{6,10}$/.test(input);
  const digest=shaped?await hash(input,recovery?cfg.recoverySalt:cfg.pinSalt):'';
  const live=getLock(storage);
  if(!valid(live)||!live.active||live.pinHash!==cfg.pinHash||live.profile!==cfg.profile)return {ok:false,kind:'inactive'};
  if(!shaped||!equal(digest,recovery?cfg.recoveryHash:cfg.pinHash)){
   const entries=readAttempts(storage,now()),count=entries.count+1,until=count>=5?now()+60000:0;
   storage.setItem(ATTEMPTS,JSON.stringify({count,until}));
   return {ok:false,kind:until&&!recovery?'cooldown':'incorrect',seconds:until?60:0};
  }
  storage.setItem(LOCK_KEY,JSON.stringify({...live,active:false}));storage.removeItem(ATTEMPTS);return {ok:true};
 }finally{checking=false;}
}
