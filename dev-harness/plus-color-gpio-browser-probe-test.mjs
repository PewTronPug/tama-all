import {instantiateAssertWasi} from './assert-wasi-fixture.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDisposablePlusGpio} from './plus-color-gpio-browser-runtime.mjs';
const probe=readFileSync(process.argv[2]);
const hash=bytes=>createHash('sha256').update(bytes).digest();
assert.equal(hash(probe).toString('hex'),'c54e32ddeb519c0920c3d2b466cdc94ab945876361b1d3fb41cfc8f572c0c58a');
const firmware=new Uint8Array(0x400000);new DataView(firmware.buffer).setUint32(0,0x00c00400,true);
async function prepare(bytes,open){
 const {instance:{exports:e}}=await instantiateAssertWasi(bytes);
 e._initialize();
 const view=(ptr,n)=>new Uint8Array(e.memory.buffer,ptr,n);
 view(e.color_rom(),firmware.length).set(firmware);view(e.color_digest(),32).set(hash(firmware));
 assert.equal(open(e),1);
 return {e,view};
}
const {e,view}=await prepare(probe,e=>e.plus_gpio_open());e.plus_fixture_prepare();
const n=e.plus_gpio_save();assert(n>0);
const native=view(e.color_blob(),n).slice();
const original=readFileSync('normal-color/color-core.wasm');
assert.equal(hash(original).toString('hex'),'bd99a799e84153f5589c63892b9657226664823e7ec6e4b32d697681ade31df8');
const stock=await prepare(original,e=>e.color_open(15,firmware.length));
stock.view(stock.e.color_blob(),n).set(native);assert.equal(stock.e.color_restore(n),1);assert.equal(stock.e.color_save(),n);
assert.deepEqual(stock.view(stock.e.color_blob(),n),native);
const candidate=await openDisposablePlusGpio({binary:new Uint8Array(readFileSync('dev-harness/plus-color-gpio-native-disposable.wasm')),
 firmware,review:{model:'pluscolor',firmwareSha256:hash(firmware).toString('hex'),traceSha256:'1'.repeat(64)},disposableConsent:true});
try{candidate.restore(native);assert.deepEqual(candidate.capture(),native);}finally{candidate.free();}
assert.equal(e.plus_fixture_run(),0);
console.log('SYNTHETIC TEST ONLY Plus Color GPIO sample scheduled edges, real sample preserves other bits and missed pulse faults; unchanged shipped CCP1 and candidate exact recapture',n);
