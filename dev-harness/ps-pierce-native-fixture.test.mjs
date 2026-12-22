import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {runNativePierceFixture} from './ps-pierce-native-fixture.mjs';
const binary=await readFile(new URL('./ps-pierce-native-generated.wasm',import.meta.url));
test('actual archived P’s native select and SIO read path, edition and checkpoint isolation',async()=>{assert.deepEqual(await runNativePierceFixture(binary),{stamp:'GENERATED NATIVE MMIO ONLY',model:'ps',guestVerified:false,unlocks:false});});
test('modified native Pierce fixture is rejected before instantiate',async()=>{const bad=binary.slice();bad[bad.length-1]^=1;await assert.rejects(runNativePierceFixture(bad),/Pinned/);});
