// Read-only diagnostics: descriptors hint at an API shape, never at a verified
// wire or edition. No UART method is invoked and no write API exists here.
export const PARADISE_WIRE_PATHS=Object.freeze({
 'inspect-uart':Object.freeze({mode:'read-only',neonRequired:false}),
 gift:Object.freeze({mode:'locked',neonRequired:false}),
 playdate:Object.freeze({mode:'locked',neonRequired:false}),
 food:Object.freeze({mode:'locked',neonRequired:true}),
 invite:Object.freeze({mode:'locked',neonRequired:true}),
});
const profile=model=>model==='paradise'?'paradise':model==='my-lab'||model==='mylab'?'mylab':null;
const locks=()=>({nativeUartObservable:false,editionVerified:false,paradiseEdition:null,nativeWriteAllowed:false});
function desc(core,key){
 let p=core;
 try{
  for(let depth=0;p&&(typeof p==='object'||typeof p==='function')&&depth<12;depth++){
   const found=Object.getOwnPropertyDescriptor(p,key);
   if(found)return found;
   p=Object.getPrototypeOf(p);
  }
 }catch{}
 return null;
}
function safeRead(core,name){
 try{
  const fn=desc(core,name)?.value;
  if(typeof fn!=='function')return null;
  const v=Reflect.apply(fn,core,[]);
  if(typeof v==='bigint')return v>=0n&&v<=BigInt(Number.MAX_SAFE_INTEGER)?Number(v):null;
  return Number.isSafeInteger(v)&&v>=0?v:null;
 }catch{return null;}
}
export function readParadiseUartDiagnostics(core,{model}={}){
 const id=profile(model), uartNames=['wire_status','wire_take','wire_rx','wire_clear'];
 const uartApiMembers=Object.freeze(Object.fromEntries(uartNames.map(n=>[n,Boolean(id&&desc(core,n))])));
 return Object.freeze({model:id,uartApiMembers,
  rtcSeconds:id?safeRead(core,'rtc_seconds'):null,programCounter:id?safeRead(core,'program_counter'):null,executionCycles:id?safeRead(core,'execution_cycles'):null,...locks()});
}
export function requireParadiseWireLock(input){
 const model=profile(input?.model), action=input?.action;
 if(!model||typeof action!=='string'||!Object.hasOwn(PARADISE_WIRE_PATHS,action))
  throw new TypeError('Locked: choose a supported Paradise/My Lab diagnostic route.');
 const path=PARADISE_WIRE_PATHS[action];
 if(path.neonRequired)
  throw Error('Locked: '+(action==='food'?'Send Food':'Lab Invite')+' requires independently verified Neon Planets identity and native receive evidence.');
 if(action!=='inspect-uart')
  throw Error('Locked: native '+(action==='gift'?'gift':'playdate')+' behavior has not been verified.');
 return Object.freeze({model,action,mode:path.mode,...locks()});
}
