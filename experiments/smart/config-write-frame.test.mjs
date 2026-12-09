import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCompleteConfigWrite } from './config-write-frame.mjs';

const byte = value => ({kind:'byte', value});
const start = {kind:'falling', wel:true};
const end = {kind:'rising', clocked:3};
const complete = [start, byte(1), byte(0x40), byte(0x87), end];

test('only a fully clocked and released write frame is eligible', () => {
  assert.equal(isCompleteConfigWrite(complete), true);
  for (let length = 0; length < complete.length; length++) {
    assert.equal(isCompleteConfigWrite(complete.slice(0,length)), false);
  }
});

test('rejects early release, missing WEL, overclocking and controller-only evidence', () => {
  const cases = [
    [start, byte(1), byte(0x40), {...end, clocked:2}, byte(0x87)],
    [{...start, wel:false}, ...complete.slice(1)],
    [...complete.slice(0,-1), byte(0), {...end, clocked:4}],
    [...complete.slice(0,-1), {kind:'controller', value:0xc101}],
    [...complete.slice(0,-1), {...end, clocked:2}],
  ];
  for (const events of cases) assert.equal(isCompleteConfigWrite(events), false);
});
