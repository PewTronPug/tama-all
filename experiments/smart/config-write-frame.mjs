// Diagnostic predicate for one isolated, observed SPI transaction.
// Events must come from the bus, including sampled WEL at assertion.
export function isCompleteConfigWrite(events) {
  if (events.length !== 5) return false;
  const [assertion, opcode, status, configuration, release] = events;
  const isByte = event => event?.kind === 'byte' &&
    Number.isInteger(event.value) && event.value >= 0 && event.value <= 0xff;
  return assertion?.kind === 'falling' && assertion.wel === true &&
    isByte(opcode) && opcode.value === 1 && isByte(status) && isByte(configuration) &&
    release?.kind === 'rising' && release.clocked === 3;
}
