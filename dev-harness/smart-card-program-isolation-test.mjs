import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {instantiateSmartCardLab,makeGeneratedSmartBank} from './smart-card-browser-runtime.mjs';
const binary=readFileSync(process.argv[2]);
assert.equal(createHash('sha256').update(binary).digest('hex'),'20b0e196c7d9d079e94cb69d2704e999e49c9a0dc393d31528f4a34a2131a50d','exact pinned generated mode-3 fixture');
const {exports:e}=await instantiateSmartCardLab(await WebAssembly.compile(binary));
const firmware=makeGeneratedSmartBank();const ptr=e.web_reserve();new Uint8Array(e.memory.buffer,ptr,firmware.length).set(firmware);
assert.equal(e.web_open(firmware.length),1);
try{assert.equal(e.sm_cycles(),0n);assert.equal(e.web_fixture_card_program_isolation(),1);assert.equal(e.sm_cycles(),0n);}
finally{e.web_close();}
console.log('SYNTHETIC TEST ONLY Smart archived native card MMIO: cross-page program/read, WEL consumption, bit-clear semantics, exact 16MiB internal NOR unchanged, attached RTC denial, fresh generated card on remount. No retail card or guest gameplay.');
