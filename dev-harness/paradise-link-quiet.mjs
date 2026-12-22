// Candidate native diagnostics only; no stock acceptance. Bind observations
// to the exact disposable JS guest and native boot/controller generations.
const validArray=(v,n,Type)=>v instanceof Type&&v.length===n;
const U64_MAX=(1n<<64n)-1n, owners=new WeakMap();
export function inspectParadiseNativeWire(guest){
 if(typeof guest?.wire_pending!=='function'||typeof guest?.wire_status!=='function'||
    typeof guest?.wire_discard_status!=='function'||typeof guest?.wire_session_epoch!=='function')
  throw Error('Missing native wire_pending, discard or session epoch export; quiet cannot be established.');
 const s=guest.wire_status(),p=guest.wire_pending(),d=guest.wire_discard_status(),e=guest.wire_session_epoch();
 if(!validArray(s,7,Uint32Array)||!validArray(p,4,Uint32Array)||!validArray(d,2,BigUint64Array)||!validArray(e,3,BigUint64Array)||
    [...d,...e].some(n=>n===U64_MAX)||[s[4],s[5],s[6]].includes(0xffffffff))
  throw Error('Invalid/unloaded or saturated native UART telemetry');
 const result=Object.freeze({baud:s[0],control:s[1],lineControl:s[2],halfDuplex:s[3],consumed:s[4],dropped:s[5],lost:s[6],
   rxFifo:p[0],rxHost:p[1],txFifo:p[2],txHost:p[3],rxDiscarded:d[0],txDiscarded:d[1],bootEpoch:e[0],controllerEpoch:e[1],cycles:e[2]});
 owners.set(result,guest);
 return result;
}
export function checkParadiseNativeSession(guest,before,previous=before){
 if(owners.get(before)!==guest||owners.get(previous)!==guest)throw Error('Native UART baseline belongs to a different guest.');
 if(previous.bootEpoch!==before.bootEpoch||previous.controllerEpoch!==before.controllerEpoch||previous.cycles<before.cycles||previous.consumed<before.consumed||previous.rxDiscarded!==before.rxDiscarded||previous.txDiscarded!==before.txDiscarded||previous.dropped!==before.dropped||previous.lost!==before.lost)throw Error('Previous native observation is not from the same unchanged baseline.');
 const after=inspectParadiseNativeWire(guest);
 if(after.bootEpoch!==before.bootEpoch||after.controllerEpoch!==before.controllerEpoch||after.cycles<previous.cycles||
    after.rxDiscarded!==before.rxDiscarded||after.txDiscarded!==before.txDiscarded||
    after.dropped!==before.dropped||after.lost!==before.lost||after.consumed<previous.consumed)
  throw Error('Native UART session changed, rewound or discarded data; abort before claiming a transfer.');
 return after;
}
export function proveParadiseNativeQuiet({a,b,beforeA,beforeB,aToB,bToA,lastA=beforeA,lastB=beforeB}){
 if(!Number.isSafeInteger(aToB)||aToB<0||!Number.isSafeInteger(bToA)||bToA<0||!beforeA||!beforeB)
  throw Error('Require explicit baseline and directional byte counts.');
 if([beforeA,beforeB].some(x=>x.rxFifo+x.rxHost+x.txFifo+x.txHost!==0))throw Error('Native baseline is not empty; preloaded bytes are not cable delivery.');
 const afterA=checkParadiseNativeSession(a,beforeA,lastA),afterB=checkParadiseNativeSession(b,beforeB,lastB);
 for(const [before,after,expected] of [[beforeA,afterA,bToA],[beforeB,afterB,aToB]]){
  if(after.consumed-before.consumed!==expected||after.rxFifo+after.rxHost+after.txFifo+after.txHost!==0)
   throw Error('Native UART not quiet: pending queue or consumption mismatch; discard without claiming a transfer.');
 }
 // BigInt is retained internally. The copyable receipt uses decimal strings.
 const receipt=x=>Object.freeze(Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='bigint'?v.toString():v])));
 return Object.freeze({a:receipt(afterA),b:receipt(afterB),queuesEmpty:true,deliveredBytesConsumed:true,reportedDropsUnchanged:true,
   trackedDiscardsUnchanged:true,sessionEpochUnchanged:true,losslessVerified:false,
   warning:'Diagnostic counters and epoch guards require exact compiled runtime and independent stock proof; no retail claim.',stamp:a.stamp==='SYNTHETIC TEST ONLY'&&b.stamp==='SYNTHETIC TEST ONLY'?'SYNTHETIC TEST ONLY':'DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',guestVerified:false,unlocks:false});
}
