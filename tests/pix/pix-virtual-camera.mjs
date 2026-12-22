import { createPixPhotoCodec } from './pix-photo-codec.mjs';
// Deterministic diagnostic camera for the original Pix.
// Purely local: never opens the webcam, loads an image, or fetches a resource.
export function createPixVirtualCamera(raw,{photoCodec=false,onPhotoError,onPhotoTrace}={}) {
  const photo=photoCodec?createPixPhotoCodec(raw,{onError:onPhotoError,onTrace:onPhotoTrace}):null;
  const registers = raw.__wbindgen_malloc(0x1200, 4);
  const pixels = raw.__wbindgen_malloc(0xc00, 4);
  new Uint8Array(raw.memory.buffer, registers, 0x1200).fill(0);
  let lineGroup = new Uint16Array(raw.memory.buffer, pixels, 0x600);
  const bars = [0xf800, 0xffe0, 0x07e0, 0x07ff, 0x001f, 0xf81f];
  for (let i = 0; i < lineGroup.length; i++) lineGroup[i] = bars[Math.floor((i % 192) / 32)];
  raw.ci_init(registers);
  let time = 0, step = 0, line = 0, transfers = 0, closed = false, outputBlock = 0;
  let incoming = null, latched = null, payload = 'test', lastDmaCompleted=false;
  let shutterDown = false, freeze = false, hold = 0, releaseShutter = false;
  function putBars(dst) {
    for (let j = 0; j < dst.length; j++) dst[j] = bars[Math.floor((j % 192) / 32)];
  }
  function captureRegisters() {
    const regs=new Uint32Array(raw.memory.buffer,registers,0x480);
    const captureRunning=Boolean(regs[0]&0x8000);
    const sourceBusy=Boolean(regs[0x1108/4]&1),outputBusy=Boolean(regs[0x1118/4]&1);
    return {captureRunning,sourceBusy,outputBusy,dmaReady:captureRunning?sourceBusy&&outputBusy:sourceBusy||outputBusy};
  }
  return {
    captureDiagnostics() {
      if(closed)return null;const r=captureRegisters();return {...r,transfers,
        cameraPowered:null,cameraPowerEvidence:'Independent peripheral power bit is not exposed; captureRunning is the guest capture-engine enable bit.',
        dmaTransferring:r.sourceBusy||r.outputBusy,dmaActivityEvidence:'Source/output DMA busy bits; lastDmaCompleted is the last ci_dma result.',lastDmaCompleted,
        frameState:{width:192,height:144,format:'RGB565',incomingFrameReady:Boolean(incoming),latchedFrameReady:Boolean(latched),nextOutputBlock:outputBlock,blocksPerFrame:18,totalDmaBlocks:transfers}};
    },
    setFrame(frame) {
      if (closed) return;
      if (!frame) { incoming = latched = null; }
      // DMA consumes 16-bit RGB565 pixels, never raw bytes or arbitrary arrays.
      else if (frame instanceof Uint16Array && frame.length === 192 * 144) incoming = frame.slice();
    },
    shutter(down) {
      if (closed) return;
      const isDown = !!down;
      if (isDown && !shutterDown && latched) freeze = true;
      shutterDown = isDown;
      photo?.shutter(isDown);
      if (isDown) { releaseShutter = false; hold = 120_000; raw.ci_shutter(1); }
      else if (hold > 0) releaseShutter = true;
      else raw.ci_shutter(0);
    },
    get photoAvailable() { return Boolean(photo); },
    get photoWaiting() { return !!photo?.waiting; },
    get transfers() { return transfers; },
    get source() { return payload; },
    tick(core, elapsed, onSlice) {
      time += elapsed;
      while (time >= 5000) {
        time -= 5000;
        const regs = new Uint32Array(raw.memory.buffer, registers, 0x480);
        const sourceBusy = regs[0x1108 / 4] & 1, outputBusy = regs[0x1118 / 4] & 1;
        const captureRunning = (regs[0] & 0x8000) !== 0;
        if ((captureRunning ? sourceBusy && outputBusy : sourceBusy || outputBusy)) {
          lineGroup = new Uint16Array(raw.memory.buffer, pixels, 0x600);
          if (outputBlock === 0 && !freeze) latched = incoming;
          if (latched) {
            const block = outputBlock * lineGroup.length;
            lineGroup.set(latched.subarray(block, block + lineGroup.length));
          } else putBars(lineGroup);
        }
        lastDmaCompleted=Boolean(raw.ci_dma(pixels));
        if (lastDmaCompleted) {
          payload = latched ? 'live' : 'test';
          transfers++;
          // CSC output chunks span several input-side IRQ cycles. The guest
          // assembles a frame from 144 rows (18 output blocks of eight).
          outputBlock = (outputBlock + 1) % 18;
          raw.ci_event(0, 0, (1 << (50 - 32)) | (1 << (51 - 32)));
        } else if (regs[0x114 / 4] === 320 * 240 * 2 && (regs[0x118 / 4] & 1) && (regs[0] & 0x8000)) {
          if (step % 3 === 0) {
            if (line++ % 31 === 30) {
              raw.ci_event(0x20, 1 << 10, 0);

            }
            else raw.ci_event(0x20, 1 << 11, 0);
          }
        } else {
          step = 0;
          line = 0;
          outputBlock = 0; freeze = false;
        }
        step++;
        core.tick(5000);
        photo?.tick(core,5000,payload==='live');
        if (hold > 0) hold -= 5000;
        if (!hold && releaseShutter) { releaseShutter = false; raw.ci_shutter(0); }
        if (onSlice && raw.pix_pwm_snapshot) onSlice(raw.pix_pwm_snapshot() >>> 0);
      }
    },
    close() {
      if (closed) return;
      closed = true;
      photo?.close();
      raw.ci_init(0);
      raw.__wbindgen_free(pixels, 0xc00, 4);
      raw.__wbindgen_free(registers, 0x1200, 4);
    },
  };
}

// This is a read-only observation of the running core, not QR status.
export function readPixOpticalDiagnostics({modelId,core,camera,running,replayPhase}) {
  const capture=modelId===14 ? camera?.captureDiagnostics()??null : null;
  return {
    modelId, pc:core?.program_counter()??null, cycles:core?.execution_cycles().toString()??null,
    running:Boolean(core&&running), ordinary:replayPhase==='ordinary',
    capture,cameraPowered:capture?.cameraPowered??null,dmaTransferring:capture?.dmaTransferring??null,frameState:capture?.frameState??null,
    opticalScanStateConfirmed:false,nativeQrScanActive:null,nativeQrScanVerified:false,
    unavailableReason:modelId===15 ? 'Pix Party worker does not step the camera.' :
      capture ? null : 'Original Pix camera is not initialized.'
  };
}
