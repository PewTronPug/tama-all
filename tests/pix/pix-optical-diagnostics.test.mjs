import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPixVirtualCamera,readPixOpticalDiagnostics} from './pix-virtual-camera.mjs';

test('optical diagnostic reads current capture registers without advancing, injecting, or claiming scanning',()=>{
  const memory=new WebAssembly.Memory({initial:1});
  let offset=256,registers=0,dma=0,events=0,shutters=0,ticks=0;
  const camera=createPixVirtualCamera({memory,__wbindgen_malloc(n){const p=offset;offset+=n;return p;},
    __wbindgen_free(){},ci_init(p){registers=p;},ci_dma(){dma++;return 1;},ci_event(){events++;},ci_shutter(){shutters++;}});
  const core={program_counter:()=>123,execution_cycles:()=>9007199254740993n,tick(){ticks++;}};
  const read=(modelId=14,replayPhase='ordinary')=>readPixOpticalDiagnostics({modelId,core,camera,running:true,replayPhase});
  try{
    // Fresh view is required after WebAssembly grows memory.
    memory.grow(1);
    const r=new Uint32Array(memory.buffer,registers,0x480);
    r[0]=0x8000;r[0x1108/4]=1;
    const before=new Uint8Array(memory.buffer).slice();
    const first=read();
    assert.equal(first.modelId,14);assert.equal(first.pc,123);assert.equal(first.cycles,'9007199254740993');assert(first.running&&first.ordinary);
    assert.deepEqual([first.capture.captureRunning,first.capture.sourceBusy,first.capture.outputBusy,first.capture.dmaReady,first.capture.transfers],[true,true,false,false,0]);
    assert.equal(first.cameraPowered,null);assert.equal(first.dmaTransferring,true);assert.equal(first.opticalScanStateConfirmed,false);
    assert.deepEqual(first.frameState,{width:192,height:144,format:'RGB565',incomingFrameReady:false,latchedFrameReady:false,nextOutputBlock:0,blocksPerFrame:18,totalDmaBlocks:0});
    assert.equal(first.nativeQrScanActive,null);assert.equal(first.nativeQrScanVerified,false);assert.equal(first.unavailableReason,null);
    first.capture.sourceBusy=false;
    assert.equal(read(14,'ready').capture.sourceBusy,true);
    assert.equal(read(14,'ready').ordinary,false);
    assert.equal(read(15).capture,null);assert.equal(read(15).cameraPowered,null);assert.equal(read(15).dmaTransferring,null);assert.equal(read(15).frameState,null);assert.equal(read(15).opticalScanStateConfirmed,false);
    assert.equal(read(15).unavailableReason,'Pix Party worker does not step the camera.');
    assert.deepEqual(new Uint8Array(memory.buffer),before);
    assert.deepEqual([dma,events,shutters,ticks],[0,0,0,0]);
    r[0x1118/4]=1;
    assert.equal(read().capture.dmaReady,true);
    camera.tick(core,5000);
    assert.equal(read().capture.transfers,1);assert.equal(read().capture.lastDmaCompleted,true);assert.equal(read().frameState.totalDmaBlocks,1);assert.equal(read().frameState.nextOutputBlock,1);
    r[0]=0;r[0x1118/4]=0;
    assert.equal(read().capture.dmaReady,true);
  }finally{camera.close();}
  assert.equal(read().capture,null);
});
