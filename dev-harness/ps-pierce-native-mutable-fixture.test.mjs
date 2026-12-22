import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {runMutablePierceFixture} from './ps-pierce-native-mutable-fixture.mjs';
const bytes=await readFile(new URL('./ps-pierce-native-mutable-generated.wasm',import.meta.url));
test('generated native P’s SIO page program, busy/status, sector erase, interrupted eject and separate internal NOR',async()=>assert.deepEqual(await runMutablePierceFixture(bytes),{stamp:'GENERATED NATIVE MUTABLE CARD ONLY',model:'ps',guestVerified:false,unlocks:false}));
test('mutable fixture pin rejects modified binary',async()=>{const bad=bytes.slice();bad[0]^=1;await assert.rejects(runMutablePierceFixture(bad),/pin/);});
