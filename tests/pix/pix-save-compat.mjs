// Browser releases before the upper SRAM fix used a shorter Pix-only snapshot.
export function expandLegacyPixSave(bytes) {
  const decode = new TextDecoder('utf-8', { fatal: true });
  const encode = new TextEncoder();
  const outer = JSON.parse(decode.decode(bytes));
  if (outer.version !== 1 || outer.core !== 'Pix' || !Array.isArray(outer.payload)) return null;
  const inner = JSON.parse(decode.decode(Uint8Array.from(outer.payload)));
  if (!Array.isArray(inner.machine?.sram) || inner.machine.sram.length !== 0x20000) return null;
  inner.machine.sram = inner.machine.sram.concat(new Array(0x20000).fill(0));
  outer.payload = Array.from(encode.encode(JSON.stringify(inner)));
  return encode.encode(JSON.stringify(outer));
}
