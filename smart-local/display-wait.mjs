// Host UI only. Never skips firmware time or modifies a guest framebuffer.
export function smartDisplayWait(setWaiting, now = () => performance.now()) {
  let lastTouch = -Infinity, darkAt = null, seenLit = false, announced = false;
  function show(value) { if (value !== announced) { announced = value; setWaiting(value); } }
  function reset() { lastTouch = -Infinity; darkAt = null; seenLit = false; show(false); }
  return {
    input(mask) { if (mask & 15) lastTouch = now(); },
    frame(words, guestBusy) {
      const lit = words.some(pixel => pixel !== 0);
      if (lit) { seenLit = true; darkAt = null; show(false); return; }
      const t = now();
      if (!guestBusy || !seenLit) { darkAt = null; show(false); return; }
      if (darkAt === null && t - lastTouch < 3000) darkAt = t;
      if (darkAt !== null) show(t - darkAt >= 450 && t - darkAt < 12000);
    },
    reset
  };
}
