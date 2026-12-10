// The browser camera is opt-in. Pixels are only sent into the local game core.
export const PIX_CAMERA_WIDTH = 192;
export const PIX_CAMERA_HEIGHT = 144;
export const PIX_CAMERA_BLOCK_HEIGHT = 8;

export function rgb565FromRgba(rgba, out = new Uint16Array(PIX_CAMERA_WIDTH * PIX_CAMERA_HEIGHT)) {
  if (rgba.length !== out.length * 4) throw new RangeError('Unexpected camera frame size');
  for (let i = 0, at = 0; i < out.length; i++, at += 4) {
    out[i] = ((rgba[at] & 0xf8) << 8) | ((rgba[at + 1] & 0xfc) << 3) | (rgba[at + 2] >> 3);
  }
  return out;
}

export function cameraCrop(width, height) {
  const ratio = PIX_CAMERA_WIDTH / PIX_CAMERA_HEIGHT;
  const w = Math.min(width, height * ratio), h = w / ratio;
  return [(width - w) / 2, (height - h) / 2, w, h];
}

export function createPixPhoneCamera(video, emit, onState) {
  const canvas = document.createElement('canvas');
  canvas.width = PIX_CAMERA_WIDTH; canvas.height = PIX_CAMERA_HEIGHT;
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  const pixels = new Uint16Array(canvas.width * canvas.height);
  let stream = null, generation = 0, timer = null, disposeEnded = null;
  function stop({ notify = true } = {}) {
    generation++;
    clearInterval(timer); timer = null;
    disposeEnded?.(); disposeEnded = null;
    if (stream) for (const track of stream.getTracks()) track.stop();
    stream = null;
    video.pause(); video.srcObject = null; video.hidden = true;
    emit(null);
    if (notify) onState('off');
  }
  async function start(facingMode) {
    stop({ notify: false });
    const intended = generation;
    if (!navigator.mediaDevices?.getUserMedia || !context) {
      onState('error', 'Open the private link in Safari or a supported browser to use a camera.');
      return;
    }
    onState('asking');
    try {
      const requested = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facingMode }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15, max: 30 } },
      });
      if (intended !== generation || document.hidden) {
        for (const track of requested.getTracks()) track.stop();
        if (intended === generation) stop();
        return;
      }
      stream = requested;
      const tracks = stream.getVideoTracks();
      const disconnected = () => {
        if (intended !== generation) return;
        stop({ notify: false }); onState('error', 'Camera disconnected. Test colors are back on.');
      };
      const live = () => tracks.length > 0 && tracks.every(track => track.readyState === 'live');
      // A device can disconnect during the pending play() promise; register
      // before playback and validate at both boundaries.
      for (const track of tracks) track.addEventListener('ended', disconnected);
      disposeEnded = () => { for (const track of tracks) track.removeEventListener('ended', disconnected); };
      if (!live()) return disconnected();
      video.srcObject = stream; video.hidden = false;
      video.muted = true; video.playsInline = true;
      await video.play();
      if (intended !== generation) return;
      if (document.hidden) return stop();
      if (!live()) return disconnected();
      let lastFrame = -1;
      function capture() {
        if (intended !== generation || document.hidden || video.readyState < 2 || !video.videoWidth || !video.videoHeight ||
            lastFrame === video.currentTime) return;
        lastFrame = video.currentTime;
        const [x, y, w, h] = cameraCrop(video.videoWidth, video.videoHeight);
        context.drawImage(video, x, y, w, h, 0, 0, canvas.width, canvas.height);
        emit(rgb565FromRgba(context.getImageData(0, 0, canvas.width, canvas.height).data, pixels));
      }
      timer = setInterval(() => {
        try { capture(); } catch {
          if (intended !== generation) return;
          stop({ notify: false }); onState('error', 'Could not read the camera picture. Test colors are back on.');
        }
      }, 66);
      capture();
      onState('live', facingMode);
    } catch (error) {
      if (intended !== generation) return;
      stop({ notify: false });
      const reason = error?.name === 'NotAllowedError' ? 'Camera permission was not granted. You can still use the test colors.'
        : error?.name === 'NotFoundError' ? 'No camera was found. You can still use the test colors.'
        : 'Could not start the camera. Check that another app is not using it.';
      onState('error', reason);
    }
  }
  return { start, stop };
}
