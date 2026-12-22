import {readSmartCardBusDiagnostics,requireSmartWireLock} from '../companion/devices/smart-native-boundary.mjs';
const stamp='SYNTHETIC TEST ONLY';
export function runSmartSyntheticBoundaryTests(){
 const checks=[];
 function check(check,f){
  let passed=false;try{passed=f()===true;}catch{}
  checks.push(Object.freeze({stamp,check,passed}));
 }
 const denied=input=>{try{requireSmartWireLock(input);return false;}catch{return true;}};
 const card={model:'smart',path:'tamasma-card',action:'preview-card',media:'removable-card'};
 const station={model:'smart',path:'smart-station',action:'preview-station',media:'station'};
 const nor={model:'smart',path:'internal-nor',action:'inspect-nor',media:'internal-nor'};
 for(const x of [card,station,nor])check(x.path+' is a read-only route',()=>{const r=requireSmartWireLock(x);return !r.nativeWriteAllowed&&!r.replacementAllowed;});
 check('internal NOR is not a card',()=>denied({...card,media:'internal-nor'}));
 check('other device profiles rejected',()=>denied({...card,model:'fouruplus'}));
 check('cross-path actions rejected',()=>denied({...station,action:'inspect-nor'}));
 check('caller dependency claims cannot unlock replacement',()=>denied({...card,action:'replace-card',activePetDependency:false,evidence:{independent:true,verified:true}}));
 check('Station sending remains locked',()=>denied({...station,action:'send-station'}));
 check('NOR telemetry is not slot or pet evidence',()=>{
  const x=readSmartCardBusDiagnostics({web_flash_phase:()=>3,web_flash_revision:()=>12,sm_cycles:()=>9n});
  return x.internalNor.programming&&x.internalNor.revision===12&&x.cycles==='9'&&x.slot===null&&x.activePetDependency===null&&!x.cardBusVerified&&!x.replacementAllowed;
 });
 check('unavailable telemetry is unknown rather than idle',()=>{
  const x=readSmartCardBusDiagnostics({});
  return x.internalNor.phase===null&&x.internalNor.programming===null&&x.cycles===null;
 });
 return Object.freeze({stamp,model:'smart',unlocks:false,passed:checks.every(x=>x.passed),checks:Object.freeze(checks)});
}
