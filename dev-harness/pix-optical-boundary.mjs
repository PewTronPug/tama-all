// Read-only diagnostic envelope. This is not an optical code transfer adapter.
const models=Object.freeze({pix:14,pixparty:15});
const topKeys=new Set(['device','firmwareSha256','checkedAt','modelId','pc','cycles','running','ordinary','capture','cameraPowered','dmaTransferring','frameState','opticalScanStateConfirmed','nativeQrScanActive','nativeQrScanVerified','unavailableReason','transferLocksGranted','evidence']);
const captureKeys=new Set(['captureRunning','sourceBusy','outputBusy','dmaReady','transfers','cameraPowered','cameraPowerEvidence','dmaTransferring','dmaActivityEvidence','lastDmaCompleted','frameState']);
const frameKeys=new Set(['width','height','format','incomingFrameReady','latchedFrameReady','nextOutputBlock','blocksPerFrame','totalDmaBlocks']);
// Read one set of data descriptors before validating. Never allow symbol
// fields, accessor values or inherited metadata to survive into a receipt.
function diagnosticData(value,keys){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid optical diagnostic object.');
 const prototype=Object.getPrototypeOf(value);
 if(prototype!==Object.prototype&&prototype!==null)throw Error('Invalid optical diagnostic prototype.');
 const descriptors=Object.getOwnPropertyDescriptors(value),fields=Reflect.ownKeys(descriptors);
 if(!fields.every(k=>typeof k==='string'&&keys.has(k)&&Object.hasOwn(descriptors[k],'value')&&descriptors[k].enumerable))
   throw Error('Invalid optical diagnostic fields.');
 return Object.fromEntries(fields.map(k=>[k,descriptors[k].value]));
}
const boundedText=v=>v==null||typeof v==='string'&&v.length<=500;
const sameFrame=(a,b)=>[...frameKeys].every(k=>a[k]===b[k]);
export function validatePixOpticalDiagnostic(expected,payload){
 payload=diagnosticData(payload,topKeys);
 if(!Object.hasOwn(models,expected)||payload.device!==expected||payload.modelId!==models[expected])throw Error('Cross-edition optical diagnostic rejected.');
 if(typeof payload.firmwareSha256!=='string'||!/^[a-f0-9]{64}$/i.test(payload.firmwareSha256)||payload.ordinary!==true||payload.running!==true)throw Error('An exact running foreground ROM is required for a scan diagnostic.');
 if(![payload.checkedAt,payload.evidence,payload.unavailableReason].every(boundedText)||
    payload.pc!=null&&(!Number.isSafeInteger(payload.pc)||payload.pc<0)||
    payload.cycles!=null&&(typeof payload.cycles!=='string'||!/^\d{1,32}$/.test(payload.cycles)))throw Error('Non-scalar optical diagnostic evidence rejected.');
 if(payload.opticalScanStateConfirmed!==false||payload.nativeQrScanVerified!==false||payload.nativeQrScanActive!==null||payload.transferLocksGranted!==0||'frame' in payload||'framePayload' in payload||'pixels' in payload)throw Error('Optical verification or frame injection is not admitted.');
 if(expected==='pixparty'){
  if(payload.cameraPowered!==null||payload.dmaTransferring!==null||payload.capture!==null||payload.frameState!==null||!payload.unavailableReason)throw Error('Pix Party must not inherit original Pix camera state.');
 }else if(payload.capture===null){
  if(payload.cameraPowered!==null||payload.dmaTransferring!==null||payload.frameState!==null)throw Error('No active original Pix camera transport.');
 }else{
  const f=diagnosticData(payload.frameState,frameKeys),c=diagnosticData(payload.capture,captureKeys);
  const nested=diagnosticData(c.frameState,frameKeys);
  if(!sameFrame(nested,f)||![c.cameraPowerEvidence,c.dmaActivityEvidence].every(boundedText)||!['captureRunning','sourceBusy','outputBusy','dmaReady','lastDmaCompleted','dmaTransferring'].every(k=>typeof c[k]==='boolean')||c.cameraPowered!==null||c.dmaTransferring!==payload.dmaTransferring||
     payload.cameraPowered!==null||typeof payload.dmaTransferring!=='boolean'||!f||f.width!==192||f.height!==144||f.format!=='RGB565'||f.blocksPerFrame!==18||
     !Number.isSafeInteger(f.totalDmaBlocks)||f.totalDmaBlocks<0||!Number.isInteger(f.nextOutputBlock)||f.nextOutputBlock<0||f.nextOutputBlock>=18||
     typeof f.incomingFrameReady!=='boolean'||typeof f.latchedFrameReady!=='boolean'||!c||
     payload.dmaTransferring!==(c.sourceBusy||c.outputBusy)||f.totalDmaBlocks!==c.transfers)throw Error('Invalid original Pix optical transport state.');
  payload.frameState=f;payload.capture=c;
 }
 // The admitted read-only telemetry contains only scalar values and owned
 // frozen nested frame/capture metadata, never the caller's live object.
 const frameState=payload.frameState===null?null:Object.freeze({...payload.frameState});
 const capture=payload.capture===null?null:Object.freeze({...payload.capture,frameState});
 return Object.freeze({...payload,frameState,capture,stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',opticalScanStateConfirmed:false,transferLocksGranted:0});
}
export function runPixSyntheticBoundaryTests(){
 const common={firmwareSha256:'00'.repeat(32),ordinary:true,running:true,cameraPowered:null,dmaTransferring:null,frameState:null,capture:null,opticalScanStateConfirmed:false,nativeQrScanVerified:false,nativeQrScanActive:null,transferLocksGranted:0};
 const frame={width:192,height:144,format:'RGB565',incomingFrameReady:true,latchedFrameReady:true,nextOutputBlock:1,blocksPerFrame:18,totalDmaBlocks:1};
 const pix={...common,device:'pix',modelId:14,dmaTransferring:true,capture:{captureRunning:true,sourceBusy:true,outputBusy:false,dmaReady:false,transfers:1,cameraPowered:null,dmaTransferring:true,lastDmaCompleted:true,frameState:frame},frameState:frame};
 const party={...common,device:'pixparty',modelId:15,unavailableReason:'Independent camera path not stepped.'};
 const cases=[['Pix to Pix Party',()=>validatePixOpticalDiagnostic('pixparty',pix)],['Pix Party to Pix',()=>validatePixOpticalDiagnostic('pix',party)],['Party with borrowed Pix camera state',()=>validatePixOpticalDiagnostic('pixparty',{...pix,device:'pixparty',modelId:15,unavailableReason:'borrowed'})],['False scanner confirmation',()=>validatePixOpticalDiagnostic('pix',{...pix,opticalScanStateConfirmed:true})],['Frame injection field',()=>validatePixOpticalDiagnostic('pix',{...pix,frame:new Uint16Array(1)})],['Staging replay',()=>validatePixOpticalDiagnostic('pix',{...pix,ordinary:false})],['Wrong dimensions',()=>validatePixOpticalDiagnostic('pix',{...pix,frameState:{...pix.frameState,width:320}})],['Nested pixel payload',()=>validatePixOpticalDiagnostic('pix',{...pix,capture:{...pix.capture,pixels:[]}})],['Malformed completion flag',()=>validatePixOpticalDiagnostic('pix',{...pix,capture:{...pix.capture,lastDmaCompleted:'true'}})]];
 const checks=cases.map(([check,run])=>{let passed=false;try{run();}catch{passed=true;}return {check,passed,stamp:'SYNTHETIC TEST ONLY'}});
 checks.push({check:'Matching diagnostic envelope retains all locks',passed:validatePixOpticalDiagnostic('pix',pix).transferLocksGranted===0&&validatePixOpticalDiagnostic('pixparty',party).transferLocksGranted===0,stamp:'SYNTHETIC TEST ONLY'});
 return {stamp:'SYNTHETIC TEST ONLY',models:['pix','pixparty'],unlocks:false,passed:checks.every(x=>x.passed),checks};
}
