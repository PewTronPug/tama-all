import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {exerciseMeetsToyIrFixture,openMeetsToyIrFixture} from './meets-toy-ir-wasm.mjs';
const artifact=process.env.MEETS_TOY_IR_WASM;
test('exact generated toy IR ABI moves bytes in both directions and isolates instances',{skip:!artifact},async()=>{
  const r=await exerciseMeetsToyIrFixture(await readFile(artifact));
  assert.equal(r.bytesDelivered,18);
  assert.equal(r.isolatedInstances,2);
  assert.equal(r.stationVerified,false);
  assert.equal(r.unlocks,false);
});
test('refuses empty, corrupted and valid ABI-matching altered executable',{skip:!artifact},async()=>{
  const bytes=await readFile(artifact), different=Buffer.from(bytes), corrupted=Buffer.from(bytes);
  different[different.length-2]^=1; // Alter an instruction immediate, keep ABI and exact length.
  corrupted[0]^=1;
  assert.deepEqual(WebAssembly.Module.exports(await WebAssembly.compile(different)),
    WebAssembly.Module.exports(await WebAssembly.compile(bytes)));
  for(const b of [new Uint8Array(),different,corrupted]) await assert.rejects(openMeetsToyIrFixture(b),/Unknown toy IR fixture binary/);
});
