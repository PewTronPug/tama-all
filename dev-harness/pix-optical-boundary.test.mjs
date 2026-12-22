import {test} from 'node:test';import assert from 'node:assert/strict';import {runPixSyntheticBoundaryTests} from './pix-optical-boundary.mjs';
test('generated Pix/Party telemetry rejects cross-edition, stolen camera state, fake scan, injection and replay',()=>{const r=runPixSyntheticBoundaryTests();assert.equal(r.stamp,'SYNTHETIC TEST ONLY');assert.equal(r.unlocks,false);assert.equal(r.checks.length,10);assert(r.passed,JSON.stringify(r));});

test('optical diagnostics reject disguised payload fields and own nested telemetry',async()=>{
 const {validatePixOpticalDiagnostic}=await import('./pix-optical-boundary.mjs');
 const common={firmwareSha256:'00'.repeat(32),ordinary:true,running:true,cameraPowered:null,dmaTransferring:null,frameState:null,capture:null,opticalScanStateConfirmed:false,nativeQrScanVerified:false,nativeQrScanActive:null,transferLocksGranted:0};
 const frame={width:192,height:144,format:'RGB565',incomingFrameReady:true,latchedFrameReady:true,nextOutputBlock:1,blocksPerFrame:18,totalDmaBlocks:1};
 const pix={...common,device:'pix',modelId:14,dmaTransferring:true,capture:{captureRunning:true,sourceBusy:true,outputBusy:false,dmaReady:false,transfers:1,cameraPowered:null,dmaTransferring:true,lastDmaCompleted:true,frameState:frame},frameState:frame};
 const party={...common,device:'pixparty',modelId:15,unavailableReason:'Independent camera path unavailable.'};
 assert.throws(()=>validatePixOpticalDiagnostic('pixparty',{...party,unavailableReason:{pixels:new Uint16Array(2)}}),/diagnostic|state/i);
 assert.throws(()=>validatePixOpticalDiagnostic('pix',{...pix,evidence:{frame:new Uint8Array(1)}}),/diagnostic/i);
 assert.throws(()=>validatePixOpticalDiagnostic('pix',{...pix,capture:{...pix.capture,cameraPowerEvidence:{pixels:[]}}}),/diagnostic|state/i);
 const symbol=Symbol('framePayload');
 assert.throws(()=>validatePixOpticalDiagnostic('pixparty',{...party,[symbol]:{generated:[1,2]}}),/diagnostic/i);
 let reads=0;const getter={...party};
 Object.defineProperty(getter,'evidence',{enumerable:true,get(){return ++reads===1?'read-only':{pixels:[]};}});
 assert.throws(()=>validatePixOpticalDiagnostic('pixparty',getter),/diagnostic/i);assert.equal(reads,0);
 const inherited=Object.create(party);
 assert.throws(()=>validatePixOpticalDiagnostic('pixparty',inherited),/diagnostic/i);
 const admitted=validatePixOpticalDiagnostic('pix',pix);
 pix.frameState.nextOutputBlock=9;pix.capture.sourceBusy=false;
 assert.equal(admitted.frameState.nextOutputBlock,1);assert.equal(admitted.capture.sourceBusy,true);
 assert(Object.isFrozen(admitted)&&Object.isFrozen(admitted.frameState)&&Object.isFrozen(admitted.capture));
 assert.equal(admitted.opticalScanStateConfirmed,false);assert.equal(admitted.transferLocksGranted,0);
});
