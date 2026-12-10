// Sonix timer 6's channel-1 PWM is the Pix speaker on this firmware.
// Read the guest's period, compare and gate, not a prerecorded chime.
export const PIX_PWM_CLOCK_HZ = 12_000_000;
export function decodePixPwm(snapshot) {
  const period = snapshot & 0xffff, compare = snapshot >>> 16;
  if (period < 32 || compare === 0 || compare >= period) return { hz: 0, duty: 0 };
  return { hz: PIX_PWM_CLOCK_HZ / period, duty: (period - compare) / period };
}
const blep = (phase, step) => {
  if (phase < step) { const t = phase / step; return t + t - t*t - 1; }
  if (phase > 1 - step) { const t = (phase - 1) / step; return t*t + t + t + 1; }
  return 0;
};

export function createPixPwmRenderer() {
  let phase = 0, gain = 0, previous = { hz: 0, duty: 0 }, remainder = 0;
  return {
    render(patterns, sampleRate, speed = 1) {
      const stretch = Number.isFinite(speed) && speed > 0 ? speed : 1;
      const exact = sampleRate * .005 / stretch;
      const time = remainder + exact * patterns.length;
      const out = new Float32Array(Math.floor(time));
      let at = 0, remainderAt = remainder;
      const glide = Math.min(1, 1 / (sampleRate * .0012));
      for (const pattern of patterns) {
        const next = decodePixPwm(pattern);
        const sounding = next.hz > 0 && next.hz < sampleRate * .45;
        if (sounding) previous = next;
        if (!sounding && !gain) phase = 0;
        const sampleCount = Math.floor(remainderAt + exact);
        remainderAt += exact - sampleCount;
        const step = previous.hz / sampleRate;
        for (let n = 0; n < sampleCount && at < out.length; n++, at++) {
          gain = sounding ? Math.min(1, gain + glide) : Math.max(0, gain - glide);
          if (step <= 0 || step >= .45 || !gain) { out[at] = 0; continue; }
          const d = previous.duty;
          const opposite = (phase - d + 1) % 1;
          let value = (phase < d ? 1 : -1) + blep(phase, step) - blep(opposite, step);
          value -= 2*d - 1; // AC-coupled speaker: remove PWM DC.
          out[at] = Math.max(-1, Math.min(1, value * gain * .4));
          phase = (phase + step) % 1;
        }
      }
      remainder = time - out.length;
      return out;
    },
    reset() { phase = gain = remainder = 0; previous = { hz: 0, duty: 0 }; },
  };
}

export function createPixSpeaker() {
  const renderer = createPixPwmRenderer();
  const active = new Set();
  let next = 0;
  let events = 0, last = 0, hz = 0;
  return {
    get eventCount() { return events; },
    get frequency() { return hz; },
    submit(context, destination, patterns, speed) {
      if (!patterns.length) return;
      for (const p of patterns) {
        if (p && p !== last) events++;
        last = p;
      }
      hz = decodePixPwm(last).hz;
      if (context?.state !== 'running' || !destination) return;
      const data = renderer.render(patterns, context.sampleRate, speed);
      const now = context.currentTime;
      if (data.length === 0) return;
      const audible = data.some(v => Math.abs(v) > 1e-5);
      if (!audible) {
        // Preserve guest silence while an audible stream is already queued.
        // After idle, let the next sound start a fresh clock anchor instead
        // of scheduling silent nodes or accumulating obsolete delay.
        if (next > now) next += data.length / context.sampleRate;
        return;
      }
      if (next > now + .15) { // Don't build a backlog after a throttled tab.
        for (const source of active) { try { source.stop(); } catch {} }
        active.clear();
        next = 0;
      }
      const buf = context.createBuffer(1, data.length, context.sampleRate);
      buf.copyToChannel(data, 0);
      const source = context.createBufferSource();
      source.buffer = buf; source.connect(destination);
      const start = Math.max(next, now + .018);
      next = start + buf.duration;
      active.add(source);
      source.onended = () => { active.delete(source); source.disconnect(); };
      source.start(start);
    },
    stop() {
      for (const source of active) { try { source.stop(); } catch {} }
      active.clear(); renderer.reset(); next = last = hz = 0;
    },
  };
}
