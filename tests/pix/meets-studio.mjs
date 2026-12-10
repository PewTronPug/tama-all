const SIZE = 128;
const themes = {
  'strawberry-sky': ['#fbd4e4','#fff3d9','#ec9fbf','#c7628c','#ad8cba','#6f476b'],
  'mint-garden': ['#caefe0','#fff1c5','#a2d9b1','#66a583','#97c890','#456b5f'],
  'moon-room': ['#372956','#fff1c4','#6c5e9a','#a190d2','#594477','#33264f'],
};

export function fitWallpaper(width, height, mode) {
  if (!(width > 0 && height > 0 && Number.isFinite(width + height))) throw new RangeError('Invalid image size');
  const scale = (mode === 'contain' ? Math.min : Math.max)(SIZE / width, SIZE / height);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  return [Math.floor((SIZE - w) / 2), Math.floor((SIZE - h) / 2), w, h];
}

function paintTheme(ctx, key) {
  const [sky,bright,wall,trim,floor,dark] = themes[key];
  const fill = (color,x,y,w,h) => { ctx.fillStyle = color; ctx.fillRect(x,y,w,h); };
  fill(wall,0,0,SIZE,SIZE);
  for (let x = 4; x < SIZE; x += 12) fill(trim,x,0,2,86);
  fill(dark,33,13,62,55);
  fill(bright,36,16,56,49);
  fill(sky,39,19,50,42);
  fill(bright,73,23,8,8);
  fill(bright,75,21,4,12);
  fill(bright,43,43,16,4);
  fill(bright,46,40,8,4);
  fill(bright,72,51,12,3);
  fill(bright,75,48,6,3);
  fill(dark,29,64,70,4);
  fill(trim,0,83,SIZE,6);
  fill(floor,0,89,SIZE,39);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 8; col++) if ((row+col)%2 === 0) fill(trim,col*16,89+row*8,16,8);
  }
  fill(dark,29,99,70,17);
  fill(bright,32,101,64,12);
  fill(sky,37,103,54,8);
  for (const x of [11,107]) {
    fill(dark,x+2,62,3,14);
    fill(sky,x-3,63,6,5); fill(sky,x+5,59,6,6);
    fill(bright,x-2,75,11,4); fill(dark,x,79,7,8);
  }
}

export function initMeetsStudio(panel) {
  if (!panel) return;
  const el = name => panel.querySelector('[data-studio="' + name + '"]');
  const canvas = el('preview');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    el('editor').hidden = true;
    el('status').textContent = 'This browser cannot draw the wallpaper preview.';
    return;
  }
  const preset = el('preset');
  const file = el('file');
  const fit = el('fit');
  const backdrop = el('backdrop');
  const status = el('status');
  let custom = null;
  let generation = 0;

  function draw() {
    if (!custom) paintTheme(ctx, preset.value);
    else {
      ctx.fillStyle = backdrop.value;
      ctx.fillRect(0,0,SIZE,SIZE);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(custom, ...fitWallpaper(custom.naturalWidth, custom.naturalHeight, fit.value));
    }
    fit.disabled = backdrop.disabled = !custom;
    canvas.setAttribute('aria-label', custom ? 'Preview of your imported wallpaper' : preset.selectedOptions[0].text + ' wallpaper preview');
  }

  function usePreset() {
    generation++;
    custom = null;
    status.textContent = '';
    draw();
  }
  preset.addEventListener('change', usePreset);
  el('reset').addEventListener('click', usePreset);
  fit.addEventListener('change', draw);
  backdrop.addEventListener('input', draw);
  file.addEventListener('change', () => {
    const [imageFile] = file.files;
    file.value = '';
    if (!imageFile) return;
    const current = ++generation;
    if (imageFile.size > 12 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/i.test(imageFile.type)) {
      status.textContent = 'Choose a PNG, JPEG or WebP up to 12 MB.';
      return;
    }
    const url = URL.createObjectURL(imageFile);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (current !== generation) return;
      if (!img.naturalWidth || !img.naturalHeight) {
        status.textContent = 'That image could not be opened.';
        return;
      }
      custom = img;
      draw();
      status.textContent = 'Image loaded. It stays on this device.';
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (current === generation) status.textContent = 'That image could not be opened.';
    };
    img.src = url;
  });
  el('export').addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = 'tama-' + (custom ? 'custom-wallpaper' : preset.value) + '-128.png';
    a.href = canvas.toDataURL('image/png');
    panel.append(a);
    a.click();
    a.remove();
    status.textContent = 'PNG ready. Use in game adds this wallpaper to your pet.';
  });
  draw();
}
