import {instantiateAssertWasi} from './assert-wasi-fixture.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {openDisposableNfcPane} from './nfc-pane-browser.mjs';
const d=resolve(process.argv[2]);
const rom=new Uint8Array(0x800000);
new DataView(rom.buffer).setUint32(0x400000,0x02000200,true);
const romHash=createHash('sha256').update(rom).digest();
const prepare=async (file,lane,probe)=>{
 const binary=readFileSync(file);if(probe)assert.equal(createHash('sha256').update(binary).digest('hex'),lane==='fouru'?'1452dbf975cda2ba1c580c26afbbe7f5f3e3fd062373944904032f2f992a9af5':'b718fb5de660bb8a0a715d8a4abeef89ce0958a98a811f66d12f80db13f74884','exact active-assert native NFC probe');const {instance:{exports:e}}=await instantiateAssertWasi(binary);
 e._initialize();
 const r=lane==='fouru'?'fouru_rom_input':'color_rom',s=lane==='fouru'?'fouru_sha_input':'color_digest';
 const mem=(p,n)=>new Uint8Array(e.memory.buffer,p,n);
 mem(e[r](),rom.length).set(rom);mem(e[s](),32).set(romHash);
 assert.equal(probe?e.nfc_pane_open():lane==='fouru'?e.fouru_open():e.color_open(14,rom.length),1);
 return {e,mem};
};
for(const [lane,model,format,n] of [['fouru','fouru','4UQ1',98152],['plus','fouruplus','CCP1',98128]]){
 const {e,mem}=await prepare(resolve(d,'nfc-'+lane+'-probe.wasm'),lane,true);
 e.nfc_fixture_prepare();
 const p=lane==='fouru'?'fouru_snap_io':'color_blob';
 assert.equal(e.nfc_pane_save(),n);
 const generated=mem(e[p](),n).slice();
 assert.equal(new TextDecoder().decode(generated.slice(0,4)),format);
 const original=await prepare(lane==='fouru'?'fouru-clock-local.wasm':'normal-color/fouruplus-core.wasm',lane,false);
 assert.equal(createHash('sha256').update(readFileSync(lane==='fouru'?'fouru-clock-local.wasm':'normal-color/fouruplus-core.wasm')).digest('hex'),
   lane==='fouru'?'52317981c42ba777536e6d0cbc8bcd2bfb3119fadb7b3a875c0777ac7891a813':'f9e77e74c63feec40f363ee639d614aaaf60d994c9b8c6b15278c5f442ffd5d8');
 original.mem(original.e[p](),n).set(generated);
 const restore=lane==='fouru'?'fouru_restore':'color_restore',save=lane==='fouru'?'fouru_save':'color_save';
 assert.equal(original.e[restore](n),1,'untouched native production restore');
 assert.equal(original.e[save](),n);
 assert.deepEqual(original.mem(original.e[p](),n),generated);
 const open=()=>openDisposableNfcPane({binary:new Uint8Array(readFileSync('dev-harness/'+model+'-pn512-native-disposable.wasm')),
  firmware:rom,review:{model,format,firmwareSha256:romHash.toString('hex'),traceSha256:'1'.repeat(64)},disposableConsent:true});
 const candidate=await open();
 let called=false;
 class CallerView extends Uint8Array {
   subarray(...args){called=true;candidate.free();return super.subarray(...args);}
 }
 try{
   candidate.restore(new CallerView(generated));
   assert.equal(called,false,'native restore must not call caller virtual view methods');
   assert.deepEqual(candidate.capture(),generated);
 }finally{candidate.free();}
 assert.equal(e.nfc_fixture_run(),0);
 const irq=await prepare(resolve(d,'nfc-'+lane+'-probe.wasm'),lane,true);
 irq.e.nfc_fixture_prepare();assert.equal(irq.e.nfc_fixture_uart_reply_queue(),0);
 console.log('SYNTHETIC TEST ONLY',model,'exact ordered 6 UART responses through closed RX gate, W1C does not discard unread latch, pending response blocks quiet finish, abort prevents restore.');
 console.log('SYNTHETIC TEST ONLY',model,'actual archived host UART: completed TX, exact stale/window/RX FIFO, abort;',format,n,'byte-identical round trip in isolated pane AND unchanged stock WASM');
}
