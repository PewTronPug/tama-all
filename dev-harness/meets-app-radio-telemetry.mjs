// Passive address-only classification of the pinned Paramix T18 source.
// No packet bytes, replay, application protocol, Bluetooth, or guest calls.
const GPIO = 0xc0000064, IR_DATA = 0xc0060000, IR_CTRL = 0xc0060008, IR_STATUS = 0xc0060010;
const RADIO_TX = 0xc0080008, RADIO_STATUS = 0xc008000c, RADIO_RX = 0xc0080010, RADIO_IRQ = 0xc0080014;
const COUNT_CAP = 8192;
const count = () => ({writes:0, reads:0});
const actions = Object.freeze({
  [IR_DATA]: ['toy', 'data'], [IR_CTRL]: ['toy', 'control'], [IR_STATUS]: ['toy','status'],
  [RADIO_TX]: ['app','dataTx'], [RADIO_RX]: ['app','dataRx'], [RADIO_STATUS]: ['app','status'],
  [RADIO_IRQ]: ['app','status'], [GPIO]: ['app','sharedGpio'],
});
export function summarizeMeetsAddressTrace(events) {
  if (!Array.isArray(events) || events.length > COUNT_CAP) throw new Error('Expected bounded address-only trace');
  const toy = {data:count(), control:count(), status:count()};
  const app = {dataTx:count(), dataRx:count(), status:count(), sharedGpio:count()};
  const groups = {toy, app};
  let prev=-1, other=0;
  for (const event of events) {
    if (!event || typeof event !== 'object' || Object.keys(event).length !== 3 ||
        !['cycle','op','addr'].every(k => Object.hasOwn(event,k)) ||
        !Number.isSafeInteger(event.cycle) || event.cycle < 0 || event.cycle < prev ||
        !Number.isInteger(event.addr) || event.addr < 0 || event.addr > 0xffffffff ||
        (event.op !== 'read' && event.op !== 'write')) throw new Error('Expected ordered address-only trace');
    prev = event.cycle;
    const match = actions[event.addr];
    if (!match) { other++; continue; }
    groups[match[0]][match[1]][event.op === 'read' ? 'reads' : 'writes']++;
  }
  return {stamp:'ADDRESS TELEMETRY ONLY', toy, app, other, stationVerified:false, unlocks:false};
}
