import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPixVirtualCamera} from '../tests/pix/pix-virtual-camera.mjs';
import {rgb565FromRgba} from '../tests/pix/pix-phone-camera.mjs';
import {makeMatrix} from './pix-panel.mjs';
import {encodePreview} from './devices/pix-code-studio.mjs';

function virtualReceiver(){
 const memory=new WebAssembly.Memory({initial:1});let offset=256,regs;
 const frames=[];const raw={memory,
  __wbindgen_malloc(n){const at=offset;offset+=n;return at;},
  __wbindgen_free(){},ci_init(p){if(p){regs=new Uint32Array(memory.buffer,p,0x480);regs[0]=0x8000;regs[0x1108/4]=1;regs[0x1118/4]=1;}},
  ci_dma(p){frames.push(new Uint16Array(memory.buffer,p,0x600).slice());return 1;},ci_event(){},ci_shutter(){}};
 const camera=createPixVirtualCamera(raw);
 const core={tick(){}};
 return {camera,frames,step:()=>camera.tick(core,5000)};
}
function previewFrame(){
 const m=makeMatrix(encodePreview('pix','pix','garden-rice'),'pix'),size=m.length;
 const pixels=new Uint8ClampedArray(192*144*4).fill(255);
 const scale=Math.floor(144/(size+8)),originX=Math.floor((192-size*scale)/2),originY=Math.floor((144-size*scale)/2);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(m[y][x])
  for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){
   const i=((originY+y*scale+dy)*192+originX+x*scale+dx)*4;
   pixels.fill(0,i,i+3);
  }
 return rgb565FromRgba(pixels);
}
test('original Pix camera bridge latches exactly one complete 18-block RGB565 optical frame; rejects bytes mistaken for pixels',()=>{
 // Generated, non-hardware QR pattern + simulated DMA registers.
 // This is a frame transport test only, not a stock scanner or reward test.
 const {camera,frames,step}=virtualReceiver();
 try{
  const pixels=previewFrame(),expected=pixels.slice();
  assert(expected.includes(0)&&expected.includes(65535));
  camera.setFrame(pixels);pixels.fill(0x07e0);
  for(let i=0;i<18;i++)step();
  assert.equal(camera.source,'live');
  assert.equal(camera.transfers,18);
  for(let i=0;i<frames.length;i++)assert.deepEqual(frames[i],expected.subarray(i*1536,(i+1)*1536));
  for(const bad of [new Uint8Array(192*144).fill(7),Array(192*144).fill(4),new Uint16Array(1)]){
   const start=frames.length;camera.setFrame(bad);
   for(let i=0;i<18;i++)step();
   for(let i=0;i<18;i++)assert.deepEqual(frames[i+start],expected.subarray(i*1536,(i+1)*1536));
  }
  // Consent withdrawn: the next frame is test bars, not a stale QR.
  camera.setFrame(null);step();
  const cleared=frames.at(-1);assert.equal(camera.source,'test');assert.equal(cleared[0],0xf800);assert.equal(cleared[191],0xf81f);
 }finally{camera.close();}
});
