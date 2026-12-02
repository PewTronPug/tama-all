const $ = (selector) => document.querySelector(selector);
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline cache unavailable:', error)));
}
const DB_NAME = 'pocketpet-browser-v1';
const MODELS = {
  paradise: { id: 0, title: 'Tamagotchi Paradise', badge: 'SNC73410 · 16 MB', desc: 'Virtual paradise device · rotary wheel + buttons' },
  idl: { id: 1, title: 'Tamagotchi iD L', badge: 'S1C33 · 8 MB', desc: 'Colour generation · iD L hardware profile', audio: { frequencyScale: .64, waveform: 'square', lowpassHz: 5000, lowpassQ: .75, peakHz: 3100, peakQ: 1.7, peakDb: 1.8, attack: .004, release: .004 } },
  fouru: { id: 2, title: 'Tamagotchi 4U', badge: 'S1C33 · 8 MB', desc: 'Colour generation · 4U hardware profile', audio: { frequencyScale: .64, waveform: 'square', lowpassHz: 4900, lowpassQ: .8, peakHz: 3000, peakQ: 1.8, peakDb: 2, attack: .004, release: .004 } },
  on: { id: 3, title: 'Tamagotchi Meets / On', badge: 'TG18 · 8 MB', desc: 'Meets / On ARM7 firmware', audio: { frequencyScale: .64, waveform: 'square', lowpassHz: 5100, lowpassQ: .75, peakHz: 3300, peakQ: 1.6, peakDb: 1.8, attack: .004, release: .004 } },
  ps: { id: 4, title: "Tamagotchi P's", badge: 'S1C33 · 8 MB', desc: "Colour generation · P's hardware profile", audio: { frequencyScale: .64, waveform: 'square', lowpassHz: 5000, lowpassQ: .75, peakHz: 3200, peakQ: 1.8, peakDb: 2, attack: .004, release: .004 } },
  id: { id: 6, title: 'Tamagotchi iD', badge: 'S1C33 · 8 MB', desc: 'Colour generation · iD hardware profile', audio: { frequencyScale: .64, waveform: 'square', lowpassHz: 5000, lowpassQ: .75, peakHz: 3100, peakQ: 1.7, peakDb: 1.8, attack: .004, release: .004 } },
  fouruplus: { id: 7, title: 'Tamagotchi 4U+', badge: 'S1C33 · 8 MB', desc: 'Colour generation · 4U+ hardware profile', audio: { frequencyScale: .64, waveform: 'square', lowpassHz: 4900, lowpassQ: .8, peakHz: 3000, peakQ: 1.8, peakDb: 2, attack: .004, release: .004 } },
  pluscolor: { id: 8, title: 'Tamagotchi Plus Color', badge: 'S1C33 · 4 MB', desc: 'Colour generation · Plus Color hardware profile', audio: { frequencyScale: .64, waveform: 'square', lowpassHz: 5000, lowpassQ: .75, peakHz: 3100, peakQ: 1.7, peakDb: 1.8, attack: .004, release: .004 } },
  p1: { id: 9, title: 'Tamagotchi Original P1', badge: 'SM510 · 12 KB', desc: 'Original Gen 1 vintage virtual pet' },
  p2: { id: 10, title: 'Tamagotchi P2', badge: 'SM510 · 12 KB', desc: 'Gen 2 and compatible vintage releases' },
  tamago: { id: 11, title: 'TamaTown Tama-Go', badge: 'T7 · 640 KB', desc: 'Tama-Go monochrome firmware and EEPROM' },
  friends: { id: 12, title: 'Tamagotchi Friends', badge: 'T7 · 768 KB', desc: 'Friends monochrome firmware and EEPROM' },
  smart: { id: 13, title: 'Tamagotchi Smart', badge: 'CORE REQUIRED', desc: 'Local ROM storage is ready. Smart hardware emulation is not implemented.', available: false },
  pix: { id: 14, title: 'Tamagotchi Pix', badge: 'SNC7320A · PARTIAL', desc: 'Firmware and startup display run; touch input and audio hardware are still being mapped.' },
  pixparty: { id: 15, title: 'Tamagotchi Pix Party', badge: 'SNC7320A · PARTIAL', desc: 'Pix Party firmware route is available; touch, audio and model-specific behavior remain unverified.' },
};
const db = new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, 2);
  request.onupgradeneeded = () => {
    for (const name of ['roms', 'keys', 'saves', 'meta']) {
      if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' });
    }
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const all = async (store) => new Promise(async (resolve, reject) => {
  const request = (await db).transaction(store, 'readonly').objectStore(store).getAll();
  request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
});
const get = async (store, id) => new Promise(async (resolve, reject) => {
  const request = (await db).transaction(store, 'readonly').objectStore(store).get(id);
  request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
});
const put = async (store, row) => new Promise(async (resolve, reject) => {
  const tx = (await db).transaction(store, 'readwrite'); tx.objectStore(store).put(row);
  tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
});
const del = async (store, id) => new Promise(async (resolve, reject) => {
  const tx = (await db).transaction(store, 'readwrite'); tx.objectStore(store).delete(id);
  tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
});
const getSave = async (rom) => await get('saves', rom.id) ||
  ((await get('saves', rom.hash))?.model === rom.model ? await get('saves', rom.hash) : null);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const toast = (message) => { const node = $('#toast'); node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 2600); };

let model = 'paradise', activeRom = null, core = null, running = false, raf = 0, last = 0, autoSave = 0;
let buttonMask = 0, wasm = null, wasmPromise = null, audioContext = null, lastAudio = 0, frameImage = null;

function show(which) {
  $('#home').hidden = which !== 'home'; $('#workspace').hidden = which !== 'workspace'; $('#library').hidden = which !== 'library';
}
function setLoading(title, detail, progress = null) {
  $('#loadingTitle').textContent = title; $('#loadingDetail').textContent = detail;
  const bar = $('#loadingProgress');
  if (progress === null) { bar.removeAttribute('value'); $('#loadingPercent').textContent = 'WORKING'; }
  else { bar.value = Math.max(0, Math.min(1, progress)); $('#loadingPercent').textContent = `${(bar.value * 100).toFixed(1)}%`; }
  $('#loadingOverlay').hidden = false;
}
function hideLoading() { $('#loadingOverlay').hidden = true; }
function drawIdle() {
  $('#screen').width = 128; $('#screen').height = 128;
  const ctx = $('#screen').getContext('2d', { alpha: false }); ctx.fillStyle = '#c8d5ac'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#253529'; ctx.font = '9px monospace'; ctx.textAlign = 'center'; ctx.fillText('POCKETPET', 64, 58); ctx.fillText('SELECT ROM', 64, 74);
}
function updateStatus(text, isRunning = false) {
  $('#status').innerHTML = `<i></i> ${esc(text)}`; $('#status').classList.toggle('running', isRunning);
}
function stop() {
  running = false; cancelAnimationFrame(raf); clearInterval(autoSave);
  releaseAllButtons();
  stopParadiseVoices();
  stopLegacyToneForParadise();
  if (core && activeRom) saveState(false).catch(() => {});
  core?.free(); core = null; frameImage = null; updateStatus('DEVICE READY');
}
async function openWorkspace(nextModel) {
  if (nextModel === 'paradise' && model !== 'paradise') stopLegacyToneForParadise();
  stop(); model = nextModel; if (activeRom?.model !== model) activeRom = null;
  const spec = MODELS[model]; $('#modelEyebrow').textContent = `DEVICE ${String(spec.id + 1).padStart(2, '0')} / LOCAL WORKSPACE`;
  $('#addRom').textContent = model === 'pix' || model === 'pixparty' ? '＋ ADD .U5 / .BIN' : '＋ ADD .BIN';
  $('#modelTitle').textContent = spec.title; $('#modelDescription').textContent = spec.desc; $('#modelBadge').textContent = spec.badge;
  updateStatus(spec.available === false ? 'EMULATOR CORE UNAVAILABLE' : 'DEVICE READY');
  $('#launch').textContent = spec.available === false ? 'EMULATOR CORE UNAVAILABLE' : 'LAUNCH DEVICE ↗';
  for (const id of ['play','pause','reset','saveNow','exportSave','importSave','saveMeta','muteAudio','volume']) $(`#${id}`).disabled = spec.available === false;
  document.querySelectorAll('[data-key]').forEach((button) => { button.disabled = spec.available === false; });
  $('#keysPanel').hidden = model !== 'paradise';
  $('#editorNote').textContent = spec.available === false ? 'Save editing and audio require a compatible emulator core.' : model === 'paradise'
    ? 'No Paradise game RAM/flash fields are mapped yet; these are local notes only.'
    : `No game RAM/flash fields are mapped for ${spec.title}; these are local notes only.`;
  show('workspace'); await refreshRoms(); await refreshKey(); drawIdle();
}
document.querySelectorAll('.device').forEach((button) => button.addEventListener('click', () => openWorkspace(button.dataset.model)));
$('#backHome').onclick = () => { stop(); show('home'); };
$('#libraryButton').onclick = async () => { await refreshLibrary(); show('library'); };
$('#libraryBack').onclick = () => show('home');

async function refreshRoms() {
  const rows = (await all('roms')).filter((row) => row.model === model);
  $('#romList').innerHTML = rows.length ? rows.map((row) => `<div class="rom-row"><span>${esc(row.name)}<small>${(row.bytes / 1048576).toFixed(2)} MB · ${row.hash.slice(0, 12)}</small></span><span><button data-select="${esc(row.id)}">SELECT</button> <button data-delete="${esc(row.id)}" aria-label="Remove ROM">×</button></span></div>`).join('') : '<div class="active-rom">No ROM stored for this device.</div>';
  $('#romList').querySelectorAll('[data-select]').forEach((button) => button.onclick = async () => selectRom(await get('roms', button.dataset.select)));
  $('#romList').querySelectorAll('[data-delete]').forEach((button) => button.onclick = async () => {
    const row = await get('roms', button.dataset.delete); await del('roms', button.dataset.delete);
    if (activeRom?.id === row?.id) { activeRom = null; renderActive(); await refreshKey(); }
    await refreshRoms(); await updateCount();
  });
  $('#launch').disabled = !activeRom || activeRom.model !== model || MODELS[model].available === false;
  renderActive();
}
function selectRom(row) {
  // A core belongs to the ROM it booted. Persist and stop it before changing
  // the selected record, otherwise the UI can save the old machine under a
  // newly selected ROM's identity.
  if (core && activeRom?.id !== row?.id) stop();
  activeRom = row; renderActive(); $('#launch').disabled = MODELS[model].available === false; refreshKey();
}
function renderActive() {
  $('#activeRom').textContent = activeRom ? `SELECTED · ${activeRom.name} · ${(activeRom.bytes / 1048576).toFixed(2)} MB${MODELS[model].available === false ? ' · ROM stored; emulator core unavailable' : ''}` : 'Select or add a ROM to begin.';
}
$('#addRom').onclick = () => $('#romFile').click();
$('#romFile').onchange = async (event) => {
  const file = event.target.files[0]; if (!file) return;
  try {
    setLoading('Importing firmware', `${file.name} · reading locally`, null);
    const bytes = await file.arrayBuffer();
    await loadWasm();
    const hash = hex(wasm.rom_sha256(new Uint8Array(bytes)));
    const row = { id: `${model}:${hash}`, model, name: file.name, bytes: file.size, hash, rom: bytes, added: Date.now() };
    await put('roms', row); activeRom = row; await refreshRoms(); await refreshKey(); await updateCount(); toast('ROM stored in this browser profile');
  } catch (error) { toast(`ROM import failed: ${error.message}`); }
  finally { hideLoading(); event.target.value = ''; }
};

async function refreshKey() {
  if (model !== 'paradise') return;
  const record = activeRom && await get('keys', activeRom.hash);
  $('#keyStatus').textContent = record ? `PAIRED · 0x${record.hex} · ${record.romName}` : 'NO KEY PAIRED · automatic recovery runs at launch';
  $('#keyStatus').classList.toggle('ready', !!record); $('#keyInput').value = record ? `0x${record.hex}` : '';
  $('#exportKey').hidden = !record;
}
async function pairKey(value) {
  if (!activeRom || model !== 'paradise') throw Error('Select a Paradise ROM before pairing a key');
  const match = value.trim().match(/^(?:0x)?([0-9a-fA-F]{1,8})$/);
  if (!match) throw Error('Enter a 32-bit hexadecimal key (up to 8 hex digits)');
  const record = { id: activeRom.hash, romName: activeRom.name, hex: match[1].toUpperCase().padStart(8, '0'), romHash: activeRom.hash, updated: Date.now() };
  await put('keys', record); await refreshKey(); toast('Key paired with this ROM');
}
$('#saveKey').onclick = () => pairKey($('#keyInput').value).catch((error) => toast(error.message));
$('#keyFile').onchange = async (event) => {
  try {
    const file = event.target.files[0]; if (!file) return;
    if (file.size === 4) { const bytes = new Uint8Array(await file.arrayBuffer()); await pairKey(`0x${new DataView(bytes.buffer).getUint32(0, true).toString(16)}`); }
    else await pairKey(await file.text());
  } catch (error) { toast(error.message); }
  finally { event.target.value = ''; }
};
$('#exportKey').onclick = async () => {
  const key = activeRom && await get('keys', activeRom.hash); if (!key) return;
  download(new Blob([`0x${key.hex}\n`], { type: 'text/plain' }), `${activeRom.name}.key`);
};

async function loadWasm() {
  if (wasm) return wasm;
  if (!wasmPromise) wasmPromise = (async () => {
    const url = new URL('./pkg/pocketpet_wasm.js?build=pix-ppu-v9', import.meta.url);
    const wasmUrl = new URL('./pkg/pocketpet_wasm_bg.wasm?build=pix-ppu-v9', import.meta.url);
    const { default: initialize } = await import(url); await initialize({ module_or_path: wasmUrl }); return import(url);
  })();
  wasm = await wasmPromise; return wasm;
}
const nextTurn = () => new Promise((resolve) => setTimeout(resolve, 0));
async function recoverParadiseKey(bytes, rom) {
  const scanner = new wasm.BrowserCore();
  if (!scanner.keyscan_start(bytes)) { scanner.free(); throw Error('This image has no recoverable encrypted Paradise load table. Pair a key manually if the dump is encrypted.'); }
  setLoading('Recovering Paradise device key', 'Searching the encrypted boot vectors. Keep this tab open; the scan yields regularly so the page stays responsive.', 0);
  let result = -1;
  while (result === -1) {
    result = scanner.keyscan_step(65536);
    const progress = scanner.keyscan_progress();
    setLoading('Recovering Paradise device key', `Checking key candidates · ${Math.floor(progress * 4294967296).toLocaleString()} tried`, progress);
    if (result === -1) await nextTurn();
  }
  scanner.free();
  if (result < 0) throw Error('Key recovery finished without a match. Enter the key manually or import a .key file.');
  const hexKey = Math.trunc(result).toString(16).toUpperCase().padStart(8, '0');
  await put('keys', { id: rom.hash, romName: rom.name, hex: hexKey, romHash: rom.hash, updated: Date.now(), recovered: true });
  await refreshKey(); toast('Paradise key recovered and paired locally');
  return parseInt(hexKey, 16);
}
$('#launch').onclick = async () => {
  void resumeAudio();
  try {
    if (!activeRom || activeRom.model !== model) throw Error('Choose a ROM for this console');
    if (MODELS[model].available === false) throw Error(`${MODELS[model].title} hardware emulation is not implemented`);
    const launchRom = activeRom, launchModel = model;
    setLoading('Preparing device', 'Loading the shared emulator core', 0.05);
    await loadWasm(); const bytes = new Uint8Array(launchRom.rom);
    let key = null;
    if (model === 'paradise') {
      const paired = await get('keys', launchRom.hash);
      if (paired) key = parseInt(paired.hex, 16);
      else {
        const probe = new wasm.BrowserCore();
        try { probe.load(0, bytes, 0, false); key = null; }
        catch (error) {
          if (!String(error).toLowerCase().includes('key') && !String(error).toLowerCase().includes('encrypt')) throw error;
          key = await recoverParadiseKey(bytes, launchRom);
        } finally { probe.free(); }
      }
    }
    if (activeRom?.id !== launchRom.id || model !== launchModel) throw Error('ROM selection changed during launch. Select the intended dump and launch again.');
    setLoading('Booting firmware', `${MODELS[model].title} · initializing display, input and real-time clock`, 0.82);
    if (core) stop();
    core = new wasm.BrowserCore(); core.load(MODELS[model].id, bytes, key || 0, key !== null);
    if (buttonMask) core.input(buttonMask, 0);
    $('#screen').width = core.width(); $('#screen').height = core.height(); frameImage = null;
    if (model === 'paradise') core.set_rom_name(launchRom.name);
    const saved = await getSave(activeRom);
    if (saved?.state && !new URL(location.href).searchParams.has("fresh")) { try { core.restore(new Uint8Array(saved.state)); } catch (error) { console.warn('Old checkpoint ignored', error); } }
    running = true; last = performance.now(); raf = requestAnimationFrame(loop);
    clearInterval(autoSave); autoSave = setInterval(() => saveState(false).catch(console.error), 15000);
    updateStatus('EMULATOR RUNNING', true); await refreshKey(); setLoading('Device running', 'Firmware is active. Use the on-screen or keyboard controls.', 1);
    setTimeout(hideLoading, 500);
  } catch (error) { console.error(error); hideLoading(); updateStatus('DEVICE READY'); toast(error.message || String(error)); }
};

const canvasContext = $('#screen').getContext('2d', { alpha: false });
function loop(now) {
  if (!running || !core) return;
  const elapsed = Math.min(50000, Math.max(0, Math.round((now - last) * 1000 * 1.04))); last = now;
  try {
    core.tick(elapsed); const w = core.width(), h = core.height(), rgba = core.frame();
    if (!frameImage || frameImage.width !== w || frameImage.height !== h) frameImage = new ImageData(w, h);
    if (rgba.length === frameImage.data.length) { frameImage.data.set(rgba); canvasContext.putImageData(frameImage, 0, 0); }
    $('#status').dataset.pc = `0x${core.program_counter().toString(16).padStart(8, '0')}`;
    $('#status').dataset.cycles = String(core.execution_cycles());
  if (model === 'paradise') audioParadise(core.audio(), core.audio_generation());
  else audioTone(core.audio_hz());
    updateAudioStatus();
    $('#clock').textContent = `RTC · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    raf = requestAnimationFrame(loop);
  } catch (error) { stop(); updateStatus('CORE STOPPED'); toast(error.message || String(error)); }
}

const heldButtons = { a: new Set(), b: new Set(), c: new Set() };
const pointerButtons = new Map();
function syncButtons() {
  const next = (heldButtons.a.size ? 1 : 0) | (heldButtons.b.size ? 2 : 0) | (heldButtons.c.size ? 4 : 0);
  if (next === buttonMask) return;
  buttonMask = next;
  if (core) core.input(buttonMask, 0);
  document.querySelectorAll('.controls [data-key]').forEach((element) => {
    if (element.dataset.key !== 'wheel') element.classList.toggle('held', heldButtons[element.dataset.key].size > 0);
  });
}
function holdButton(which, source) { heldButtons[which].add(source); syncButtons(); }
function releaseButton(which, source) { heldButtons[which].delete(source); syncButtons(); }
function releaseAllButtons() {
  pointerButtons.clear();
  Object.values(heldButtons).forEach((sources) => sources.clear());
  syncButtons();
}
document.querySelectorAll('[data-key]').forEach((element) => {
  const key = element.dataset.key;
  const press = (id, x) => {
    void resumeAudio();
    if (key === 'wheel') { if (core) core.input(buttonMask, x < element.getBoundingClientRect().left + element.offsetWidth / 2 ? -1 : 1); return; }
    pointerButtons.set(id, key); holdButton(key, id);
  };
  const release = (id) => {
    const pressed = pointerButtons.get(id);
    if (pressed) { pointerButtons.delete(id); releaseButton(pressed, id); }
  };
  element.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const id = `pointer:${event.pointerId}`;
    if (element.setPointerCapture) element.setPointerCapture(event.pointerId);
    press(id, event.clientX);
  }, { passive: false });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(name, (event) => { event.preventDefault(); release(`pointer:${event.pointerId}`); }, { passive: false });
  }
  if (!('PointerEvent' in window)) {
    element.addEventListener('touchstart', (event) => {
      event.preventDefault();
      for (const touch of event.changedTouches) press(`touch:${touch.identifier}`, touch.clientX);
    }, { passive: false });
    for (const name of ['touchend', 'touchcancel']) {
      element.addEventListener(name, (event) => {
        event.preventDefault();
        for (const touch of event.changedTouches) release(`touch:${touch.identifier}`);
      }, { passive: false });
    }
    element.addEventListener('mousedown', (event) => { event.preventDefault(); press('mouse', event.clientX); });
    window.addEventListener('mouseup', () => release('mouse'));
  }
});
window.addEventListener('keydown', (event) => {
  if (event.repeat) return; const key = { a: 'a', s: 'b', d: 'c', ArrowUp: 'wheel', ArrowDown: 'wheel' }[event.key];
  if (!key) return; event.preventDefault(); void resumeAudio(); if (key === 'wheel') { if (core) core.input(buttonMask, event.key === 'ArrowUp' ? 1 : -1); } else holdButton(key, `keyboard:${key}`);
});
window.addEventListener('keyup', (event) => { const key = { a: 'a', s: 'b', d: 'c' }[event.key]; if (key) releaseButton(key, `keyboard:${key}`); });
window.addEventListener('blur', releaseAllButtons);
$('#play').onclick = () => { void resumeAudio(); if (core && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); updateStatus('EMULATOR RUNNING', true); } };
$('#pause').onclick = () => { running = false; cancelAnimationFrame(raf); stopParadiseVoices(); stopLegacyToneForParadise(); updateStatus('PAUSED'); saveState(false); };
$('#reset').onclick = () => { stop(); if (activeRom) $('#launch').click(); };
$('#fullscreen').onclick = () => $('#shell').requestFullscreen?.();

async function saveState(notify = true) {
  if (!core || !activeRom) return;
  const state = core.save();
  await put('saves', { id: activeRom.id, romHash: activeRom.hash, model, romName: activeRom.name,
    state: state.buffer.slice(state.byteOffset, state.byteOffset + state.byteLength), updated: Date.now(),
    meta: { points: Number($('#points').value) || 0, character: $('#character').value } });
  if (notify) toast('Checkpoint saved locally');
}
$('#saveNow').onclick = () => saveState().catch((error) => toast(error.message));
$('#saveMeta').onclick = async () => {
  const record = activeRom && await getSave(activeRom);
  if (!record) return toast('Launch a ROM and save a checkpoint first');
  record.id = activeRom.id; record.meta = { points: Number($('#points').value) || 0, character: $('#character').value }; await put('saves', record); toast('Save metadata updated');
};
$('#exportSave').onclick = async () => {
  const record = activeRom && await getSave(activeRom); if (!record) return toast('No checkpoint to export');
  download(new Blob([record.state], { type: 'application/octet-stream' }), `${activeRom.name}.ppsave`);
};
$('#importSave').onclick = () => $('#saveFile').click();
$('#saveFile').onchange = async (event) => {
  try {
    const file = event.target.files[0]; if (!file || !activeRom) return;
    const state = await file.arrayBuffer(); if (core) core.restore(new Uint8Array(state));
    await put('saves', { id: activeRom.id, romHash: activeRom.hash, model, romName: activeRom.name, state, updated: Date.now(), meta: { points: 0, character: '' } }); toast('Save imported');
  } catch (error) { toast(`Save import failed: ${error.message}`); } finally { event.target.value = ''; }
};
function download(blob, name) { const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); }
async function refreshLibrary() {
  const rows = await all('roms');
  $('#allRomList').innerHTML = rows.map((row) => `<div class="library-row"><span>${esc(row.name)}<small>${esc(row.model)} · ${(row.bytes / 1048576).toFixed(2)} MB · ${new Date(row.added).toLocaleDateString()}</small></span><button data-export="${esc(row.id)}">EXPORT ROM</button></div>`).join('') || '<p class="muted">No local ROMs stored.</p>';
  $('#allRomList').querySelectorAll('[data-export]').forEach((button) => button.onclick = async () => { const row = await get('roms', button.dataset.export); download(new Blob([row.rom]), row.name); });
}
$('#clearLibrary').onclick = async () => {
  if (!confirm('Delete every ROM, paired key, save and metadata record from this browser?')) return;
  stop();
  for (const store of ['roms', 'keys', 'saves', 'meta']) for (const row of await all(store)) await del(store, row.id);
  activeRom = null; await refreshLibrary(); await updateCount(); toast('Local library cleared');
};
async function updateCount() { $('#libraryCount').textContent = (await all('roms')).length; }
let audioGain = null, audioMuted = false, audioVolume = .35, audioAnalyser = null, audioMonitorGain = null, audioAnalyserConnected = false, audioMeter = new Uint8Array(256), lastParadiseCoreVoiceCount = 0, audioActiveFrames = 0, audioPeakMaximum = 0;
async function resumeAudio() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw Error('Web Audio is unavailable in this browser');
    const newlyCreated = !audioContext;
    audioContext ??= new AudioContextClass();
    if (!audioGain) { audioGain = audioContext.createGain(); audioGain.gain.value = audioMuted ? 0 : audioVolume; audioGain.connect(audioContext.destination); }
    if (!audioAnalyser) { audioAnalyser = audioContext.createAnalyser(); audioAnalyser.fftSize = 256; }
    if (!audioAnalyserConnected) { audioMonitorGain = audioContext.createGain(); audioMonitorGain.gain.value = 0; audioGain.connect(audioAnalyser); audioAnalyser.connect(audioMonitorGain).connect(audioContext.destination); audioAnalyserConnected = true; }
    if (newlyCreated) {
      const unlock = audioContext.createBufferSource();
      unlock.buffer = audioContext.createBuffer(1, 1, audioContext.sampleRate);
      unlock.connect(audioContext.destination);
      unlock.onended = () => unlock.disconnect();
      unlock.start(0);
    }
    if (audioContext.state !== 'running') await audioContext.resume();
    updateAudioStatus(); return audioContext.state === 'running';
  }
  catch (e) { console.warn('Web Audio unavailable', e); return false; }
}
let audioOscillator=null,audioOscGain=null,audioFilter=null,audioPeak=null,lastToneHz=0;
function stopLegacyToneForParadise() {
  const oscillator = audioOscillator, gain = audioOscGain, filter = audioFilter, peak = audioPeak;
  audioOscillator = null; audioOscGain = null; audioFilter = null; audioPeak = null; lastToneHz = 0;
  try { oscillator?.stop(); } catch {}
  try { oscillator?.disconnect(); gain?.disconnect(); filter?.disconnect(); peak?.disconnect(); } catch {}
}
function audioTone(hz, profile = MODELS[model]?.audio, level = 1) {
  const ctx = audioContext;
  const tuning = profile || MODELS.ps.audio;
  hz = Number.isFinite(hz) ? Math.max(0, Math.min(12000, hz)) : 0;
  if (!ctx || ctx.state !== 'running') return;
  if (hz > 0 && !audioMuted) {
    if (!audioOscillator) {
      audioOscillator = ctx.createOscillator(); audioOscGain = ctx.createGain();
      audioOscillator.type = tuning.waveform;
      audioFilter = ctx.createBiquadFilter(); audioFilter.type = 'lowpass';
      audioFilter.frequency.value = tuning.lowpassHz; audioFilter.Q.value = tuning.lowpassQ;
      audioPeak = ctx.createBiquadFilter(); audioPeak.type = 'peaking';
      audioPeak.frequency.value = tuning.peakHz; audioPeak.Q.value = tuning.peakQ;
      audioPeak.gain.value = tuning.peakDb; audioOscGain.gain.value = 0;
      audioOscillator.connect(audioFilter).connect(audioPeak).connect(audioOscGain).connect(audioGain);
      audioOscillator.start();
    }
    if (Math.abs(hz - lastToneHz) > 2) {
      audioOscillator.frequency.setValueAtTime(hz * tuning.frequencyScale, ctx.currentTime);
      lastToneHz = hz;
    }
    audioOscGain.gain.cancelScheduledValues(ctx.currentTime);
    audioOscGain.gain.setTargetAtTime(.7 * Math.max(0, Math.min(1, level)), ctx.currentTime, tuning.attack);
  } else if (audioOscillator) {
    audioOscGain.gain.cancelScheduledValues(ctx.currentTime);
    audioOscGain.gain.setValueAtTime(audioOscGain.gain.value, ctx.currentTime);
    audioOscGain.gain.linearRampToValueAtTime(0, ctx.currentTime + .004);
    const old = audioOscillator;
    audioOscillator = null; audioOscGain = null; audioFilter = null; audioPeak = null; lastToneHz = 0;
    old.stop(ctx.currentTime + .004);
    old.onended = () => old.disconnect();
  }
}
let paradiseAudioVoices = new Map();
const PARADISE_STALE_MS = 500;
const paradiseVoiceState = new Map(), paradiseSuppressedVoices = new Map();
function stopParadiseVoice(id) {
  const voice = paradiseAudioVoices.get(id);
  if (!voice) return;
  paradiseAudioVoices.delete(id);
  const now = audioContext?.currentTime ?? 0;
  try { voice.gain.gain.cancelScheduledValues(now); voice.gain.gain.setValueAtTime(voice.gain.gain.value, now); voice.gain.gain.linearRampToValueAtTime(0, now + .004); } catch {}
  try { voice.oscillator.stop(now + .004); voice.oscillator.onended = () => { voice.oscillator.disconnect(); voice.gain.disconnect(); }; } catch {}
}
function stopParadiseVoices() {
  for (const id of [...paradiseAudioVoices.keys()]) stopParadiseVoice(id);
  paradiseVoiceState.clear(); paradiseSuppressedVoices.clear();
}
function setParadiseVoice(id, hz, level, generation) {
  const signature = `${hz}:${level}:${generation}`, stamp = performance.now();
  if (paradiseSuppressedVoices.get(id) === signature) return;
  if (paradiseSuppressedVoices.has(id)) paradiseSuppressedVoices.delete(id);
  const state = paradiseVoiceState.get(id);
  if (!state || state.signature !== signature) paradiseVoiceState.set(id, { signature, lastUpdate: stamp });
  else if (stamp - state.lastUpdate >= PARADISE_STALE_MS) {
    stopParadiseVoice(id); paradiseSuppressedVoices.set(id, signature); return;
  }
  let voice = paradiseAudioVoices.get(id);
  if (!(hz > 0) || !(level > 0)) { stopParadiseVoice(id); return; }
  if (!audioContext || audioContext.state !== 'running') return;
  const now = audioContext.currentTime;
  if (!voice) {
    const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
    oscillator.type = 'square'; oscillator.frequency.setValueAtTime(hz, now); gain.gain.setValueAtTime(level, now);
    oscillator.connect(gain).connect(audioGain); oscillator.start(now);
    voice = { oscillator, gain }; paradiseAudioVoices.set(id, voice);
  } else {
    voice.oscillator.frequency.setValueAtTime(hz, now);
    voice.gain.gain.setValueAtTime(level, now);
  }
}
function audioParadise(samples, generation) {
  const values = Array.from(samples || []), keep = new Set();
  lastParadiseCoreVoiceCount = 0;
  for (let i = 0, voice = 0; i + 1 < values.length; i += 2, voice++) {
    const id = `paradise-${voice}`, hz = values[i], level = values[i + 1];
    if (hz > 0 && level > 0) { keep.add(id); lastParadiseCoreVoiceCount++; setParadiseVoice(id, hz, level, generation); }
  }
  for (const id of [...paradiseAudioVoices.keys()]) if (!keep.has(id)) stopParadiseVoice(id);
  for (const id of [...paradiseVoiceState.keys()]) if (!keep.has(id)) paradiseVoiceState.delete(id);
  for (const id of [...paradiseSuppressedVoices.keys()]) if (!keep.has(id)) paradiseSuppressedVoices.delete(id);
}
function updateAudioStatus() {
  const status = $('#audioStatus'); if (!status) return;
  let peak = 0;
  if (audioContext?.state === 'running' && audioAnalyser) {
    audioAnalyser.getByteTimeDomainData(audioMeter);
    for (const sample of audioMeter) peak = Math.max(peak, Math.abs(sample - 128));
  }
  const state = audioContext?.state || 'locked';
  if (peak > 0) { audioActiveFrames++; audioPeakMaximum = Math.max(audioPeakMaximum, peak); }
  status.textContent = model === 'paradise'
    ? `AUDIO ${state.toUpperCase()} · CORE ${lastParadiseCoreVoiceCount} · SINK ${peak ? 'ACTIVE' : 'SILENT'}`
    : `AUDIO ${state.toUpperCase()} · SINK ${peak ? 'ACTIVE' : 'SILENT'}`;
  status.dataset.state = state;
  status.dataset.coreVoices = String(lastParadiseCoreVoiceCount);
  status.dataset.soundGate = String(model === 'paradise' && core?.sound_gate());
  status.dataset.audioGeneration = String(model === 'paradise' && core ? core.audio_generation() : 0);
  status.dataset.sinkPeak = String(peak);
  status.dataset.activeFrames = String(audioActiveFrames);
  status.dataset.maxSinkPeak = String(audioPeakMaximum);
}
document.addEventListener('pointerdown', () => { void resumeAudio(); });
document.addEventListener('touchstart', () => { void resumeAudio(); }, { passive: true });
document.addEventListener('pointerup', () => { if (audioContext?.state !== 'running') void resumeAudio(); });
document.addEventListener('touchend', () => { if (audioContext?.state !== 'running') void resumeAudio(); }, { passive: true });
$('#muteAudio').onclick = async () => { await resumeAudio(); audioMuted = !audioMuted; if (audioGain) audioGain.gain.setTargetAtTime(audioMuted ? 0 : audioVolume, audioContext.currentTime, .01); $('#muteAudio').textContent = audioMuted ? 'UNMUTE' : 'MUTE'; };
$('#volume').oninput = (e) => { audioVolume = Number(e.target.value); if (audioGain && !audioMuted) audioGain.gain.setTargetAtTime(audioVolume, audioContext.currentTime, .01); };
document.querySelectorAll('.device').forEach((button) => button.addEventListener('click', () => { void resumeAudio(); }));
window.addEventListener('pagehide', () => { stopParadiseVoices(); if (core && activeRom) saveState(false).catch(() => {}); });
updateCount(); drawIdle();
