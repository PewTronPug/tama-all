// Local firmware identification only (not a trusted boot signature).
// Header/board layout documented by ParaLab: https://github.com/x43x61x69/ParaLab
const marker = (bytes, offset, literal) =>
  [...literal].every((ch,i) => bytes[offset+i] === ch.charCodeAt(0));
export function identifyMyLabFirmware(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 0x1000000) return null;
  const h=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (!marker(bytes,0,'SONIXDEV') || h.getUint32(0x1f8,true)!==0x5a5a0033 ||
      !marker(bytes,0x100000,'SN_FWIN\0') || !marker(bytes,0x186a40,'SONIXDEV') ||
      !marker(bytes,0x18b7b3,'PSID_YD03_MYLAB_CHARA')) return null;
  const version=String.fromCharCode(...bytes.subarray(0x100008,0x100010)).replace(/\0+$/,'');
  const compatibility=marker(bytes,0x19d100,'PLMLABP1') || marker(bytes,0x19d100,'PXMLABP1');
  return {version:/^v\d+\.\d+\.\d+$/.test(version)?version:null,compatibility};
}
export function guardParadiseFirmware(model,bytes) {
  if (model==='paradise' && identifyMyLabFirmware(bytes)) {
    throw Error('This is My Lab Tamagotchi firmware, not a Paradise handheld dump. My Lab playback is not ready yet.');
  }
}
