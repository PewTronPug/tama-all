import {readParadiseUartDiagnostics,requireParadiseWireLock} from '../companion/devices/paradise-native-boundary.mjs';
const stamp='SYNTHETIC TEST ONLY';
export function runParadiseSyntheticBoundaryTests(){
 const checks=[];
 const check=(check,f)=>{let passed=false;try{passed=f()===true;}catch{}checks.push(Object.freeze({stamp,check,passed}));};
 const denied=input=>{try{requireParadiseWireLock(input);return false;}catch(e){return /^Locked:/.test(e.message);}};
 const options={model:'paradise'};
 let uartCalls=0;
 const core={rtc_seconds(){return 21;},program_counter(){return 4096n;},get wire_status(){uartCalls++;},wire_take(){uartCalls++;},wire_rx(){uartCalls++;},wire_clear(){uartCalls++;}};
 check('safe readings and UART descriptors do not call UART',()=>{
  const r=readParadiseUartDiagnostics(core,options);
  return r.rtcSeconds===21&&r.programCounter===4096&&Object.values(r.uartApiMembers).every(Boolean)&&uartCalls===0&&!r.nativeUartObservable;
 });
 check('invalid clock, PC or profile is unknown',()=>{
  const r=readParadiseUartDiagnostics({rtc_seconds:()=>Infinity,program_counter:()=>-1},options);
  return r.rtcSeconds===null&&r.programCounter===null&&readParadiseUartDiagnostics(core,{model:'smart'}).rtcSeconds===null;
 });
 for(const model of ['paradise','mylab']){
  check(model+' inspect stays read-only',()=>!requireParadiseWireLock({model,action:'inspect-uart',edition:'neon'}).nativeWriteAllowed);
  for(const action of ['gift','playdate','food','invite'])check(model+' '+action+' remains locked',()=>denied({model,action,edition:'neon',editionVerified:true,verified:true}));
 }
 check('unknown route stays locked',()=>denied({model:'paradise',action:'__proto__'}));
 return Object.freeze({model:'paradise',stamp,unlocks:false,passed:checks.every(x=>x.passed),checks:Object.freeze(checks)});
}
