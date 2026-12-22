import test from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {proveGeneratedPsPierceCpu as prove} from './ps-pierce-generated-cpu.mjs';
const binary=await readFile(new URL('./ps-pierce-stock-readonly.wasm',import.meta.url));
test('actual original P’s native S1C33 CPU reads JEDEC/status and 48 card bytes through distinct SPI SIO, exact detached CCP1',async()=>{
 const r=await prove({binary});A.deepEqual(r.nativeReadback,[18,52,18,28,235,16,53,90,127,164,201,238,32,69,106,143,180,217,254,35,174,211,248,29,66,103,140,177,234,15,52,89,126,163,200,237,111,148,185,222,3,40,77,114,151,188,225,6,43,80,117,154]);
 A.equal(r.dataReads,48);A.equal(r.offered,52);A.equal(r.consumed,52);A.equal(r.mediaWrites,0);A.equal(r.baselineCycles,'368');A.equal(r.terminalCycles,'37601');A.equal(r.idlePC,33555526);A.equal(r.terminalPC,33556358);
 A(r.actualCpuCardRead&&r.internalNorUnchanged&&r.cardBytesUnchanged&&r.mediaWipedAfterEject&&r.exactFreshRestore&&r.lcdExact&&r.rollbackExact&&r.displacedRetained);
 A(!r.stockVerified&&!r.unlocks);
});
for(const [fault,flags] of [['cancel',23],['write',27],['bounds',27]])test('actual P’s native CPU cancellation/write/bounds fault: '+fault,async()=>{
 const r=await prove({binary,fault});A.equal(r.nativeFaultFlags,flags);A(r.refused&&r.rollbackExact&&!r.stockVerified&&!r.unlocks);
});
test('no stock or foreign model/IR/card/checkpoint admission, pins reject foreign native runtimes',async()=>{
 for(const bad of [{model:'idl'},{media:new Uint8Array(1)},{firmware:new Uint8Array(1)},{checkpoint:new Uint8Array(1)}])await A.rejects(prove({binary,...bad}),/fixed generated/);
 const other=await readFile(new URL('./color-ir-native-disposable.wasm',import.meta.url));await A.rejects(prove({binary:other}),/pinned P’s/);
 const altered=Uint8Array.from(binary);altered[99]^=1;await A.rejects(prove({binary:altered}),/pinned P’s/);
});
