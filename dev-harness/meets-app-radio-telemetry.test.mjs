import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeMeetsAddressTrace } from './meets-app-radio-telemetry.mjs';
const e = (cycle, op, addr) => ({cycle,op,addr});
test('separates source addresses from shared GPIO and unrelated contact bridge', () => {
  const r = summarizeMeetsAddressTrace([e(1,'write',0xc0060000),e(1,'read',0xc0060010),
    e(2,'write',0xc0000064),e(3,'write',0xc0080008),e(5,'read',0xc0080010),
    e(6,'write',0x4000b000)]);
  assert.equal(r.toy.data.writes,1);
  assert.equal(r.toy.status.reads,1);
  assert.equal(r.app.sharedGpio.writes,1);
  assert.equal(r.app.dataTx.writes,1);
  assert.equal(r.app.dataRx.reads,1);
  assert.equal(r.other,1);
  assert.equal(r.stationVerified,false);
  assert.equal(r.unlocks,false);
});
test('refuses payloads, invalid addresses, unordered and unbounded traces', () => {
  for(const trace of [[{...e(1,'read',0xc0080010), payload:[1]}],
    [e(0,'read',-1)], [e(-1,'read',0xc0080010)], [e(2,'read',0),e(1,'read',0)],
    new Array(8193).fill(e(0,'read',0))]) {
    assert.throws(()=>summarizeMeetsAddressTrace(trace),/address-only/);
  }
});
