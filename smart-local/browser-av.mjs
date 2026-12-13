// Browser-facing Smart A/V input. Only forwards native PCM and latched LCD pixels.
export const WIDTH = 128;
export const HEIGHT = 128;
export const PCM_RATE = 48000;
export const MAX_PCM = 4096;
const LCD_WORDS = WIDTH * HEIGHT;

export function rgb565ToRgba(words, out = new Uint8ClampedArray(LCD_WORDS * 4)) {
  if (!(words instanceof Uint16Array) || words.length !== LCD_WORDS ||
      !(out instanceof Uint8ClampedArray) || out.length !== LCD_WORDS * 4) {
    throw new TypeError('Invalid Smart LCD frame');
  }
  for (let i = 0; i < words.length; i++) {
    const pixel = words[i], j = i * 4;
    const r = pixel >>> 11, g = (pixel >>> 5) & 63, b = pixel & 31;
    out[j] = (r << 3) | (r >>> 2);
    out[j + 1] = (g << 2) | (g >>> 4);
    out[j + 2] = (b << 3) | (b >>> 2);
    out[j + 3] = 255;
  }
  return out;
}

export function smartCanvas(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d', {alpha:false});
  if (!context) throw new Error('Smart cannot open a canvas');
  const image = context.createImageData(WIDTH, HEIGHT);
  let lastSequence = -1;
  return {
    present(sequence, words) {
      if (!Number.isSafeInteger(sequence) || sequence < 0) throw new TypeError('Invalid frame sequence');
      if (sequence <= lastSequence) return false;
      rgb565ToRgba(words, image.data);
      context.putImageData(image, 0, 0);
      lastSequence = sequence;
      return true;
    },
    clear() {
      lastSequence = -1;
      context.clearRect(0, 0, WIDTH, HEIGHT);
    }
  };
}

export function smartPcm(context, destination = context.destination) {
  let scheduledUntil = 0, muted = false;
  const live = new Set();
  function clear() {
    for (const source of live) {
      source.onended = null;
      try { source.stop(); } catch { /* Already ended */ }
      source.disconnect();
    }
    live.clear();
    scheduledUntil = 0;
  }
  return {
    // Call only from an explicit play/sound gesture. Never synthesize a substitute beep.
    async unlock() { if (context.state === 'suspended') await context.resume(); return context.state === 'running'; },
    push(samples) {
      if (!(samples instanceof Int16Array) || !samples.length || samples.length > MAX_PCM) throw new TypeError('Invalid Smart PCM block');
      if (muted || context.state !== 'running') return 'inactive';
      const start = Math.max(context.currentTime + .012, scheduledUntil);
      const end = start + samples.length / PCM_RATE;
      if (end - context.currentTime > .2) return 'backpressure';
      const data = context.createBuffer(1, samples.length, PCM_RATE);
      const channel = data.getChannelData(0);
      for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;
      const source = context.createBufferSource();
      source.buffer = data; source.connect(destination);
      source.onended = () => { live.delete(source); source.disconnect(); };
      source.start(start);
      live.add(source); scheduledUntil = end;
      return 'queued';
    },
    mute(value) { muted = Boolean(value); if (muted) clear(); },
    clear
  };
}
