// TG18 live Param +0x20 and its working flash copy. The core discovers
// Param from the loaded firmware; never guess an address for an unknown ROM.
export function getMeetsAccount(core, exports) {
  const param=core.care_profile()>>>0;
  if (param<0xf800c000 || param>0xf800f000) throw Error('This firmware’s points layout could not be verified.');
  const sram=exports.meets_sram_base?.()>>>0;
  const flash=exports.meets_flash_base?.()>>>0;
  const memory=exports.memory.buffer;
  const live=sram+(param-0xf8000000), saved=flash+0x7fe000;
  if (!sram || !flash || memory.byteLength<Math.max(live,saved)+0x60) throw Error('Launch Meets / On first.');
  const ready=at=>new Uint8Array(memory,at,0x60).some((b,i)=>i!==0x20 && i!==0x21 && b!==0 && b!==255);
  if (!ready(live) || !ready(saved)) throw Error('Finish in-game setup and let your pet save first.');
  const view=new DataView(memory);
  return {
    read: () => view.getUint16(live+0x20,true),
    flashPoints: () => view.getUint16(saved+0x20,true),
    set: (value,flashValue=value) => {
      if (![value,flashValue].every(v=>Number.isInteger(v)&&v>=0&&v<=65535)) throw Error('Points must be between 0 and 65,535.');
      view.setUint16(live+0x20,value,true);
      view.setUint16(saved+0x20,flashValue,true);
    },
  };
}
