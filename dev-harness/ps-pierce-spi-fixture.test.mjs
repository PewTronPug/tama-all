import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {runPierceGeneratedFixture} from './ps-pierce-spi-fixture.mjs';
const binary=await readFile(new URL('./ps-pierce-spi-generated.wasm',import.meta.url));
test('documented generated P’s SPI flash read boundary, separate power/selection and fail-closed write',async()=>{const r=await runPierceGeneratedFixture(binary);assert.deepEqual(r,{stamp:'GENERATED CHIP COMPONENT ONLY',model:'ps',chip:'GD25Q20-family read subset',guestMapped:false,unlocks:false});});
test('unknown chip fixture executable is refused',async()=>{const bad=Uint8Array.from(binary);bad[bad.length-1]^=1;await assert.rejects(runPierceGeneratedFixture(bad),/pin required/);});
