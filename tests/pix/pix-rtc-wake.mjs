// Emulate the missing Pix cold wake without modifying firmware or a persisted
// snapshot. This uses the same flash pages and external calendar as hardware,
// and discards volatile state only after a replacement core is ready.
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const parse = bytes => JSON.parse(decoder.decode(bytes));
const state = packet => parse(Uint8Array.from(packet.payload));

function isTimedBoardPowerOff(machine) {
  const rtc = machine.periph?.pix_i2c?.rtc;
  const port = machine.periph?.port4;
  const blocks = machine.pages_flash;
  if (!(rtc && port && blocks)) return false;
  const committed = [blocks[2046]?.[0], blocks[2047]?.[0]];
  const sameSleepMode = committed[0] === committed[1] && (committed[0] & 0x60) === 0x20;
  // Firmware toggles the output while power is pending. The RTC can expire
  // at either electrical phase; the committed sleep marker is authoritative.
  return sameSleepMode && (port.direction & 1024) !== 0 &&
    (rtc[14] & 0x83) === 0x82 && rtc[15] === 0 && (rtc[1] & 0x15) === 0x05;
}

function isCalendarBoardPowerOff(machine) {
  const rtc=machine.periph?.pix_i2c?.rtc,port=machine.periph?.port4,flash=machine.pages_flash;
  if(!rtc||!port||!flash)return false;
  const left=flash[2046]?.[0],right=flash[2047]?.[0];
  return left===right&&(left&0x60)===0x20&&(port.direction&1024)!==0&&
    (rtc[1]&0x02)!==0&&(rtc[14]&0x80)===0&&[9,10,11,12].some(i=>(rtc[i]&0x80)===0);
}

// Explicit physical-style shutter transition only. Never reinterpret tap
// pads as a board power request, and leave active camera/shutter behavior alone.
export function takePixStandbyShutter(core,createCleanCore) {
  if (core.pixCalendarStandbyHint?.() === false) return null;
  const old=core.save();
  if(!isCalendarBoardPowerOff(state(parse(old)).machine))return null;
  const next=createCleanCore();
  try{restoreRetainedPixBoot(next,old);return next;}
  catch(error){next.free();throw error;}
}

// Explicit recovery creates a new volatile machine from existing, committed
// Pix flash/calendar data. The caller owns the untouched original checkpoint.
export function restoreRetainedPixBoot(cleanCore, checkpoint) {
  const savedPacket = parse(checkpoint);
  const cleanPacket = parse(cleanCore.save());
  if (savedPacket.version !== cleanPacket.version ||
      savedPacket.core !== 'Pix' || cleanPacket.core !== 'Pix' ||
      JSON.stringify(savedPacket.rom) !== JSON.stringify(cleanPacket.rom)) {
    throw Error('This checkpoint does not match your Pix ROM.');
  }
  const saved = state(savedPacket).machine;
  const clean = state(cleanPacket);
  const i2c = saved?.periph?.pix_i2c;
  if (!(saved?.pages_flash && Object.keys(saved.pages_flash).length &&
        Array.isArray(i2c?.rtc) && i2c.rtc.length === 16 &&
        Number.isFinite(i2c.subsecond_cycles) && i2c.subsecond_cycles >= 0)) {
    throw Error('This checkpoint has no saved Pix game data to recover.');
  }
  clean.machine.pages_flash = saved.pages_flash;
  clean.machine.periph.pix_i2c.rtc = i2c.rtc;
  clean.machine.periph.pix_i2c.subsecond_cycles = i2c.subsecond_cycles;
  cleanPacket.payload = Array.from(encoder.encode(JSON.stringify(clean)));
  cleanCore.restore(encoder.encode(JSON.stringify(cleanPacket)));
}

export function takePixRtcWake(raw, core, createCleanCore) {
  if (!raw.pix_take_rtc_wake_edge?.()) return null;
  const suspended = state(parse(core.save())).machine;
  const calendar = isCalendarBoardPowerOff(suspended) && (suspended.periph.pix_i2c.rtc[1] & 0x0a) === 0x0a;
  if (!isTimedBoardPowerOff(suspended) && !calendar) return null;
  const next = createCleanCore();
  try {
    const packet = parse(next.save());
    const reset = state(packet);
    reset.machine.pages_flash = suspended.pages_flash;
    reset.machine.periph.pix_i2c.rtc = suspended.periph.pix_i2c.rtc;
    reset.machine.periph.pix_i2c.subsecond_cycles = suspended.periph.pix_i2c.subsecond_cycles;
    packet.payload = Array.from(encoder.encode(JSON.stringify(reset)));
    next.restore(encoder.encode(JSON.stringify(packet)));
    return next;
  } catch (error) {
    next.free();
    throw error;
  }
}
