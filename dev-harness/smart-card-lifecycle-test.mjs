// Developer-only exact generated Smart native probe. No stock input/saves.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {instantiateSmartCardLab,makeGeneratedSmartBank} from './smart-card-browser-runtime.mjs';
const binary=await readFile(process.argv[2]);
assert.equal(createHash("sha256").update(binary).digest("hex"), "e59f7be6a76e32cc51a16845b758bb148c6b1f1f9907193f0f61cfac3973e696", "exact generated lifecycle probe");
const module=await WebAssembly.compile(binary);
const open=async()=>{
 const {exports:e}=await instantiateSmartCardLab(module);
 const bank=makeGeneratedSmartBank(),ptr=e.web_reserve();
 new Uint8Array(e.memory.buffer,ptr,bank.length).set(bank);
 assert.equal(e.web_open(bank.length),1);
 assert.equal(e.sm_cycles(),0n);
 assert.equal(e.web_fixture_card_lifecycle_quiet(),1);
 return e;
};
const snapshot=e=>{
 const size=e.web_fixture_card_rtc_snapshot();
 assert(size>0 && size<=0x40000);
 return new Uint8Array(e.memory.buffer,e.web_rtc_slot(),size).slice();
};
const restore=(e,data)=>{
 const before=e.web_flash_revision();
 new Uint8Array(e.memory.buffer,e.web_rtc_slot(),data.length).set(data);
 assert.equal(e.web_fixture_card_rtc_install(data.length),1);
 assert.deepEqual(snapshot(e),data);
 assert.equal(e.web_flash_revision(),before);
 assert.equal(e.web_flash_phase(),0);
};
const guest=await open();
const baseline=snapshot(guest);
const nor=guest.web_flash_revision();
try{
 assert.equal(guest.web_fixture_card_lifecycle_test(),1);
 assert.equal(guest.web_flash_revision(),nor);
 assert.equal(guest.sm_cycles(),0n);
 const after=snapshot(guest);
 const cold=await open(),rollback=await open();
 try{restore(cold,after);restore(rollback,baseline);}finally{cold.web_close();rollback.web_close();}
}finally{guest.web_close();}
assert.equal(guest.web_fixture_card_revision(),0);
assert.equal(guest.web_fixture_card_flags(),0);
assert.equal(guest.web_fixture_card_rtc_snapshot(),0);
assert.equal(guest.web_fixture_card_mount(1),0);
console.log('SYNTHETIC TEST ONLY: Smart native card FIFO capacity/threshold and CS cancellation; selected/stale/write-latched ejection refuses; no card or NOR writes; detached/rollback RTC snapshots byte-identical after cold restore; closed native guest refuses reuse.');
