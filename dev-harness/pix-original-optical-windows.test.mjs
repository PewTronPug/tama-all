import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {observeOriginalPixWindows} from './pix-original-optical-windows.mjs';
const binary=await readFile(new URL('../tests/pix/pkg/pix_fast_bg.wasm',import.meta.url));
const plan=['idle','photo','scan','cancel'].map((label,i)=>({label,frameSha256:null,masks:[i,0]}));
test('actual original Pix generated Thumb native windows have exact full-state/frame/audio/cycle parity',async()=>{
 const r=await observeOriginalPixWindows({binary,authorized:true,plan,generated:true});
 A.equal(r.windows.length,4);A(r.windows.every(x=>x.stateFrameAudioExact&&BigInt(x.cycleDelta)>100n&&x.dmaCompleted===0));
 A(!r.stockScanVerified&&!r.opticalScanStateConfirmed&&!r.unlocks);
});
test('no stock credentials in generated mode and abort cannot produce evidence',async()=>{
 await A.rejects(observeOriginalPixWindows({binary,authorized:true,plan,generated:true,firmware:new Uint8Array(1)}),/authorized/);
 const c=new AbortController();const x=observeOriginalPixWindows({binary,authorized:true,plan,generated:true,signal:c.signal});c.abort();await A.rejects(x,/canceled/);
});
