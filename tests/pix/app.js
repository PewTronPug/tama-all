import {createPlayObserver,adultPlayAllowed,bindSocialPrivacyEvents} from '../../social/play-observer.mjs';
import {preparePixDeparture} from './pix-navigation.mjs';
import {createLocalRowOps,sameLocalRomRow} from '../../local-db-row-ops.mjs';
import {validatePixOpticalDiagnostic} from '../../dev-harness/pix-optical-boundary.mjs';
import {createCompanionHook} from '../../companion/player-hook.mjs';
import {createFramePreview,clearFrame,clearFrames} from '../../pearl-last-frame.mjs?v=crisp15';
import {isOfflineRtcPaused,setOfflineRtcPaused} from '../../rtc-offline-settings.mjs?v=adult-rtc-switch-1';
import { commitPixSession,updatePixSaveMetadata,pixImportBackupPrefix,pixImportBackupPointer } from './pix-save-writes.mjs?v=pix-owned-writes-3-import';
import { stagePixClock } from './pix-clock-stage.mjs?v=pix-combined-rtc-2-owned';
import { planPixReplay } from './pix-absence.mjs?v=pix-combined-rtc-1';
import { createPixSwipe, pixSwipeDirection } from './pix-swipe.mjs';
import { createPixWorkerCore } from './pix-worker-client.mjs?v=pix-rtc-replay-15b90e5d-optical-read-1';
import { createPixTouchLatch } from './pix-touch-latch.mjs';
import { findMeetsContent, makeMeetsPicture, meetLabels, meetsImageSize, planMeetsInstall, readMeetsPack } from './meets-content.mjs';
import { getMeetsAccount } from './meets-points.mjs';
import { initMeetsStudio } from './meets-studio.mjs';
import { takePixRtcWake, takePixStandbyShutter, restoreRetainedPixBoot } from './pix-rtc-wake.mjs?v=pix-home-clock-v51';
import { createPixPhoneCamera } from './pix-phone-camera.mjs?v=pix-public-camera-1';
import { createPixSpeaker } from './pix-audio.mjs';
import { createPixVirtualCamera,readPixOpticalDiagnostics } from './pix-virtual-camera.mjs?v=pix-album-v52-optical-read-1';
import { formatCareAlert, careNotificationTag, newCareAlerts, CARE_LOCAL_PREFIX, CARE_OPT_IN, parseCareRecord, careRecordKey, saveCareRecord, listCareRecords, careNotificationsEnabled, setCareNotificationsEnabled } from './care-alerts.mjs';
import { preparePush, enablePush, schedulePush, cancelPush } from './push-client.mjs';
import {ADULT_DB,kidDbName,permittedKidRom,saveKidPreview} from '../../kids/kid-store.mjs';
import {mountKidPlayer} from '../../kids/player.mjs';
import {getLock} from '../../kids/parent-lock.mjs';
const KIDS_PLAY=window.TamaKidsRoute?.play;
const socialPlay=window.TamaKidsRoute&&!KIDS_PLAY&&!window.TamaKidsRoute.locked&&!window.TamaKidsRoute.redirect?createPlayObserver({permitted:adultPlayAllowed}):null;
bindSocialPrivacyEvents(socialPlay);
document.addEventListener('visibilitychange',()=>{socialPlay?.reset();if(document.hidden)void socialPlay?.flush();});
window.addEventListener('pagehide',()=>{socialPlay?.reset();void socialPlay?.flush();});
const pearlFramePreview=createFramePreview(!KIDS_PLAY&&!window.TamaKidsRoute?.locked);
if(!window.TamaKidsRoute?.redirect&&!KIDS_PLAY&&getLock()?.active){
  document.documentElement.hidden=true;location.replace(new URL('../../kids/',location.href));
  throw Error('Kids Mode route redirected.');
}
if(window.TamaKidsRoute?.redirect)throw Error('Kids Mode route redirected.');
if(!KIDS_PLAY)void preparePush();
const $ = (selector) => document.querySelector(selector);
let meetsStudioReady = false;
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).catch(error => console.warn('Offline cache unavailable:', error)));
}
const DB_NAME = KIDS_PLAY?kidDbName(KIDS_PLAY.profile):ADULT_DB;
const isPix = (device) => device === 'pix' || device === 'pixparty';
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
  pix: { id: 14, title: 'Tamagotchi Pix', badge: 'SNC7320A · PARTIAL', desc: 'Boot, setup, and the pet room use your own dump. The camera uses a color pattern by default. You can opt in to your phone camera. Boot and button sounds use the emulated speaker. Some graphics and later features are incomplete.' },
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
const {all,get,put,del,delReviewed,getSave}=createLocalRowOps(db);
const pixOriginalId = (rom) => `${rom.model}-original:${rom.id}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const toast = (message) => { const node = $('#toast'); node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 2600); };

let model = 'paradise', activeRom = null, core = null, running = false, raf = 0, last = 0, autoSave = 0;
const syncCompanionHook = createCompanionHook(document.getElementById('companionWorkspace'));
const refreshCompanion = () => syncCompanionHook({
 device:model,romId:activeRom?.id,visible:!document.getElementById('workspace').hidden,profileRestricted:Boolean(KIDS_PLAY),openPixCameraControls,probePixNativeScan
});
const pixSaveSessions=new WeakMap();
let pixPendingReplay=null, pixHiddenGap=null, pixVisibilityEpoch=0, pixWriteQuarantine=null, pixWriteEpoch=0;
let launchPending = false, protectCheckpoint = false, recoveryPreview = false, rtcChangePending = false;
let pixPreviewMessage = '';
let pixCamera = null, pixSpeaker = null, phoneCamera = null, pixRomBytes = null, pixTouchLatch = null;
let pixMainPromise=null, pixMainModule=null;
const pixMainOwners=new WeakMap();
let buttonMask = 0, touchButtonMask = 0, wasm = null, wasmPromise = null, audioContext = null, lastAudio = 0, frameImage = null;
const SPEED_KEY = 'tama-all-emulation-speed';
const PIX_FAST_TARGET = 5;
let savedEmulationSpeed = 1, lastPixFastFrame = -Infinity;
try { savedEmulationSpeed = Math.max(1, Math.min(10, Math.round(Number(localStorage.getItem(SPEED_KEY)) || 1))); } catch {}
let emulationSpeed = savedEmulationSpeed;
const pixFast = () => model === 'pix' && emulationSpeed > 1;
function updateSpeedUi() {
  $('#speed').value = String(emulationSpeed);
  $('#speedValue').textContent = `${emulationSpeed}×`;
  const fast = $('#pixFastForward'), pressed = pixFast();
  fast.textContent = pressed ? `${emulationSpeed}× »` : 'Fast »';
  fast.setAttribute('aria-pressed', String(pressed));
}
function changeSpeed(speed, persist = false, updateWorker = true) {
  emulationSpeed = Math.max(1, Math.min(10, Math.round(Number(speed) || 1)));
  updateSpeedUi();
  last = performance.now();
  lastPixFastFrame = -Infinity;
  if (model === 'pix') {
    pixSpeaker?.stop();
    core?.takeAudio?.();
  } else if (persist) {
    savedEmulationSpeed = emulationSpeed;
    try { localStorage.setItem(SPEED_KEY, String(emulationSpeed)); } catch {}
  }
  if (updateWorker) core?.setActive?.(running && !document.hidden, emulationSpeed);
}
function turnOffPixFast(updateWorker = true) { if (pixFast()) changeSpeed(1, false, updateWorker); }
updateSpeedUi();
$('#speed').addEventListener('input', event => {
  if (model === 'pix' && (!core || !running || document.hidden)) { updateSpeedUi(); return; }
  changeSpeed(event.target.value, true);
});
$('#pixFastForward').onclick = () => {
  if (model !== 'pix' || !core || !running || document.hidden) return;
  changeSpeed(pixFast() ? 1 : PIX_FAST_TARGET);
};
let careSampleSecond = -1;
const careSignals = new Map(), careNames = new Map(), careLastSent = new Map(), careAcknowledged = new Set();
const careObservedAt=new Map();
function acceptCareRecord(record){
  const id=record.deviceId, before=careSignals.get(id)||[];
  for(const reason of before){careAcknowledged.delete(id+':'+reason);careLastSent.delete(id+':'+reason);}
  careSignals.set(id,record.reasons);careNames.set(id,record.name);careObservedAt.set(id,record.at);
  for(const reason of record.acknowledged)careAcknowledged.add(id+':'+reason);
  for(const [reason,time] of Object.entries(record.sent))careLastSent.set(id+':'+reason,time);
}
function persistCareDevice(id){
  if(KIDS_PLAY||window.TamaKidsRoute?.locked||getLock()?.active)return;
  const reasons=careSignals.get(id)||[];
  saveCareRecord(localStorage,{v:2,deviceId:id,name:String(careNames.get(id)||id).slice(0,256),
    at:careObservedAt.get(id)||Date.now(),reasons,
    acknowledged:reasons.filter(r=>careAcknowledged.has(id+':'+r)),sent:Object.fromEntries(reasons.filter(r=>careLastSent.has(id+':'+r)).map(r=>[r,careLastSent.get(id+':'+r)]))});
}
if(!KIDS_PLAY&&!window.TamaKidsRoute?.locked&&!getLock()?.active)
  for(const record of listCareRecords(localStorage))acceptCareRecord(record);
window.addEventListener('storage',event=>{
  if(KIDS_PLAY||window.TamaKidsRoute?.locked||getLock()?.active)return;
  if(event.key===CARE_OPT_IN){renderCarePermission();return;}
  if(!event.key?.startsWith(CARE_LOCAL_PREFIX))return;
  const record=parseCareRecord(event.newValue);
  if(record&&careRecordKey(record.deviceId)===event.key){acceptCareRecord(record);renderCareAlerts();}
});


function show(which) {
  $('#home').hidden = which !== 'home'; $('#workspace').hidden = which !== 'workspace'; $('#library').hidden = which !== 'library';
  refreshCompanion();
  const lab = $('#labWorkspace');
  lab.hidden = which !== 'lab';
  if (which !== 'lab' && $('#labMount').firstChild) {
    $('#labMount').replaceChildren();
    if (location.hash === '#my-lab') history.replaceState(null,'',location.pathname+location.search);
  }
}
async function openLab() {
  if(KIDS_PLAY)return;
  if(await leavePixSession())location.assign(new URL('../../#my-lab',location.href).href);
}
function setLoading(title, detail, progress = null) {
  $('#loadingTitle').textContent = title; $('#loadingDetail').textContent = detail;
  const bar = $('#loadingProgress');
  if (progress === null) { bar.removeAttribute('value'); $('#loadingPercent').textContent = 'WORKING'; }
  else { bar.value = Math.max(0, Math.min(1, progress)); $('#loadingPercent').textContent = `${(bar.value * 100).toFixed(1)}%`; }
  $('#loadingOverlay').hidden = false;
}
function hideLoading() { $('#loadingOverlay').hidden = true; $('#cancelPixReplay').hidden = true; }
$('#cancelPixReplay').onclick=()=>pixPendingReplay?.abort(new DOMException('Pix catch-up stopped. Your latest checkpoint is safe; launch again to continue.','AbortError'));
function drawIdle() {
  $('#screen').width = 128; $('#screen').height = 128;
  const ctx = $('#screen').getContext('2d', { alpha: false }); ctx.fillStyle = '#c8d5ac'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#253529'; ctx.font = '9px monospace'; ctx.textAlign = 'center'; ctx.fillText('POCKETPET', 64, 58); ctx.fillText('SELECT ROM', 64, 74);
}
function updateStatus(text, isRunning = false) {
  $('#status').innerHTML = `<i></i> ${esc(text)}`; $('#status').classList.toggle('running', isRunning);
  const play=$('#play'), pause=$('#pause');
  const active=document.activeElement;
  const fast=$('#pixFastForward');
  fast.hidden=model!=='pix'||!core||!isRunning;
  if(active===fast&&fast.hidden&&!play.hidden)play.focus({preventScroll:true});
  play.hidden=!core||isRunning; pause.hidden=!core||!isRunning;
  $('#workspace').classList.toggle('session-ready',Boolean(core));
  if(active===play&&play.hidden&&!pause.hidden)pause.focus({preventScroll:true});
  if(active===pause&&pause.hidden&&!play.hidden)play.focus({preventScroll:true});
}
function stop({ save = true } = {}) {
  socialPlay?.reset();void socialPlay?.flush();
  pearlFramePreview.leave();
  $('#reloadPixSave').hidden=true;
  pixHiddenGap=null; pixWriteQuarantine=null;pixPendingReplay?.abort();
  running = false; turnOffPixFast(); cancelAnimationFrame(raf); clearInterval(autoSave);
  releaseAllButtons(); clearPixTouch(); core?.setActive?.(false,emulationSpeed);
  stopParadiseVoices();
  stopLegacyToneForParadise();
  if (save && core && activeRom) saveState(false).catch(() => {});
  pixSpeaker?.stop(); pixSpeaker = null;
  phoneCamera?.stop(); phoneCamera = null;
  $('#pixUseCamera').disabled = true;
  pixCamera?.close(); pixCamera = null; pixRomBytes = null; pixTouchLatch = null; pixMainModule=null;
  core?.free(); core = null; frameImage = null; previousWorkerFrame = null; protectCheckpoint = false; recoveryPreview = false;
  for (const field of ['pc', 'cycles', 'rtcSeconds', 'deepSleep', 'pixRtcWakes', 'pixWorker', 'pixEngine']) delete $('#status').dataset[field];
  updateStatus('DEVICE READY');
  renderPixRtcPause();
}
function pixClockAllowed(which,romId){
  return KIDS_PLAY?KIDS_PLAY.rtc:!isOfflineRtcPaused(which,romId);
}
function renderPixRtcPause(){
  const allowed=!KIDS_PLAY&&isPix(model);
  const selected=allowed&&activeRom?.model===model;
  const paused=selected&&!pixClockAllowed(model,activeRom.id);
  $('#pixRtcPauseRow').hidden=!allowed;
  $('#pixRtcPause').checked=Boolean(paused);
  $('#pixRtcPause').disabled=!selected||launchPending||rtcChangePending||(!core&&paused)||Boolean(core&&protectCheckpoint);
  $('#pixRtcPauseHint').textContent=!selected?'Select a game to use this setting.':protectCheckpoint
    ?'Launch your saved game before changing this setting.':!core&&paused
    ?'Launch this game paused before turning catch-up back on.'
    :'Applies to this saved game in this browser. Playing and autosaves still work.';
}
$('#pixRtcPause').addEventListener('change',async event=>{
  if(KIDS_PLAY||!isPix(model)||activeRom?.model!==model||launchPending||rtcChangePending||protectCheckpoint){renderPixRtcPause();return;}
  const rom=activeRom,which=model,session=core,paused=event.target.checked;
  if(!session&&!paused){renderPixRtcPause();return;}
  rtcChangePending=true;renderPixRtcPause();$('#pixRtcPauseNotice').hidden=true;
  try{
    // Anchor the saved timestamp first so previously paused time is never replayed.
    if(session){
      const saved=await saveState(false,{anchorRtcNow:!paused});
      if(!saved||core!==session||model!==which||activeRom?.id!==rom.id)throw Error('Open this saved game again before changing its RTC setting.');
    }
    if(!setOfflineRtcPaused(which,rom.id,paused))throw Error('The setting could not be saved in this browser.');
  }catch(error){
    $('#pixRtcPauseNotice').textContent=error.message||String(error);
    $('#pixRtcPauseNotice').hidden=false;
  }finally{rtcChangePending=false;renderPixRtcPause();}
});
window.addEventListener('storage',event=>{
  if(KIDS_PLAY||!event.key?.startsWith('tama-all:pause-offline-rtc:'))return;
  if(activeRom&&!pixClockAllowed(model,activeRom.id)){
    pixHiddenGap=null;pixPendingReplay?.abort();
  }
  renderPixRtcPause();
});
function pausePixForCheckpoint(){
  pixHiddenGap=null;pixPendingReplay?.abort();phoneCamera?.stop();phoneControl.disabled=true;pixSpeaker?.stop();
  running=false;turnOffPixFast();releaseAllButtons();clearPixTouch();core?.setActive?.(false,emulationSpeed);core?.takeAudio?.();
  cancelAnimationFrame(raf);stopParadiseVoices();stopLegacyToneForParadise();updateStatus('PAUSED');
}
let pixDeparturePending=false;
async function leavePixSession(){
 if(pixDeparturePending)return false;
 if(launchPending){toast('Wait for Pix to finish launching.');return false;}
 const session=core,slot=activeRom?.id,hash=activeRom?.hash,which=model;
 const current=()=>core===session&&activeRom?.id===slot&&activeRom?.hash===hash&&model===which;
 pixDeparturePending=true;
 try{
  const ok=await preparePixDeparture({session,protectedCheckpoint:protectCheckpoint,kidMode:Boolean(KIDS_PLAY),current,
   pause:pausePixForCheckpoint,
   save:async()=>{const receipt=await saveState(false);return running?false:receipt;},dispose:()=>stop({save:false})});
  if(!ok&&current())toast('Checkpoint was kept. Save successfully before leaving this game.');
  return ok;
 }catch(error){toast(error.message??String(error));return false;}
 finally{pixDeparturePending=false;}
}
async function openWorkspace(nextModel) {
  // This specialized shell must never open a legacy unguarded non-Pix writer.
  // Other devices use their canonical, current root workspace.
  if(!Object.hasOwn(MODELS,nextModel))return;
  if(!isPix(nextModel)){
    if(KIDS_PLAY)throw Error('Return to the Kids shelf and open this game there.');
    if(!await leavePixSession())return false;
    const target=new URL('../../',location.href);target.searchParams.set('model',nextModel);location.assign(target.href);
    return;
  }
  if (nextModel === 'paradise' && model !== 'paradise') stopLegacyToneForParadise();
  if(!await leavePixSession())return false;
  model = nextModel; if (activeRom?.model !== model) activeRom = null;
  document.getElementById('workspace').classList.toggle('pix-gesture-mode',isPix(model));
  changeSpeed(KIDS_PLAY||model === 'pix' ? 1 : savedEmulationSpeed);
  const spec = MODELS[model]; $('#modelEyebrow').textContent = `DEVICE ${String(spec.id + 1).padStart(2, '0')} / LOCAL WORKSPACE`;
  $('#pixShutter').hidden = model !== 'pix';
  $('#pixCameraPanel').hidden = model !== 'pix';
  $('#pixRtcInfo').hidden = !isPix(model);
  $('#pixRtcInfo').open = false;
  $('#pixRtcPauseNotice').hidden = true;
  renderPixRtcPause();
  $('#pixRtcInfoBody').textContent = isPix(model)
    ? 'On compatible saves, this device runs through the time you were away before you play. Long gaps can take a while. You can stop and resume from the latest checkpoint.'
    : 'Closing the page pauses the game clock. When you reopen, the last saved progress loads without adding the time you were away.';
  $('#pixSaveChoices').hidden = !isPix(model);
  $('#recoverPix').hidden = model !== 'pix';
  $('#pixSaveMessage').textContent='Both keep your current save until you choose Save now.';
  $('#reset').textContent = isPix(model) ? 'Boot fresh' : 'Reload checkpoint';
  $('#reset').title = isPix(model) ? 'Start from the ROM without loading or overwriting your checkpoint' : '';
  $('#addRom').textContent = 'Add ROM';
  $('#playerKeyboardHint').textContent = model === 'paradise' ? 'Keyboard: A, S, D · Wheel: ↑, ↓, Enter' : model === 'pix' ? 'Keyboard: A, S, D · Shutter: Space' : 'Keyboard: A, S, D';
  $('#modelTitle').textContent = spec.title; $('#modelDescription').textContent = spec.desc; $('#modelBadge').textContent = spec.badge;
  updateStatus(spec.available === false ? 'EMULATOR CORE UNAVAILABLE' : 'DEVICE READY');
  $('#launch').textContent = spec.available === false ? 'Emulator core unavailable' : 'Launch device';
  for (const id of ['play','pause','reset','saveNow','exportSave','importSave','saveMeta','muteAudio','volume','speed']) $(`#${id}`).disabled = spec.available === false;
  document.querySelectorAll('[data-key]').forEach((button) => { button.disabled = spec.available === false; });
  $('#keysPanel').hidden = model !== 'paradise';
  $('#meetsStudio').hidden = model !== 'on';
  $('#meetsPointsStatus').textContent = '';
  $('#meetsContentStatus').textContent = '';
  if (model === 'on' && !meetsStudioReady) { initMeetsStudio($('#meetsStudio')); meetsStudioReady = true; }
  $('#paradiseWheel').hidden = model !== 'paradise';
  $('#editorNote').textContent = spec.available === false ? 'Save editing and audio require a compatible emulator core.' : model === 'paradise'
    ? 'No Paradise game RAM/flash fields are mapped yet; these are local notes only.'
    : `No game RAM/flash fields are mapped for ${spec.title}; these are local notes only.`;
  show('workspace'); await refreshRoms(); await refreshKey(); drawIdle();return true;
}
document.querySelectorAll('.device[data-model]').forEach((button) => button.addEventListener('click', () => openWorkspace(button.dataset.model)));
$('#backHome').onclick = async () => { if(await leavePixSession())location.assign('../../'); };
// The visible links must go through the same durable departure guard as the
// hidden back button. Modifier clicks still open a different tab normally.
document.querySelectorAll('#workspace a.back').forEach(link=>link.addEventListener('click',async event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||link.target==='_blank')return;
  event.preventDefault();const href=link.href;
  if(await leavePixSession())location.assign(href);
}));
$('#libraryButton').onclick = async () => { await refreshLibrary(); show('library'); };
$('#libraryBack').onclick = () => show('home');
$('#brandHome').onclick = event => { event.preventDefault(); $('#backHome').click(); };
document.querySelectorAll('[data-embed-lab]').forEach(link=>link.addEventListener('click',event=>{
  if (event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
  event.preventDefault();openLab();
}));
$('#labBack').onclick=()=>{show('home');void refreshShelf();$('#myLabTab').focus({preventScroll:true});};
window.addEventListener('popstate',()=>{
  if(location.hash==='#my-lab')openLab({push:false});
  else if(!$('#labWorkspace').hidden)show('home');
});
const helpMenu = $('#headerHelp');
document.addEventListener('click', event => { if (!helpMenu.contains(event.target)) helpMenu.open=false; });
document.addEventListener('keydown', event => {
  if (event.key==='Escape'&&helpMenu.open&&!$('#tutorial').open) {
    helpMenu.open=false; helpMenu.querySelector('summary').focus();
  }
});

async function refreshRoms() {
  if(KIDS_PLAY)return;
  const listedModel=model;
  const rows=(await all('roms')).filter(row=>row.model===listedModel);
  if(model!==listedModel)return;
  $('#romList').innerHTML = rows.length ? rows.map((row) => `<div class="rom-row"><span>${esc(row.name)}<small>${(row.bytes / 1048576).toFixed(2)} MB · ${row.hash.slice(0, 12)}</small></span><span><button data-select="${esc(row.id)}">SELECT</button> <button data-delete="${esc(row.id)}" aria-label="Remove ROM">×</button></span></div>`).join('') : '';
  $('#romList').querySelectorAll('[data-select]').forEach((button) => button.onclick = async () => selectRom(await get('roms', button.dataset.select)));
  $('#romList').querySelectorAll('[data-delete]').forEach((button) => button.onclick = async () => {
    try{
      const id=button.dataset.delete,listed=rows.find(row=>row.id===id),selected=activeRom;
      let session=core;
      const canRemove=()=>!KIDS_PLAY&&!window.TamaKidsRoute?.locked&&!window.TamaKidsRoute?.redirect&&
        !$('#workspace').hidden&&isPix(listedModel)&&model===listedModel&&activeRom===selected&&
        core===session&&!pixDeparturePending&&!launchPending&&!rtcChangePending;
      const sameRow=row=>sameLocalRomRow(row,listed,listedModel);
      if(!listed||!canRemove())return;
      const row=await get('roms',id);
      if(!canRemove()||!sameRow(row))throw Error('The ROM or selected game changed; nothing was removed.');
      const removingActive=selected?.id===row.id;
      if(removingActive){
        if(!sameRow(selected))throw Error('The selected ROM changed; nothing was removed.');
        if(session){
          if(!await leavePixSession())return;
          session=null;
          if(!canRemove())throw Error('The selected game changed; nothing was removed.');
        }
      }
      if(!await delReviewed('roms',id,sameRow,{isCurrent:canRemove}))
        throw Error('The stored ROM changed; nothing was removed.');
      if(canRemove()&&(removingActive||!selected)){
        pearlFramePreview.forget(row.model);clearFrame(row.model);
        if(removingActive){activeRom=null;renderActive();await refreshKey();}
      }
      await refreshRoms();await updateCount();
    }catch(error){toast(error.message||String(error));}
  });
  $('#launch').disabled = !activeRom || activeRom.model !== model || MODELS[model].available === false;
  renderActive(); void refreshPixOriginal();
}
function adultPixRomControlsLocked(){
  return Boolean(KIDS_PLAY||window.TamaKidsRoute?.locked||window.TamaKidsRoute?.redirect);
}
async function selectRom(row,{isCurrent=()=>true,kidTicket=null}={}) {
  // Never relabel a running machine; switch only after confirmed departure.
  const selected=activeRom,which=model,session=core;
  const identity=selected&&{id:selected.id,hash:selected.hash,model:selected.model};
  const ownedKid=()=>kidTicket!==null&&kidTicket===KIDS_PLAY&&row?.model===kidTicket.model&&row?.id===kidTicket.id;
  const ownsSelection=()=>(!adultPixRomControlsLocked()||ownedKid())&&!$('#workspace').hidden&&isPix(which)&&
    model===which&&activeRom===selected&&(!identity||selected.id===identity.id&&
    selected.hash===identity.hash&&selected.model===identity.model)&&!pixDeparturePending&&!launchPending&&!rtcChangePending;
  if(!row||row.model!==which||!ownsSelection()||!isCurrent())return false;
  if(session&&(selected?.id!==row.id||selected?.hash!==row.hash||selected?.model!==row.model)){
    if(!await leavePixSession()||!ownsSelection()||core)return false;
  }
  activeRom=row;renderActive();void refreshPixOriginal();$('#launch').disabled=MODELS[which].available===false;void refreshKey();return true;
}
let pixNotesEpoch=0,pixNotesSelection=null,pixNotesReview=null;
const selectedPixNotesKey=()=>activeRom?.model===model&&isPix(model)?
  JSON.stringify([model,activeRom.id,activeRom.hash]):null;
function renderActive() {
  refreshCompanion();renderCareAlerts();
  if($('#notesPanel').open&&pixNotesSelection!==selectedPixNotesKey())void refreshPixNotes();
  renderPixRtcPause();
  $('#activeRom').textContent = activeRom ? `SELECTED · ${activeRom.name} · ${(activeRom.bytes / 1048576).toFixed(2)} MB${MODELS[model].available === false ? ' · ROM stored; emulator core unavailable' : ''}` : ($('#romList').childElementCount?'Select a ROM from the list.':'Add your game ROM to begin.');
}
$('#addRom').onclick = () => {
  if(!adultPixRomControlsLocked()&&isPix(model)&&!$('#workspace').hidden)$('#romFile').click();
};
$('#romFile').onchange = async (event) => {
  const file=event.target.files[0];if(!file)return;
  let loading=false;
  try{
    const which=model,selected=activeRom,session=core;
    const identity=selected&&{id:selected.id,hash:selected.hash,model:selected.model};
    const current=()=>!adultPixRomControlsLocked()&&isPix(which)&&model===which&&
      activeRom===selected&&core===session&&(!identity||selected.id===identity.id&&
      selected.hash===identity.hash&&selected.model===identity.model)&&!pixDeparturePending&&
      !launchPending&&!rtcChangePending&&!$('#workspace').hidden;
    if(!current())throw Error('The selected game is unavailable for firmware import.');
    loading=true;setLoading('Importing firmware',`${file.name} · reading locally`,null);
    const name=file.name,bytes=await file.arrayBuffer();
    if(!current())throw Error('The selected game changed; choose the file again.');
    await loadWasm();
    if(!current())throw Error('The selected game changed; choose the file again.');
    const hash=hex(wasm.rom_sha256(new Uint8Array(bytes)));
    const row={id:`${which}:${hash}`,model:which,name,bytes:bytes.byteLength,hash,rom:bytes,added:Date.now()};
    await put('roms',row,{isCurrent:current});
    const adopted=current()&&await selectRom(row,{isCurrent:current});
    await refreshRoms();await updateCount();
    toast(adopted?'ROM stored in this browser profile':'ROM stored, but the previous game was kept selected.');
  }catch(error){toast(`ROM import failed: ${error.message}`);}
  finally{if(loading)hideLoading();event.target.value='';}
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
    const url = new URL('./pkg/pocketpet_wasm.js?build=pix-coffee-v72', import.meta.url);
    const wasmUrl = new URL('./pkg/pocketpet_wasm_bg.wasm?build=pix-home-clock-v51', import.meta.url);
    const { default: initialize } = await import(url); await initialize({ module_or_path: wasmUrl }); return import(url);
  })();
  wasm = await wasmPromise; return wasm;
}
async function loadPixMainWasm() {
  if (!pixMainPromise) pixMainPromise=(async()=>{
    // A distinct module URL isolates its wasm exports from all other devices.
    const wrapper=new URL('./pkg/pocketpet_wasm.js?build=pix-fast-main-v62&visual=v72',import.meta.url);
    const binary=new URL('./pkg/pix_fast_bg.wasm?build=pix-album-v52',import.meta.url);
    const runtime=await import(wrapper);await runtime.default({module_or_path:binary});return runtime;
  })().catch(error=>{pixMainPromise=null;throw error;});
  // Do not let an unavailable optimized binary strand the slower, working
  // route. Keep the underlying load single-flight even if this launch times
  // out, so a late initializer cannot replace an active module instance.
  let timer;
  try {return await Promise.race([pixMainPromise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('Pix optimized core did not start in time')),4000);
  })]);}
  finally {clearTimeout(timer);}
}
function initPixMain(runtime,bytes,engine) {
  const candidate=new runtime.BrowserCore();
  try {
    candidate.load(MODELS.pix.id,bytes,0,false);
    pixMainOwners.set(candidate,{runtime,engine});
    return candidate;
  }catch(error){candidate.free();throw error;}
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
async function launchDevice({ fresh = false, recover = false, foreground = null } = {}) {
  if (launchPending||rtcChangePending||pixDeparturePending) return;
  launchPending = true;renderPixRtcPause();
  void resumeAudio();
  let candidate = null;
  try {
    if (!activeRom || activeRom.model !== model) throw Error('Choose a ROM for this console');
    if (MODELS[model].available === false) throw Error(`${MODELS[model].title} hardware emulation is not implemented`);
    const launchRom = activeRom, launchModel = model, previous=core;
    const {id:slot,hash:romHash}=launchRom;
    const stillSelected=()=>!$('#workspace').hidden&&activeRom===launchRom&&activeRom.id===slot&&
      activeRom.hash===romHash&&activeRom.model===launchModel&&model===launchModel&&core===previous&&
      (!foreground||(core===foreground.session&&launchRom===foreground.rom&&slot===foreground.slot&&
        romHash===foreground.hash&&launchModel===foreground.model&&foreground.visit===pixVisibilityEpoch&&running&&pixHiddenGap===foreground));
    if (recover && launchModel !== 'pix') throw Error('Recovery is only available on the original Pix.');
    setLoading('Preparing device', 'Loading the shared emulator core', 0.05);
    if (!isPix(launchModel)) await loadWasm();
    const bytes = new Uint8Array(launchRom.rom);
    let key = null;
    if (launchModel === 'paradise') {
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
    if (!stillSelected()) throw Error('ROM selection changed during launch. Select the intended dump and launch again.');
    setLoading('Booting firmware', `${MODELS[launchModel].title} · initializing display, input and real-time clock`, 0.82);
    const bootFresh = !KIDS_PLAY&&(fresh || new URL(location.href).searchParams.has('fresh'));
    let pixPreview = recover ? 'recovered' : bootFresh && isPix(launchModel) ? 'fresh' : '';
    const buildSession = async (replayCandidate=false,rtcFastReplay=false) => {
      if (isPix(launchModel) && typeof Worker === 'function') {
        let workerCore;
        try {
          workerCore = await createPixWorkerCore(bytes,{
            replayCandidate,rtcFastReplay,modelId:MODELS[launchModel].id,
            fatal(error) {
              if (workerCore && core === workerCore) {
                stop({save:false});updateStatus('CORE STOPPED');toast(error.message);
              }
            },
            warn(message) { console.warn('Pix worker:', message); },
            frameReady() { if (workerCore && core===workerCore && running && !document.hidden) paintWorkerFrame(); }
          });
          return workerCore;
        } catch (error) { if(replayCandidate||launchModel==='pixparty')throw error; console.warn('Pix worker unavailable, falling back to main thread', error); }
      }
      if (launchModel === 'pix') {
        try {return initPixMain(await loadPixMainWasm(),bytes,'fast-main');}
        catch (error) {console.warn('Pix fast main-thread core unavailable, using compatibility core',error);}
        return initPixMain(await loadWasm(),bytes,'compat-main');
      }
      if(launchModel==='pixparty')throw Error('Pix Party verification requires a browser worker. The original save is unchanged.');
      await loadWasm();
      const local = new wasm.BrowserCore();
      try { local.load(MODELS[launchModel].id, bytes, key || 0, key !== null); return local; }
      catch(error) { local.free(); throw error; }
    };
    if(!foreground&&!await preparePixDeparture({session:previous,protectedCheckpoint:protectCheckpoint,
      current:stillSelected,pause:pausePixForCheckpoint,save:async()=>{const receipt=await saveState(false);return running?false:receipt;},
      dispose:()=>{},kidMode:Boolean(KIDS_PLAY)}))
      throw Error('Checkpoint was not confirmed. The previous game was kept.');
    let head=isPix(launchModel)?await getSave(launchRom):null;
    let saved=bootFresh&&!recover?null:isPix(launchModel)?head:await getSave(launchRom);
    const target=Date.now();
    const clockCheck=pixClockAllowed(launchModel,launchRom.id)&&(!core||core===foreground?.session)&&!recover&&!bootFresh&&
      isPix(launchModel)&&!document.hidden&&saved?.id===launchRom.id&&
      saved?.pixStorageRevision&&Number.isSafeInteger(saved.pixClockThrough);
    // A retry may trust only its exact durable commit, not a foreign save revision.
    const foregroundOwnsSave=()=>{const receipt=foreground?.committed??foreground?.captured;
      return Boolean(receipt&&saved?.pixStorageRevision===receipt.revision&&saved?.pixClockThrough===receipt.through);};
    if(foreground&&clockCheck&&!foregroundOwnsSave())foreground.externalSave=true;
    if(foreground&&(!clockCheck||!stillSelected()||document.hidden||!foregroundOwnsSave()))throw new DOMException('Pix checkpoint changed','AbortError');
    const clockPlan=clockCheck&&planPixReplay(saved.pixClockThrough,target);
    let skippedClock=clockCheck&&!clockPlan;
    const allowReplay=clockPlan&&clockPlan.guestUs>0;
    let replayMs=0;
    if(allowReplay){
      const c=new AbortController();
      pixPendingReplay=c;
      try{
        if(typeof Worker!=='function')throw Error('Offline catch-up needs a browser with background worker support. The checkpoint is unchanged.');
        setLoading('Resuming Pix clock','Checking time since your last checkpoint',0);
        $('#cancelPixReplay').hidden=false;
        const staged=await stagePixClock({db:await db,row:saved,id:launchRom.id,romHash:launchRom.hash,model:launchModel,
          through:target,createCandidate:()=>buildSession(true,!KIDS_PLAY&&launchModel==='pix'&&clockPlan.guestUs<=600_000_000),signal:c.signal,
          owns:()=>pixClockAllowed(launchModel,launchRom.id)&&stillSelected()&&!document.hidden&&(!core||core===foreground?.session),
          onProgress:(done,total)=>setLoading("Resuming Pix clock",Math.floor(done/1000)+" of "+Math.ceil(total/1000)+" seconds replayed",Math.min(0.99,done/total)),
          onCommitted:checkpoint=>{if(foreground&&pixHiddenGap===foreground&&core===foreground.session)foreground.committed=checkpoint;}});
        if(!staged)throw Error('Pix checkpoint changed. Launch again to use the newer save.');
        candidate=staged.candidate;
        if(!stillSelected()||document.hidden||c.signal.aborted)throw Error('Pix launch interrupted. Launch again.');
        await candidate.adoptReplay();
        if(!stillSelected()||document.hidden||c.signal.aborted)throw Error('Pix launch interrupted. Launch again.');
        head={...saved,pixStorageRevision:staged.checkpoint.revision,pixClockThrough:staged.checkpoint.through};
        replayMs=staged.checkpoint.through-saved.pixClockThrough;
        saved=null;
      }finally{if(pixPendingReplay===c)pixPendingReplay=null;$('#cancelPixReplay').hidden=true;}
    }
    if(!candidate)candidate=await buildSession();
    if(launchModel==='paradise')candidate.set_rom_name(launchRom.name);
    if (!stillSelected()) throw Error('ROM selection changed during launch. Select the intended dump and launch again.');
    async function recoverPixCopy(data) {
      if (!data) throw Error('No Pix checkpoint is available to recover.');
      const restore=async()=> {
        const state=new Uint8Array(data);
        if(candidate.isPixWorker) await candidate.recover(state);
        else restoreRetainedPixBoot(candidate,state);
      };
      try { await restore(); }
      catch(error) {
        if(pixMainOwners.get(candidate)?.engine!=='fast-main') throw error;
        candidate.free();candidate=null;
        candidate=initPixMain(await loadWasm(),bytes,'compat-main');
        await restore();
      }
    }
    if (recover) {
      await recoverPixCopy(saved?.state);
    } else if (saved?.state) {
      const tryCompat=pixMainOwners.get(candidate)?.engine==='fast-main';
      try {
        try { await candidate.restore(new Uint8Array(saved.state)); }
        catch(error){
          if(!tryCompat)throw error;
          candidate.free();candidate=null;
          candidate=initPixMain(await loadWasm(),bytes,'compat-main');
          await candidate.restore(new Uint8Array(saved.state));
        }
      } catch(error) {
        if(launchModel==='pixparty')throw Error('Pix Party checkpoint rejected. Your saved state is unchanged.');
        // A rejected restore can leave a half-loaded machine. Never adopt or
        // autosave that machine. Keep the old record throughout this branch.
        candidate?.free();candidate=null;
        candidate=await buildSession();
        if(launchModel==='pix') {
          try { await recoverPixCopy(saved.state); pixPreview='recovered'; }
          catch {
            candidate?.free();candidate=null;
            candidate=await buildSession();pixPreview='rejected';
          }
        } else {
          console.warn('Old checkpoint ignored',error);
          if(launchModel==='paradise')candidate.set_rom_name(launchRom.name);
        }
      }
    }
    if (!stillSelected()) throw Error('ROM selection changed during launch. Select the intended dump and launch again.');
    if(foreground&&(!stillSelected()||document.hidden))throw new DOMException('Pix tab changed again','AbortError');
    if(foreground)pixHiddenGap=null;
    if (core) stop({ save: false });
    core = candidate; candidate = null;
    if (isPix(launchModel)) {
      pixSaveSessions.set(core,{seen:head,tail:Promise.resolve(),omitClockOnNextSave:skippedClock});
      $('#status').dataset.pixReplayMs=String(replayMs);
      pixRomBytes = bytes;
      $('#status').dataset.pixRtcWakes = '0';
      $('#status').dataset.pixWorker = String(Boolean(core.isPixWorker));
      const local=pixMainOwners.get(core);
      $('#status').dataset.pixEngine=core.isPixWorker?'worker':local.engine;
      if (core.isPixWorker) pixCamera = launchModel==='pix'?core.camera:null;
      else {
        pixMainModule=local.runtime;
        pixTouchLatch = createPixTouchLatch();
        const raw=pixMainModule.pixCameraExports();
        raw.pix_take_rtc_wake_edge?.();
        pixCamera = createPixVirtualCamera(raw);
      }
      if(launchModel==='pix')pixSpeaker = createPixSpeaker();
      const albumSupport = $('#pixAlbumSupport');
      albumSupport.textContent = core.photoAlbumAvailable ? 'Open Camera → Album on your Pix to view saved photos.' : 'Photo saving and Album are unavailable in this session. Live preview still works.';
      albumSupport.hidden = launchModel!=='pix';
      cameraState("off");
      $('#pixUseCamera').disabled = launchModel!=='pix';
    }
    if(skippedClock&&!pixPreview)pixPreview='clock-skipped';
    protectCheckpoint = Boolean(pixPreview) || bootFresh && isPix(launchModel);
    recoveryPreview = pixPreview === 'recovered';
    pixPreviewMessage = pixPreview === 'rejected'
      ? 'This save could not be read. Pix started fresh and kept your original.'
      : pixPreview === 'recovered' ? 'Recovered from your in-game save. Your original is kept.'
      : pixPreview === 'clock-skipped' ? 'Offline time was not applied. The previous checkpoint is protected until you choose Save now.'
      : pixPreview === 'fresh' ? 'New game preview. Your original save is kept.'
      : '';
    if (isPix(launchModel)) $('#reloadPixSave').hidden=true;
    if (isPix(launchModel)) $('#pixSaveMessage').textContent = pixPreviewMessage ||
      'Both keep your current save until you choose Save now.';
    if (buttonMask || isPix(launchModel)) dispatchButtons();
    nextPixDiagnostics = 0;
    $('#screen').width = core.width(); $('#screen').height = core.height(); frameImage = null;
    if (isPix(launchModel)) changeSpeed(1);
    running = true; last = performance.now();
    if (core.isPixWorker) { paintWorkerFrame(); core.setActive(!document.hidden,emulationSpeed); }
    raf = requestAnimationFrame(loop);
    clearInterval(autoSave); autoSave=setInterval(()=>{
      // The hidden-gap capture owns the replay base; do not supersede it with
      // this tab's periodic save. Explicit save and pagehide remain separate.
      if(pixHiddenGap?.session!==core)saveState(false).catch(console.error);
    },15000);
    updateStatus(pixPreview==='clock-skipped' ? 'OFFLINE TIME NOT APPLIED' : recoveryPreview ? 'RECOVERY PREVIEW · CHECKPOINT PROTECTED' : protectCheckpoint ? 'FRESH BOOT · CHECKPOINT PROTECTED' : 'EMULATOR RUNNING', true);
    if (pixPreviewMessage) toast(pixPreviewMessage);
    await refreshKey();
    hideLoading();
  } catch (error) {
    console.error(error); hideLoading();
    if (!core) updateStatus('BOOT FAILED');
    if(!foreground||error?.name!=='AbortError')toast(error.message || String(error));
  } finally {
    candidate?.free(); launchPending = false;renderPixRtcPause();
  }
}
$('#launch').onclick = () => {if(!pixDeparturePending)void launchDevice();};
$('#reloadPixSave').onclick = async () => {
  if(launchPending||!isPix(model)||!activeRom||!protectCheckpoint||$('#reloadPixSave').hidden)return;
  await launchDevice();
};
$('#recoverPix').onclick = () => launchDevice({recover:true});
$('#freshPix').onclick = () => launchDevice({fresh:true});
$('#exportPixOriginal').onclick = async () => {
  if(!isPix(model)||!activeRom)return;
  const {id,hash,model:which,name}=activeRom;
  const key=pixOriginalId({id,model:which}), original=await get('meta',key);
  if(activeRom?.id!==id||activeRom?.hash!==hash||model!==which)return;
  if(original?.id===key&&original.state instanceof ArrayBuffer)
    download(new Blob([original.state],{type:'application/octet-stream'}),`${name}-original.ppsave`);
};
$('#exportPixBeforeImport').onclick = async () => {
  const rom=activeRom;
  if(!isPix(model)||rom?.model!==model)return;
  const {id,hash,model:which,name}=rom;
  const owns=()=>activeRom===rom&&rom.id===id&&rom.hash===hash&&model===which;
  const pointer=await get('meta',pixImportBackupPointer(which,id));
  if(!owns())return;
  if(pointer?.slot!==id||pointer.model!==which||pointer.romHash!==hash||
     typeof pointer.backupId!=='string'||!pointer.backupId.startsWith(pixImportBackupPrefix(which,id)))return;
  const backup=await get('meta',pointer.backupId);
  if(!owns())return;
  const checkpoint=backup?.checkpoint;
  if(backup?.id!==pointer.backupId||backup.slot!==id||backup.model!==which||backup.romHash!==hash||
     checkpoint?.model!==which||checkpoint.romHash!==hash||
     (checkpoint.id!==id&&checkpoint.id!==hash)||!(checkpoint.state instanceof ArrayBuffer))return;
  download(new Blob([checkpoint.state],{type:'application/octet-stream'}),name+'.before-import.ppsave');
};
async function refreshPixOriginal() {
  const rom=activeRom,which=model;
  const [original,pointer]=isPix(which)&&rom?.model===which?await Promise.all([
    get('meta',pixOriginalId(rom)),get('meta',pixImportBackupPointer(which,rom.id))]):[null,null];
  if(activeRom===rom&&model===which){
    $('#exportPixOriginal').hidden=!original?.state;
    $('#exportPixBeforeImport').hidden=!(pointer?.slot===rom?.id&&pointer?.model===which&&pointer?.romHash===rom?.hash);
  }
}

// Keep indexed browser saves intact until the device itself resumes normally.
function restartTimedPix(byShutter = false) {
  if (model !== 'pix' || !pixRomBytes || !pixMainModule) return false;
  const raw = pixMainModule.pixCameraExports();
  const make = () => {
    const candidate = new pixMainModule.BrowserCore();
    try { candidate.load(MODELS.pix.id, pixRomBytes, 0, false); return candidate; }
    catch (error) { candidate.free(); throw error; }
  };
  let next;
  try {
    next = byShutter ? takePixStandbyShutter(core, make) : takePixRtcWake(raw, core, make);
  } catch (error) {
    console.warn('Pix board wake could not restore this session:', error);
    return false;
  }
  if (!next) return false;
  phoneCamera?.stop(); phoneCamera = null;
  pixCamera.close();
  const old = core; core = next; old.free();
  pixCamera = createPixVirtualCamera(raw);
  pixSpeaker?.stop(); pixSpeaker = createPixSpeaker();
  cameraState('off');
  core.input(pixSwipe.mask || (pixTouchLatch?.mask ?? buttonMask), 0);
  const status = $('#status');
  status.dataset.pixRtcWakes = String(Number(status.dataset.pixRtcWakes || 0) + 1);
  return true;
}
function pressPixShutter() {
  if (running && pixCamera && (!core?.isPixWorker ? !restartTimedPix(true) : true)) pixCamera.shutter(true);
}

let previousWorkerFrame = null, nextPixDiagnostics = 0;
const canvasContext = $('#screen').getContext('2d', { alpha: false });
function observeSocialFrame(data){try{socialPlay?.step(data);}catch{/* Local profile telemetry must never interrupt a guest. */}}
function paintLcd(rgba) {
  const w=core.width(),h=core.height();
  if(!frameImage||frameImage.width!==w||frameImage.height!==h)frameImage=new ImageData(w,h);
  if(rgba.length===frameImage.data.length){frameImage.data.set(rgba);canvasContext.putImageData(frameImage,0,0);if(activeRom?.model===model){pearlFramePreview.mark(model,canvasContext.canvas);observeSocialFrame({session:core,model,slot:activeRom.id,edition:activeRom.edition,slotLabel:activeRom.name,active:running&&!document.hidden&&!launchPending&&!protectCheckpoint,canvas:canvasContext.canvas,cameraActive:pixCamera?.source==='live'||phoneControl.dataset.state==='live'||phoneControl.dataset.state==='asking'});}}
  const status=$('#status'),pc=`0x${core.program_counter().toString(16).padStart(8,'0')}`,cpu=String(core.execution_cycles());
  if(status.dataset.pc!==pc)status.dataset.pc=pc;
  if(status.dataset.cycles!==cpu)status.dataset.cycles=cpu;
}
// Worker messages are already limited to ~30 Hz. Use new pictures directly
// instead of waiting for a potentially throttled WebKit animation callback.
function paintWorkerFrame() {
  try {
    const status=$('#status');
    if(Number(status.dataset.pixRtcWakes||0)!==core.wakes()){
      phoneCamera?.stop();phoneCamera=null;
      pixSpeaker?.stop();pixSpeaker=createPixSpeaker();
      cameraState('off');status.dataset.pixRtcWakes=String(core.wakes());
    }
    const rgba=core.frame();
    if(rgba!==previousWorkerFrame){paintLcd(rgba);previousWorkerFrame=rgba;}
    const notes=core.takeAudio();
    if(notes.length&&!pixFast())pixSpeaker?.submit(audioContext,audioGain,notes,emulationSpeed);
  }catch(error){stop({save:false});updateStatus('CORE STOPPED');toast(error.message||String(error));}
}
function loop(now) {
  if (!running || !core) return;
  const wallUs = Math.min(50_000, Math.max(0, (now - last) * 1000));
  const fast = pixFast();
  const elapsed = Math.round(wallUs * 1.04 * emulationSpeed); last = now;
  try {
    if (core.isPixWorker) {
      core.setActive(!document.hidden, emulationSpeed);
    } else if (pixCamera) {
      const notes = [];
      // Bound one main-thread chunk in FF so a slow phone can still stop it.
      const slice = fast ? Math.min(elapsed, 90_000) : elapsed;
      pixCamera.tick(core, slice, fast ? undefined : pattern => notes.push(pattern));
      const released = pixTouchLatch?.advance(slice);
      const oldSwipe=pixSwipe.mask;pixSwipe.advance(slice);
      if (released != null || oldSwipe!==pixSwipe.mask) core.input(pixSwipe.mask || (pixTouchLatch?.mask ?? buttonMask),0);
      if(!fast) pixSpeaker?.submit(audioContext, audioGain, notes, emulationSpeed);
      if(restartTimedPix()) lastPixFastFrame=-Infinity;
    } else core.tick(elapsed);
    if (!core.isPixWorker && (!fast || now-lastPixFastFrame>=80)) {
      lastPixFastFrame=now;
      paintLcd(core.frame({composeCameraText:pixCamera?.source==='live', composeCameraGuide:true}));
      previousWorkerFrame=null;
    }
    if (model === 'paradise') {
      $('#status').dataset.rtcSeconds = String(core.rtc_seconds());
      $('#status').dataset.deepSleep = String(core.deep_sleep());
    }
    if (model === 'paradise') audioParadise(core.audio(), core.audio_generation());
    else if (!pixSpeaker && !core.isPixWorker) audioTone(core.audio_hz());
    const refreshDiagnostics = !isPix(model) || now >= nextPixDiagnostics;
    if (refreshDiagnostics) {
      nextPixDiagnostics=now+125;
      updateAudioStatus();
      updateExclusiveShutter();
    }
    if (model && activeRom && Math.floor(now / 1000) !== careSampleSecond) {
      careSampleSecond = Math.floor(now / 1000);
      readVerifiedCareSignals();
    }
    if (refreshDiagnostics) $('#clock').textContent = model === 'paradise'
      ? `DEVICE RTC · ${core.rtc_seconds().toLocaleString()}s · ${emulationSpeed}×${core.deep_sleep() ? ' · SLEEP' : ''}`
      : isPix(model) ? `CPU · ${core.execution_cycles().toLocaleString()} cycles · ${emulationSpeed}×`
      : `RTC · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    raf = requestAnimationFrame(loop);
  } catch (error) { stop({ save: !isPix(model) }); updateStatus('CORE STOPPED'); toast(error.message || String(error)); }
}

const heldButtons = { a: new Set(), b: new Set(), c: new Set(), select: new Set() };
const pointerButtons = new Map();
const gameButtons = [...document.querySelectorAll('[data-key]')];
const touchFeedback = new Map();
function setTouchFeedback(element,id,pressed){
  if(pressed)touchFeedback.set(id,element);
  else touchFeedback.delete(id);
  element.toggleAttribute('data-touching',[...touchFeedback.values()].includes(element));
}
function clearTouchFeedback(){
  for(const element of touchFeedback.values())element.removeAttribute('data-touching');
  touchFeedback.clear();
  for(const element of gameButtons){if(!heldButtons[element.dataset.key])element.classList.remove('held');}
}

const pixGestures = new Map();
const pixSwipe = createPixSwipe();
function startPixSwipe(dir){
  if(!running||!core||buttonMask)return;
  if(core.isPixWorker)core.swipe(dir);
  else if(pixTouchLatch&&!pixTouchLatch.mask&&pixSwipe.enqueue(dir))core.input(pixSwipe.mask,0);
}
const wheelRepeat = new Map();
function dispatchButtons() {
  if (!core) return;
  if (core.isPixWorker) core.input(buttonMask,0,touchButtonMask);
  else if (pixTouchLatch) { if(buttonMask)pixSwipe.cancel();pixTouchLatch.set(buttonMask,touchButtonMask); core.input(pixTouchLatch.mask,0); }
  else core.input(buttonMask,0);
}
function clearPixTouch() {
  if(core?.isPixWorker){core.clearInput();return;}
  const released=pixTouchLatch?.clear();
  if(released!=null&&core)core.input(released,0);
}
function syncButtons() {
  const next = (heldButtons.a.size ? 1 : 0) | (heldButtons.b.size ? 2 : 0) | (heldButtons.c.size ? 4 : 0) | (heldButtons.select.size ? 8 : 0);
  let nextTouch=0;
  for (const [i,key] of ['a','b','c'].entries()) {
    if ([...heldButtons[key]].some(id=>id.startsWith('touch'))) nextTouch|=1<<i;
  }
  if(next===buttonMask&&nextTouch===touchButtonMask)return;
  buttonMask=next;touchButtonMask=nextTouch;
  gameButtons.forEach((element) => {
    if (heldButtons[element.dataset.key]) element.classList.toggle('held', heldButtons[element.dataset.key].size > 0);
  });
  dispatchButtons();
}
function holdButton(which, source) { heldButtons[which].add(source); syncButtons(); }
function releaseButton(which, source) { heldButtons[which].delete(source); syncButtons(); }
function releaseAllButtons() {
  clearTouchFeedback();
  for(const g of pixGestures.values())clearTimeout(g.timer);
  pixGestures.clear();pixSwipe.cancel();
  if(core?.isPixWorker)core.cancelSwipe?.();
  else if(core&&pixTouchLatch)core.input(pixTouchLatch.mask,0);
  for (const timer of wheelRepeat.values()) clearInterval(timer);
  wheelRepeat.clear();
  pointerButtons.clear();
  Object.values(heldButtons).forEach((sources) => sources.clear());
  syncButtons();
}
gameButtons.forEach((element) => {
  const key = element.dataset.key;
  const press = (id, x) => {
    if (key === 'up' || key === 'down') {
      if (wheelRepeat.has(id)) return;
      const step = key === 'up' ? 1 : -1;
      if (core) core.input(buttonMask, step);
      wheelRepeat.set(id, setInterval(() => { if (core && running) core.input(buttonMask, step); }, 140));
      element.classList.add('held');
      return;
    }
    if (key === 'wheel') { if (core) core.input(buttonMask, x < element.getBoundingClientRect().left + element.offsetWidth / 2 ? -1 : 1); return; }
    pointerButtons.set(id, key); holdButton(key, id);
  };
  const release = (id) => {
    if (wheelRepeat.has(id)) { clearInterval(wheelRepeat.get(id)); wheelRepeat.delete(id); element.classList.remove('held'); }
    const pressed = pointerButtons.get(id);
    if (pressed) { pointerButtons.delete(id); releaseButton(pressed, id); }
  };
  element.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (event.button!==0) return;
    const facing=event.pointerType==='touch'?'touch-pointer':'pointer';
    const id=`${facing}:${event.pointerId}`;
    setTouchFeedback(element,id,true);
    try {element.setPointerCapture?.(event.pointerId);} catch {}
    if(isPix(model)&&running&&['a','b','c'].includes(key)){
      const row=element.closest('.controls');
      const bars=[...(row?.querySelectorAll('[data-key=a],[data-key=b],[data-key=c]')??[])].map(e=>e.getBoundingClientRect()).filter(r=>r.width>0);
      if(bars.length===3){
        const lo=Math.min(...bars.map(r=>r.left)),hi=Math.max(...bars.map(r=>r.right));
        const g={id,x:event.clientX,y:event.clientY,lo,hi,moved:false,held:false};
        g.timer=setTimeout(()=>{if(!g.moved&&pixGestures.get(event.pointerId)===g){g.held=true;press(id,g.x);}},170);
        pixGestures.set(event.pointerId,g);return;
      }
    }
    press(id, event.clientX);
  }, { passive: false });
  element.addEventListener('pointermove',event=>{
    const g=pixGestures.get(event.pointerId);if(!g)return;
    if(Math.hypot(event.clientX-g.x,event.clientY-g.y)>12){g.moved=true;clearTimeout(g.timer);}
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(name, (event) => {
      event.preventDefault();
      setTouchFeedback(element,'pointer:'+event.pointerId,false);
      setTouchFeedback(element,'touch-pointer:'+event.pointerId,false);
      const g=pixGestures.get(event.pointerId);
      if(g){
        pixGestures.delete(event.pointerId);clearTimeout(g.timer);
        if(event.type==='pointerup'&&!g.held){
          const dir=pixSwipeDirection({x0:g.x-g.lo,x1:event.clientX-g.lo,y0:g.y,y1:event.clientY,width:g.hi-g.lo,gutter:16});
          if(dir)startPixSwipe(dir);
          else if(!g.moved&&Math.hypot(event.clientX-g.x,event.clientY-g.y)<=12){
            const tapId='touch-gesture:'+event.pointerId;press(tapId,g.x);release(tapId);
          }
        }
        release(g.id);return;
      }
      release(`pointer:${event.pointerId}`); release(`touch-pointer:${event.pointerId}`);
    }, { passive: false });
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
const shutter = $('#pixShutter');
const phoneControl = $('#pixUseCamera'), phoneStatus = $('#pixCameraStatus'), phoneLens = $('#pixCameraLens');
const phonePreview = $('#pixCameraVideo');
async function probePixNativeScan(){
  const selected=core,rom=activeRom,which=model;
  const current=()=>!KIDS_PLAY&&which===model&&activeRom===rom&&rom?.model===which&&core===selected&&Boolean(selected)&&running&&!launchPending&&
    !protectCheckpoint&&!recoveryPreview&&!document.hidden&&!$('#workspace').hidden;
  if(!['pix','pixparty'].includes(which)||!current())throw Error('Run the selected Pix or Pix Party guest before taking a diagnostic.');
  const diagnostic=selected.isPixWorker?await selected.opticalDiagnostics():readPixOpticalDiagnostics({modelId:which==='pix'?14:15,core:selected,camera:pixCamera,running,replayPhase:'ordinary'});
  if(!current()||!diagnostic.ordinary||diagnostic.modelId!==(which==='pix'?14:15))throw Error('The diagnostic belongs to another or stopped guest.');
  return validatePixOpticalDiagnostic(which,{device:which,firmwareSha256:rom.hash,checkedAt:new Date().toISOString(),...diagnostic,transferLocksGranted:0,evidence:'Read-only camera transport diagnostic; not native QR scan or acceptance proof.'});
}
function openPixCameraControls(){
  const panel=$('#pixCameraPanel');
  if(KIDS_PLAY||model!=='pix'||activeRom?.model!=='pix'||!core||
     !running||!pixCamera||launchPending||protectCheckpoint||recoveryPreview||
     document.hidden||$('#workspace').hidden||panel?.hidden)
    throw Error('Launch or resume your original Pix game to open its camera controls.');
  // Navigation only. The existing explicit phoneControl handler owns consent,
  // and the game still owns the shutter. No camera frame or QR is injected.
  panel.open=true;
  panel.scrollIntoView({block:'nearest'});
  const focus=phoneControl.disabled?panel.querySelector('summary'):phoneControl;
  focus?.focus({preventScroll:true});
}
function cameraState(state, value) {
  phoneControl.dataset.state = state;
  phoneControl.textContent = state === 'live' ? 'Turn camera off' : state === 'asking' ? 'Cancel camera request' : 'Use device camera';
  phoneControl.setAttribute('aria-pressed', String(state === 'live'));
  phoneLens.disabled = state === 'asking';
  phoneStatus.textContent = state === 'live' ? 'Camera on. Use Shutter in Pix.' :
    state === 'asking' ? 'Waiting for camera permission…' :
    state === 'error' ? value : 'Camera off. Pix uses a color pattern.';
}
phoneControl.addEventListener('click', () => {
  if (!pixCamera || !running) return;
  if (phoneControl.dataset.state === 'live' || phoneControl.dataset.state === 'asking') { phoneCamera?.stop(); return; }
  // getUserMedia must be reached directly from this user gesture (especially iOS).
  phoneCamera ??= createPixPhoneCamera(phonePreview, frame => pixCamera?.setFrame(frame), cameraState);
  void phoneCamera.start(phoneLens.value);
});
phoneLens.addEventListener('change', () => {
  if (phoneControl.dataset.state === 'live') void phoneCamera.start(phoneLens.value);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { phoneCamera?.stop(); core?.setActive?.(false,emulationSpeed); } });
window.addEventListener('pagehide', () => { phoneCamera?.stop(); pixPendingReplay?.abort(); });
document.addEventListener('visibilitychange',()=>{if(document.hidden)pixPendingReplay?.abort();});
shutter.addEventListener('pointerdown', event => {
  if (!pixCamera || !running) return;
  event.preventDefault(); if (shutter.setPointerCapture) shutter.setPointerCapture(event.pointerId); pressPixShutter();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  shutter.addEventListener(type, () => pixCamera?.shutter(false));
}
shutter.addEventListener('click', event => {
  if (event.detail === 0 && running && pixCamera) { pressPixShutter(); pixCamera.shutter(false); }
});
window.addEventListener('keydown', (event) => {
  if(event.target.closest?.('#companionWorkspace'))return;
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || $('#tutorial').open ||
      event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  // Preserve native button/link activation without silencing A/S/D merely
  // because the last click (e.g. Launch / Boot fresh) left a button focused.
  if ((event.code==='Space'||event.key==='Enter') && event.target.closest?.('button,a,summary')) return;
  if (event.code === 'Space' && pixCamera && running) {
    event.preventDefault(); pressPixShutter(); return;
  }
  const key = { a: 'a', s: 'b', d: 'c', ArrowUp: 'up', ArrowDown: 'down', Enter: 'select' }[event.key];
  if (!key || !core || !running || (model !== 'paradise' && ['up','down','select'].includes(key)) || (event.repeat && key !== 'up' && key !== 'down')) return;
  event.preventDefault(); void resumeAudio();
  if (key === 'up' || key === 'down') { if (model === 'paradise' && core) core.input(buttonMask, key === 'up' ? 1 : -1); }
  else holdButton(key, `keyboard:${key}`);
});
window.addEventListener('keyup', (event) => { if (event.code === 'Space') pixCamera?.shutter(false); const key = { a: 'a', s: 'b', d: 'c', Enter: 'select' }[event.key]; if (key) releaseButton(key, `keyboard:${key}`); });
window.addEventListener('blur', () => { releaseAllButtons(); clearPixTouch(); pixCamera?.shutter(false); });
$('#play').onclick = () => { if(pixDeparturePending||launchPending)return;
  if(core&&pixWriteQuarantine===core){
    pixWriteQuarantine=null;
    const token=pixSaveSessions.get(core);if(token)token.anchorAfterQuarantine=true;
    $('#pixSaveMessage').textContent='Resumed without applying offline time. The previous checkpoint was kept.';
  }
  void resumeAudio(); if (core && !running) { running = true; if (pixCamera) phoneControl.disabled = false; last = performance.now(); if (core.isPixWorker) { paintWorkerFrame(); core.setActive(!document.hidden,emulationSpeed); } raf = requestAnimationFrame(loop); updateStatus(recoveryPreview ? 'RECOVERY PREVIEW · CHECKPOINT PROTECTED' : protectCheckpoint ? 'FRESH BOOT · CHECKPOINT PROTECTED' : 'EMULATOR RUNNING', true); } };
$('#pause').onclick = () => { socialPlay?.reset();void socialPlay?.flush(); pixHiddenGap=null;pixPendingReplay?.abort();phoneCamera?.stop(); phoneControl.disabled = true; pixSpeaker?.stop(); running = false; turnOffPixFast(); releaseAllButtons(); clearPixTouch(); core?.setActive?.(false,emulationSpeed); core?.takeAudio?.(); cancelAnimationFrame(raf); stopParadiseVoices(); stopLegacyToneForParadise(); updateStatus('PAUSED'); saveState(false); };
$('#reset').onclick = () => {
  if (isPix(model)) {
    if (!activeRom) return toast('Select or add a Pix ROM first');
    return launchDevice({ fresh: true });
  }
  if (!launchPending) { stop(); if (activeRom) return launchDevice(); }
};
const pixFullscreenExit=$('#exclusiveExit');
const pixFullscreenCard=pixFullscreenExit.parentElement;
let pixExclusive=false, pixExclusiveNative=false, pixExclusiveScroll=0, pixExclusiveTrigger=null, lastCameraCount=0, lastCameraAt=-Infinity;
const pixExclusiveShell=$('#shell'), pixExclusiveCanvas=$('#screen');
let pixExclusiveResize;
function fitPixExclusive() {
  if(!pixExclusive)return;
  const vv=window.visualViewport;
  const native=document.fullscreenElement===pixFullscreenCard;
  const zoomed=!native&&vv&&vv.scale>1.01;
  pixFullscreenCard.classList.toggle('exclusive-zoomed',Boolean(zoomed));
  const props={'--pix-visible-x':zoomed?vv.offsetLeft:0,'--pix-visible-y':zoomed?vv.offsetTop:0,
    '--pix-visible-w':zoomed?Math.min(vv.width,innerWidth):innerWidth,
    '--pix-visible-h':zoomed?Math.min(vv.height,innerHeight):innerHeight};
  for(const [key,value] of Object.entries(props))pixFullscreenCard.style.setProperty(key,value+'px');
  const {width,height}=pixExclusiveShell.getBoundingClientRect();
  pixExclusiveShell.style.setProperty('--lcd-ratio',String(pixExclusiveCanvas.width/Math.max(1,pixExclusiveCanvas.height)));
  const scale=Math.min(width/Math.max(1,pixExclusiveCanvas.width),height/Math.max(1,pixExclusiveCanvas.height));
  pixExclusiveShell.style.setProperty('--exclusive-lcd-w',Math.max(0,pixExclusiveCanvas.width*scale)+'px');
  pixExclusiveShell.style.setProperty('--exclusive-lcd-h',Math.max(0,pixExclusiveCanvas.height*scale)+'px');
}
function updateExclusiveShutter(){
  if(!pixExclusive)return;
  const count=pixCamera?.transfers??0, now=performance.now();
  if(count!==lastCameraCount){lastCameraCount=count;lastCameraAt=count?now:-Infinity;}
  const active=model==='pix'&&running&&!!pixCamera&&(
    phoneControl.dataset.state==='live'||(now-lastCameraAt)<900);
  const workspace=$('#workspace'), next=String(Boolean(active));
  if(workspace.dataset.exclusiveCamera!==next){
    workspace.dataset.exclusiveCamera=next;
    fitPixExclusive();
  }
}
async function closePixExclusive(){
  if(!pixExclusive)return;
  pixExclusive=false;pixExclusiveNative=false;pixFullscreenCard.classList.remove('exclusive-zoomed');
  pixFullscreenExit.hidden=true;
  delete $('#workspace').dataset.exclusiveCamera;
  document.documentElement.classList.remove('pix-exclusive','tama-exclusive');
  pixExclusiveResize?.disconnect();pixExclusiveResize=null;
  for(const key of ['--pix-visible-x','--pix-visible-y','--pix-visible-w','--pix-visible-h'])pixFullscreenCard.style.removeProperty(key);
  for(const key of ['--exclusive-lcd-w','--exclusive-lcd-h'])pixExclusiveShell.style.removeProperty(key);
  releaseAllButtons();clearPixTouch();pixCamera?.shutter(false);
  $('#fullscreen').setAttribute('aria-pressed','false');
  try{if(document.fullscreenElement===pixFullscreenCard)await document.exitFullscreen();}catch{}
  window.scrollTo(0,pixExclusiveScroll);
  if(!$('#workspace').hidden)(pixExclusiveTrigger??$('#fullscreen')).focus({preventScroll:true});
  pixExclusiveTrigger=null;
}
async function openPixExclusive(){
  pixExclusiveScroll=window.scrollY;pixExclusiveTrigger=document.activeElement;pixExclusive=true;pixExclusiveNative=false;
  lastCameraCount=pixCamera?.transfers??0;lastCameraAt=-Infinity;
  document.documentElement.classList.add('pix-exclusive','tama-exclusive');
  pixFullscreenExit.hidden=false;
  $('#fullscreen').setAttribute('aria-pressed','true');
  updateExclusiveShutter();fitPixExclusive();
  if(typeof ResizeObserver==='function'){
    pixExclusiveResize=new ResizeObserver(fitPixExclusive);
    pixExclusiveResize.observe(pixExclusiveShell);
  }
  // Keep CSS viewport mode on iPhone or when a nested/sandboxed browser rejects fullscreen.
  if(!(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&pixFullscreenCard.requestFullscreen){
    try{await pixFullscreenCard.requestFullscreen();pixExclusiveNative=document.fullscreenElement===pixFullscreenCard;}catch{}
    if(!pixExclusive&&document.fullscreenElement===pixFullscreenCard){await document.exitFullscreen().catch(()=>{});return;}
  }
  if(pixExclusive)pixFullscreenExit.focus({preventScroll:true});
}
pixFullscreenExit.onclick=()=>void closePixExclusive();
document.addEventListener('fullscreenchange',()=>{
  if(pixExclusiveNative&&!document.fullscreenElement)void closePixExclusive();
  else fitPixExclusive();
});
function refitPixExclusive(){fitPixExclusive();requestAnimationFrame(fitPixExclusive);setTimeout(fitPixExclusive,120);}
window.addEventListener('resize',refitPixExclusive);
window.visualViewport?.addEventListener('resize',refitPixExclusive);
window.visualViewport?.addEventListener('scroll',refitPixExclusive);
new MutationObserver(()=>{if($('#workspace').hidden)void closePixExclusive();}).observe($('#workspace'),{attributes:true,attributeFilter:['hidden']});
document.addEventListener('keydown',event=>{
  if(!pixExclusive)return;
  if(event.key==='Escape'){event.preventDefault();void closePixExclusive();return;}
  if(event.key!=='Tab')return;
  const items=[pixFullscreenExit,...pixFullscreenCard.querySelectorAll('.controls button:not(:disabled)'),...($('#workspace').dataset.exclusiveCamera==='true'?[shutter]:[])];
  const current=items.indexOf(document.activeElement);
  if(current<0||(event.shiftKey?current===0:current===items.length-1)){
    event.preventDefault();items[event.shiftKey?items.length-1:0].focus({preventScroll:true});
  }
});
$('#fullscreen').onclick = async () => {
  void resumeAudio();
  if(isPix(model)){if(pixExclusive)await closePixExclusive();else await openPixExclusive();return;}
  if (document.fullscreenElement) { document.body.classList.remove('immersive'); await document.exitFullscreen(); return; }
  if (document.body.classList.contains('immersive')) { document.body.classList.remove('immersive'); return; }
  document.body.classList.add('immersive');
  if (!/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    try { if ($('#workspace').requestFullscreen) await $('#workspace').requestFullscreen(); } catch {}
  }
};
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') document.body.classList.remove('immersive'); });

let lastKidPreviewAt=-Infinity;
async function saveState(notify = true,{anchorRtcNow=false,foregroundCapture=false}={}) {
  if(core&&pixWriteQuarantine===core){
    if(notify)throw Error('Press Play to resume before saving.');
    return;
  }
  if (!core || !activeRom || (protectCheckpoint && !notify)) return;
  const rom = activeRom, which = model, session = core,writeEpoch=pixWriteEpoch;
  let kidRevision,clockThrough;
  const meta = { points: Number($('#points').value) || 0, character: $('#character').value };
  const keepOriginal=(notify&&isPix(which)&&protectCheckpoint)||(which==='pixparty');
  if(isPix(which)){
    const token=pixSaveSessions.get(session);
    if(!token)return;
    const {id,hash:romHash,name:romName}=rom;
    const owns=()=>core===session&&activeRom?.id===id&&activeRom?.hash===romHash&&model===which&&pixWriteEpoch===writeEpoch&&pixWriteQuarantine!==session&&(!protectCheckpoint||notify);
    const write=token.tail.then(async()=>{
      if(!owns())return false;
      const capture=session.saveClockCheckpoint?await session.saveClockCheckpoint():{state:await session.save(),capturedAt:null};
      if(!owns())return false;
      const database=await db;
      if(!owns())return false;
      const next=await commitPixSession(database,{id,romHash,romName,model:which,isCurrent:owns,
        seen:token.seen,state:capture.state,capturedAt:anchorRtcNow||token.anchorAfterQuarantine?Date.now():token.omitClockOnNextSave?null:capture.capturedAt,metadata:meta,preserveOriginal:keepOriginal});
      if(!next){if(notify&&owns()){
        protectCheckpoint=true;
        $('#pixSaveMessage').textContent='A newer save is available from another tab. Load latest save to switch to it.';
        $('#reloadPixSave').hidden=false;
        throw Error('Checkpoint changed elsewhere. Choose Load latest save.');
      }return false;}
      token.seen=next;token.omitClockOnNextSave=false;token.anchorAfterQuarantine=false;kidRevision=next.pixStorageRevision;clockThrough=next.pixClockThrough;
      return true;
    });
    token.tail=write.catch(()=>{});
    if(!await write)return;
  }else{
    const state=await session.save();
    const updated=Date.now();kidRevision=updated;
    await put('saves',{id:rom.id,romHash:rom.hash,model:which,romName:rom.name,
      state:state.buffer.slice(state.byteOffset,state.byteOffset+state.byteLength),updated:Date.now(),meta});
  }
  void refreshShelf();
  if (notify && protectCheckpoint && core === session && model === which) {
    recoveryPreview = false; protectCheckpoint = false; pixPreviewMessage='';
    if(isPix(which)){
      $('#pixSaveMessage').textContent='New checkpoint saved. The original is available separately if one existed.';
      void refreshPixOriginal();
    }
    updateStatus(running ? 'EMULATOR RUNNING' : 'PAUSED', running);
  }
  if (notify) toast('Checkpoint saved locally');
  if(KIDS_PLAY&&kidRevision!==undefined){
    if(!notify&&(document.hidden||performance.now()-lastKidPreviewAt>30_000)&&core===session&&activeRom?.id===rom.id){
      lastKidPreviewAt=performance.now();
      void saveKidPreview(KIDS_PLAY.profile,rom.id,$('#screen'),{expectedRevision:kidRevision}).catch(()=>{});
    }
    return foregroundCapture?{revision:kidRevision,through:clockThrough}:{revision:kidRevision};
  }
  return foregroundCapture?{revision:kidRevision,through:clockThrough}:true;
}
$('#meetsPointsForm').addEventListener('submit', async event => {
  event.preventDefault();
  const status = $('#meetsPointsStatus');
  const button = event.currentTarget.querySelector('button');
  function account() { return getMeetsAccount(core, wasm.pixCameraExports()); }
  const selected = core;
  if (!selected || model !== 'on' || launchPending || !activeRom) { status.textContent = 'Launch a Meets / On pet first.'; return; }
  if (protectCheckpoint) { status.textContent = 'Use Launch Device instead of Boot Fresh to add points to your saved pet.'; return; }
  const amount = $('#meetsPointsAmount').valueAsNumber;
  if (!Number.isInteger(amount) || amount < 1 || amount > 65535) return;
  let previous, oldFlash, changed = false;
  button.disabled = true;
  try {
    const live=account();
    previous=live.read(); oldFlash=live.flashPoints();
    const balance=Math.min(65535,previous+amount);
    if (balance===previous) { status.textContent='Your balance is already 65,535.'; return; }
    live.set(balance); changed=true;
    await saveState(false);
    if (core===selected) status.textContent='Added '+(balance-previous).toLocaleString()+' points. Balance: '+balance.toLocaleString()+'. Reopen your in-game status screen to refresh it.';
  } catch(error) {
    if (changed && core===selected) { try { account().set(previous,oldFlash); } catch {} }
    if (core===selected) status.textContent=String(error.message??error);
  } finally { button.disabled=false; }
});
let meetsImport = [], meetsPackGeneration = 0, meetsEditPending = false;
function editableMeets() {
  if (!core || model !== 'on' || !activeRom || launchPending) throw Error('Launch a Meets / On pet first.');
  if (protectCheckpoint) throw Error('Use Launch Device to resume your saved pet first.');
  return core;
}
async function installMeets(record, copies, selected = editableMeets()) {
  if (meetsEditPending) throw Error('An install is already saving.');
  if (editableMeets() !== selected) throw Error('The active pet changed. Try again.');
  const storage = () => findMeetsContent(selected, wasm.pixCameraExports());
  const {flash,state} = storage();
  const edit = planMeetsInstall(flash,state,record,copies);
  meetsEditPending = true;
  try {
    edit.apply();
    await saveState(false);
  } catch (error) {
    if (core===selected) edit.rollback(storage());
    throw error;
  } finally { meetsEditPending = false; }
}
function showMeetsContentStatus(text) { $('#meetsContentStatus').textContent = text; }
$('#meetsApplyWallpaper').addEventListener('click', async () => {
  try {
    editableMeets();
    const canvas=$('[data-studio="preview"]'), ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Wallpaper editing is unavailable in this browser.');
    const record=makeMeetsPicture('room',ctx.getImageData(0,0,128,128).data,'Tama All');
    await installMeets(record,1);
    showMeetsContentStatus('Wallpaper saved. Leave and return to your room to refresh it.');
  }catch(error){showMeetsContentStatus(error.message??String(error));}
});
$('#meetsPack').addEventListener('change', async event => {
  const generation=++meetsPackGeneration;
  const input=event.currentTarget, file=input.files[0], select=$('#meetsPackRecord'), button=$('#meetsInstallPack'), status=$('#meetsPackStatus');
  meetsImport=[];select.disabled=button.disabled=true;
  select.replaceChildren(new Option('Choose a file first',''));
  if(!file)return;
  try{
    if(file.size>8*1024*1024)throw Error('Choose a MyMeets file or ZIP under 8 MB.');
    const result=await readMeetsPack(new Uint8Array(await file.arrayBuffer()));
    if(generation!==meetsPackGeneration)return;
    meetsImport=result.records;
    select.replaceChildren(...meetsImport.map((r,i)=>new Option(meetLabels[r.kind]+' · '+r.name,String(i))));
    select.disabled=button.disabled=false;
    status.textContent=meetsImport.length+' compatible '+(meetsImport.length===1?'file':'files')+' ready'+(result.skipped?' · '+result.skipped+' skipped':'')+'.';
  }catch(error){if(generation===meetsPackGeneration)status.textContent=error.message??String(error);}
  finally{if(generation===meetsPackGeneration)input.value='';}
});
$('#meetsInstallPack').addEventListener('click', async event=>{
  const button=event.currentTarget, record=meetsImport[Number($('#meetsPackRecord').value)];
  if(!record)return;
  button.disabled=true;
  try{
    await installMeets(record,Number($('#meetsPackCopies').value));
    showMeetsContentStatus(meetLabels[record.kind]+' saved. Reopen the matching in-game menu to refresh it.');
  }catch(error){showMeetsContentStatus(error.message??String(error));}
  finally{button.disabled=!meetsImport.length;}
});
$('#meetsMakeItem').addEventListener('submit', async event=>{
  event.preventDefault();
  const button=event.currentTarget.querySelector('button');
  button.disabled=true;
  let image;
  try{
    const selected=editableMeets();
    const kind=$('#meetsKind').value, file=$('#meetsItemArt').files[0], name=$('#meetsItemName').value;
    const dim=meetsImageSize(kind);
    if(!file||file.type!=='image/png'||file.size>8*1024*1024||!dim)throw Error('Choose a PNG image up to 8 MB.');
    image=await createImageBitmap(file);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=dim;
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Custom artwork is unavailable in this browser.');
    const scale=Math.min(dim/image.width,dim/image.height), w=Math.max(1,Math.round(image.width*scale)), h=Math.max(1,Math.round(image.height*scale));
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,Math.floor((dim-w)/2),Math.floor((dim-h)/2),w,h);
    await installMeets(makeMeetsPicture(kind,ctx.getImageData(0,0,dim,dim).data,name),1,selected);
    showMeetsContentStatus(meetLabels[kind]+' created and saved. Reopen the in-game item or food menu.');
  }catch(error){showMeetsContentStatus(error.message??String(error));}
  finally{image?.close();button.disabled=false;}
});

async function refreshPixNotes(){
  const key=selectedPixNotesKey(), epoch=++pixNotesEpoch;
  pixNotesSelection=key;pixNotesReview=null;
  if(!key){$('#saveMeta').disabled=false;return;}
  const {id,hash,model:which}=activeRom;
  const owns=()=>epoch===pixNotesEpoch&&$('#notesPanel').open&&key===selectedPixNotesKey();
  $('#saveMeta').disabled=true;
  try{
    const current=await getSave({id,hash,model:which});
    if(!owns())return;
    $('#points').value=String(current?.meta?.points??0);
    $('#character').value=current?.meta?.character??'';
    if(current)pixNotesReview={key,sourceId:current.id,revision:current.pixMetadataRevision,meta:current.meta};
  }catch(error){if(owns())toast(error.message);}
  finally{if(owns())$('#saveMeta').disabled=false;}
}
$('#notesPanel').addEventListener('toggle',()=>{
 if($('#notesPanel').open)void refreshPixNotes();
 else{++pixNotesEpoch;pixNotesReview=pixNotesSelection=null;}
});
$('#saveNow').onclick = () => saveState().catch((error) => toast(error.message));
$('#saveMeta').onclick = async () => {
  const rom=activeRom;
  if(isPix(rom?.model)){
    const {id,hash:romHash,model:which}=rom;
    const review=pixNotesReview,key=selectedPixNotesKey(),epoch=pixNotesEpoch,writeEpoch=pixWriteEpoch;
    const owns=()=>epoch===pixNotesEpoch&&pixWriteEpoch===writeEpoch&&(!core||pixWriteQuarantine!==core)&&activeRom?.id===id&&activeRom?.hash===romHash&&model===which&&$('#notesPanel').open;
    const metadata={points:Number($('#points').value)||0,character:$('#character').value};
    if(!review||review.key!==key){
      if(owns())toast('Review the selected checkpoint notes before saving.');
      if(owns())void refreshPixNotes();
      return;
    }
    try{
      const current=await getSave({id,hash:romHash,model:which});
      if(!owns())return;
      if(!current||current.id!==review.sourceId){
        toast('Checkpoint changed. Review the latest notes and try again.');
        void refreshPixNotes();return;
      }
      // Autosave may advance the game checkpoint while notes are open.
      // Keep its latest native head but only change notes the form actually displayed.
      const seen={...current,pixMetadataRevision:review.revision,meta:review.meta};
      const database=await db;
      if(!owns())return;
      const saved=await updatePixSaveMetadata(database,{id,romHash,model:which,seen,metadata,isCurrent:owns});
      if(!owns())return;
      if(saved){
        pixNotesReview={key,sourceId:id,revision:saved.metadataRevision,meta:metadata};
        toast('Save metadata updated');
      }else{
        toast('Checkpoint changed. Review the latest notes and try again.');
        void refreshPixNotes();
      }
    }catch(error){if(owns())toast(error.message);}
    return;
  }
  const record = activeRom && await getSave(activeRom);
  if (!record) return toast('Launch a ROM and save a checkpoint first');
  record.id = activeRom.id; record.meta = { points: Number($('#points').value) || 0, character: $('#character').value }; await put('saves', record); toast('Save metadata updated');
};
$('#exportSave').onclick = async () => {
  if(!activeRom)return toast('No checkpoint to export');
  const {id,hash,model:which,name}=activeRom;
  const owns=()=>activeRom?.id===id&&activeRom?.hash===hash&&activeRom?.model===which&&model===which;
  const record=await getSave({id,hash,model:which});
  if(!owns())return;
  if(!record||record.model!==which||record.romHash!==hash||!(record.state instanceof ArrayBuffer))
    return toast('No checkpoint to export');
  download(new Blob([record.state], { type: 'application/octet-stream' }), `${name}.ppsave`);
};
const saveImportLocked=()=>Boolean(KIDS_PLAY||window.TamaKidsRoute?.locked||window.TamaKidsRoute?.redirect);
const canImportSaveHere=()=>activeRom?.model===model&&Object.hasOwn(MODELS,model)&&isPix(model);
$('#importSave').onclick = () => {
  if(saveImportLocked())return toast('Import game backups in Regular Mode.');
  if(core&&pixWriteQuarantine===core)return toast('Press Play to resume before importing a backup.');
  if(!canImportSaveHere())return toast('File import is not supported here. Select a matching game.');
  $('#saveFile').click();
};
$('#saveFile').onchange = async (event) => {
  try {
    if(saveImportLocked())throw Error('Import game backups in Regular Mode.');
    if(core&&pixWriteQuarantine===core)throw Error('Press Play to resume before importing a backup.');
    const file = event.target.files[0]; if (!file) return;
    if(!canImportSaveHere())throw Error('File import is not supported here. Select a matching game.');
    const rom = activeRom, which = model, session = core;
    {
      const {id,hash:romHash,name:romName}=rom;
      const selected={id,hash:romHash,model:which};
      const label=which==='pixparty'?'Pix Party':'Pix',writeEpoch=pixWriteEpoch;
      const owns=()=>!saveImportLocked()&&writeEpoch===pixWriteEpoch&&(!core||pixWriteQuarantine!==core)&&activeRom===rom&&activeRom.id===id&&activeRom.hash===romHash&&activeRom.model===which&&
        model===which&&core===session&&!launchPending&&!$('#workspace').hidden;
      if(launchPending)throw Error('Wait for Pix to finish launching.');
      if(!owns())throw Error('Device changed. Import again.');
      const firmware=rom.rom instanceof Uint8Array?new Uint8Array(rom.rom):new Uint8Array(rom.rom.slice(0));
      // An import may spend time reading a local file or preparing an isolated
      // validator. Keep the exact baseline obtained before those awaits.
      const seen=await getSave(selected);
      if(!owns())throw Error('Device changed. Import again.');
      const state=await file.arrayBuffer();
      if(!owns())throw Error('Device changed. Import again.');
      const validator=typeof Worker==='function'
        ?await createPixWorkerCore(firmware,{fatal:()=>{},warn:()=>{},modelId:MODELS[which].id})
        :which==='pix'?initPixMain(await loadPixMainWasm(),firmware,'fast-main'):null;
      if(!validator)throw Error('Pix Party backup checks require a worker.');
      try{await validator.restore(new Uint8Array(state));}finally{validator.free();}
      if(!owns())throw Error('Device changed. Import again.');
      if(session)await pixSaveSessions.get(session)?.tail;
      if(!owns())throw Error('Device changed. Import again.');
      const database=await db;
      if(!owns())throw Error('Device changed. Import again.');
      const next=await commitPixSession(database,{id,romHash,romName,model:which,seen,isCurrent:owns,
        state:new Uint8Array(state),preserveOriginal:true,preserveDisplaced:true});
      if(!owns())throw Error('Device changed. Import again.');
      if(!next)throw Error('Checkpoint changed. Import again to replace the latest checkpoint.');
      if(session)stop({save:false});
      void refreshPixOriginal();
      toast(`Save imported. Launch ${label} to play it.`);
      return;
    }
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
  clearFrames();   activeRom = null; refreshCompanion(); await refreshLibrary(); await updateCount(); toast('Local library cleared');
};
async function updateCount() {
  if(KIDS_PLAY)return; $('#libraryCount').textContent = (await all('roms')).length; await refreshShelf(); }
async function refreshShelf() {
  if(KIDS_PLAY)return;
  const [roms, saves] = await Promise.all([all('roms'), all('saves')]);
  const localIds=new Set(roms.map(r=>r?.id));
  // Both normal players use the same library; do not retain a deleted pet's alert.
  for(const id of [...careSignals.keys()])if(!localIds.has(id)){careSignals.delete(id);careNames.delete(id);careObservedAt.delete(id);try{localStorage.removeItem(careRecordKey(id));}catch{}}
  const byModel = new Map();
  for (const rom of roms) if (rom?.model) byModel.set(rom.model, (byModel.get(rom.model) || 0) + 1);
  const saved = new Set(saves.filter(row => row?.id).map(row => row.id));
  for (const card of document.querySelectorAll('.device[data-model]')) {
    const id = card.dataset.model, count = byModel.get(id) || 0;
    let badge = card.querySelector('.collection-status');
    if (!badge) { badge = document.createElement('span'); badge.className = 'collection-status'; card.append(badge); }
    const checkpoint = roms.some(row => row?.model === id && saved.has(row.id));
    badge.textContent = count ? `${count} ROM${count === 1 ? '' : 'S'}${checkpoint ? ' · CHECKPOINT' : ''}` : 'NO ROM YET';
  }
  renderCareAlerts();
}
function activeAlerts() {
  const alerts = [];
  for (const [deviceId, reasons] of careSignals) for (const reason of reasons) {
    const alert = formatCareAlert(deviceId, careNames.get(deviceId), reason);
    if (alert && !careAcknowledged.has(alert.key)) alerts.push({...alert,observedAt:careObservedAt.get(deviceId)||0});
  }
  return alerts;
}
function renderCareAlerts() {
  if(KIDS_PLAY||window.TamaKidsRoute?.locked||getLock()?.active)return;
  const alerts = activeAlerts(), strip = $('#careAlertStrip');
  const current=$('#careWorkspaceStrip'), active=alerts.filter(a=>a.deviceId===activeRom?.id);
  if(current){current.hidden=!active.length;current.textContent=active.map(a=>a.need).join(' · ');current.title='Last reported by the running game';}
  strip.hidden = alerts.length === 0;
  strip.innerHTML = alerts.map(alert => `<div class="care-alert"><span><strong>${esc(alert.deviceName)}</strong> · ${esc(alert.need)}<small> · Last observed</small></span><button class="small" data-tend="${esc(alert.key)}">TEND / OPEN</button></div>`).join('');
  strip.querySelectorAll('[data-tend]').forEach(button => button.onclick = async () => {
    const alert = alerts.find(item => item.key === button.dataset.tend);
    if (!alert) return;
    careAcknowledged.add(alert.key);persistCareDevice(alert.deviceId); void cancelPush(alert.deviceId, alert.reason);
    renderCareAlerts(); await openDeviceId(alert.deviceId);
  });
  for (const card of document.querySelectorAll('.device[data-model]')) {
    const badge = card.querySelector('.care-badge');
    badge?.remove();
    const alert = alerts.find(item => item.deviceId.startsWith(`${card.dataset.model}:`));
    if (alert) { const node = document.createElement('span'); node.className = 'care-badge'; node.textContent = alert.need; card.append(node); }
  }
}
function readVerifiedCareSignals() {
  if(KIDS_PLAY||window.TamaKidsRoute?.locked||getLock()?.active)return;
  if (!core || !activeRom || typeof core.care_signals !== 'function') return;
  const reasons = [...new Set(core.care_signals().split(',').filter(reason => formatCareAlert(activeRom.id, activeRom.name, reason)))];
  const old = careSignals.get(activeRom.id) || [];
  for (const reason of old) if (!reasons.includes(reason)) {
    careAcknowledged.delete(`${activeRom.id}:${reason}`);
    void cancelPush(activeRom.id, reason);
  }
  careSignals.set(activeRom.id, reasons); careNames.set(activeRom.id, activeRom.name);
  const changed=old.length!==reasons.length||old.some(r=>!reasons.includes(r));
  if(changed||!careObservedAt.has(activeRom.id))careObservedAt.set(activeRom.id,Date.now());
  const fresh = newCareAlerts(new Map([[activeRom.id, reasons.filter(reason => !careAcknowledged.has(`${activeRom.id}:${reason}`))]]), careNames, careLastSent, Date.now());
  if(changed||fresh.length){careObservedAt.set(activeRom.id,Date.now());persistCareDevice(activeRom.id);}
  renderCareAlerts();
  for (const alert of fresh) { void notifyCare(alert).catch(error => console.warn('Care notification unavailable:', error)); playCareChime(); }
}
async function openDeviceId(deviceId) {
  const rom = await get('roms', deviceId);
  if (!rom || !Object.hasOwn(MODELS,rom.model)) return;
  if(!isPix(rom.model)){
    if(KIDS_PLAY||!await leavePixSession())return;
    const target=new URL('../../',location.href);target.searchParams.set('device',rom.id);location.assign(target.href);return;
  }
  if(await openWorkspace(rom.model))await selectRom(rom);
}
async function notifyCare(alert) {
  if(KIDS_PLAY||window.TamaKidsRoute?.locked||getLock()?.active||!careNotificationsEnabled(localStorage)||
     !('Notification' in window)||Notification.permission!=='granted')return;
  const options={body:alert.need,tag:careNotificationTag(alert),data:{kind:'tama-care',deviceId:alert.deviceId},icon:new URL('./icon.svg',location.href).href};
  try{
    const registration=await navigator.serviceWorker?.getRegistration();
    if(registration){await registration.showNotification(alert.deviceName,options);return;}
  }catch{/* Desktop direct notification fallback; in-app status stays visible. */}
  try{const n=new Notification(alert.deviceName,options);n.onclick=()=>{window.focus();void openDeviceId(alert.deviceId);n.close();};}catch{}
}
function playCareChime() {
  if (!audioContext || audioContext.state !== 'running' || audioMuted || !audioGain) return;
  const tone = audioContext.createOscillator(), gain = audioContext.createGain(), now = audioContext.currentTime;
  tone.type = 'sine'; tone.frequency.value = 660; gain.gain.value = .08;
  tone.connect(gain).connect(audioGain); tone.start(now); tone.stop(now + .11);
  tone.onended = () => { tone.disconnect(); gain.disconnect(); };
}
function renderCarePermission(){
  const button=$('#enableCareAlerts');if(!button)return;
  const enabled=careNotificationsEnabled(localStorage)&&'Notification' in window&&Notification.permission==='granted';
  button.textContent=enabled?'Turn off care notifications':'Enable care notifications';
  button.setAttribute('aria-pressed',String(enabled));
}
async function requestCareAlertPermission(){
  if(KIDS_PLAY||window.TamaKidsRoute?.locked||getLock()?.active)return;
  void resumeAudio();
  if(careNotificationsEnabled(localStorage)&&'Notification' in window&&Notification.permission==='granted'){
    setCareNotificationsEnabled(localStorage,false);renderCarePermission();
    try{const reg=await navigator.serviceWorker?.getRegistration();for(const n of await reg?.getNotifications?.()||[])if(n.tag.startsWith('care-'))n.close();}catch{}
    toast('Care notifications off. In-game care indicators remain available.');return;
  }
  const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)){
    toast('Care alerts work in the game. For iPhone notifications, add Tama All to your Home Screen first.');return;
  }
  if(!('Notification' in window)||!isSecureContext){toast('In-game care alerts are available; system notifications are not supported here.');return;}
  try{
    const result=Notification.permission==='granted'?'granted':await Notification.requestPermission();
    setCareNotificationsEnabled(localStorage,result==='granted');renderCarePermission();
    if(result==='granted'){
      toast('Care notifications enabled while the app is open. Closed-app push is not configured.');
      for(const alert of activeAlerts())if(alert.deviceId===activeRom?.id&&running&&Date.now()-(careObservedAt.get(alert.deviceId)||0)<5*60_000)void notifyCare(alert);
    }else toast('System notifications unavailable. In-game care alerts remain enabled.');
  }catch{toast('In-game care alerts remain available; system notifications are unavailable.');}
}
$('#enableCareAlerts').onclick=requestCareAlertPermission;renderCarePermission();
navigator.serviceWorker?.addEventListener('message', event => { if (!KIDS_PLAY&&event.data?.type === 'open-device') void openDeviceId(event.data.deviceId); });
const routedDevice = new URL(location.href).searchParams.get('device');
const modelQuery=new URL(location.href).searchParams.get('model');
const routedModel=isPix(modelQuery)?modelQuery:null;
if (!KIDS_PLAY&&routedDevice) void openDeviceId(routedDevice);
let audioGain = null, audioMuted = false, audioVolume = .35, audioAnalyser = null, audioAnalyserConnected = false, audioMeter = new Uint8Array(256), lastParadiseCoreVoiceCount = 0, audioActiveFrames = 0, audioPeakMaximum = 0;
let syncKidsSound;
async function resumeAudio({kidsGesture=false}={}) {
  if (KIDS_PLAY && (audioMuted || !kidsGesture)) return false;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw Error('Web Audio is unavailable in this browser');
    audioContext ??= new AudioContextClass();
    audioContext.onstatechange = () => { updateAudioStatus(); syncKidsSound?.(); };
    if (!audioGain) { audioGain = audioContext.createGain(); audioGain.gain.value = audioMuted ? 0 : audioVolume; }
    if (!audioAnalyser) { audioAnalyser = audioContext.createAnalyser(); audioAnalyser.fftSize = 256; }
    if (!audioAnalyserConnected) { audioGain.connect(audioAnalyser); audioAnalyser.connect(audioContext.destination); audioAnalyserConnected = true; }
    // Call resume and start the unlock buffer in this same user-gesture stack.
    // Safari can suspend an existing context again after an interruption.
    const needsUnlock = audioContext.state !== 'running';
    const resumed = needsUnlock ? audioContext.resume() : Promise.resolve();
    if (needsUnlock) {
      const unlock = audioContext.createBufferSource();
      unlock.buffer = audioContext.createBuffer(1, 1, audioContext.sampleRate);
      unlock.connect(audioContext.destination);
      unlock.onended = () => unlock.disconnect();
      unlock.start(0);
    }
    await resumed;
    updateAudioStatus(); syncKidsSound?.(); return audioContext.state === 'running';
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
  status.dataset.coreVoices = String(pixSpeaker ? (pixSpeaker.frequency > 0 ? 1 : 0) : lastParadiseCoreVoiceCount);
  status.dataset.pixSoundEvents = String(pixSpeaker?.eventCount || 0);
  status.dataset.pixSoundHz = String(pixSpeaker?.frequency || 0);
  status.dataset.soundGate = String(model === 'paradise' && core?.sound_gate());
  status.dataset.audioGeneration = String(model === 'paradise' && core ? core.audio_generation() : 0);
  status.dataset.sinkPeak = String(peak);
  status.dataset.activeFrames = String(audioActiveFrames);
  status.dataset.maxSinkPeak = String(audioPeakMaximum);
}
document.addEventListener('pointerdown', () => { void resumeAudio(); }, { capture: true });
document.addEventListener('touchstart', () => { void resumeAudio(); }, { passive: true, capture: true });
document.addEventListener('pointerup', () => { if (audioContext?.state !== 'running') void resumeAudio(); });
document.addEventListener('touchend', () => { if (audioContext?.state !== 'running') void resumeAudio(); }, { passive: true });
$('#muteAudio').onclick = async () => { await resumeAudio(); audioMuted = !audioMuted; if (audioGain) audioGain.gain.setTargetAtTime(audioMuted ? 0 : audioVolume, audioContext.currentTime, .01); $('#muteAudio').textContent = audioMuted ? 'UNMUTE' : 'MUTE'; };
$('#volume').oninput = (e) => { audioVolume = Number(e.target.value); if (audioGain && !audioMuted) audioGain.gain.setTargetAtTime(audioVolume, audioContext.currentTime, .01); };
document.querySelectorAll('.device[data-model]').forEach((button) => button.addEventListener('click', () => { void resumeAudio(); }));
window.addEventListener('pagehide', event => {
  turnOffPixFast(false);core?.setActive?.(false,emulationSpeed);stopParadiseVoices();
  const gap=pixHiddenGap;
  const ownsGap=gap?.session===core&&gap?.rom===activeRom&&gap?.slot===activeRom?.id&&
    gap?.hash===activeRom?.hash&&gap?.model===model;
  // BFCache is a suspension, not an actual close. Its pending capture owns
  // the replay base. Keep the best-effort save on real page closes.
  if(core&&activeRom&&!(event.persisted&&ownsGap))saveState(false).catch(()=>{});
});
document.addEventListener('visibilitychange', () => {
  const visit=++pixVisibilityEpoch;
  if (document.hidden) {
    turnOffPixFast(); releaseAllButtons(); clearPixTouch(); core?.setActive?.(false,emulationSpeed);
    if (pixClockAllowed(model,activeRom?.id) && core && activeRom && isPix(model) && core.isPixWorker && running && !protectCheckpoint) {
      if(pixHiddenGap?.session!==core||pixHiddenGap?.rom!==activeRom){
        const rom=activeRom;
        pixHiddenGap={session:core,rom,slot:rom.id,hash:rom.hash,model,capture:saveState(false,{foregroundCapture:true})};
      }
      pixHiddenGap.capture.catch(()=>{});
    } else if (core && activeRom) saveState(false).catch(() => {});
  } else {
    const gap=pixHiddenGap;
    if(gap?.session===core&&running&&pixClockAllowed(model,activeRom?.id)){
      void (async()=>{
        const owns=()=>visit===pixVisibilityEpoch&&pixHiddenGap===gap&&core===gap.session&&activeRom===gap.rom&&
          activeRom.id===gap.slot&&activeRom.hash===gap.hash&&activeRom.model===gap.model&&model===gap.model&&
          running&&!document.hidden;
        let receipt;
        try{receipt=await gap.capture;}catch{}
        if(!owns())return;
        if(typeof receipt?.revision!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/).test(receipt.revision)||!Number.isSafeInteger(receipt.through)){
          pixWriteEpoch++;pixWriteQuarantine=core;
          pausePixForCheckpoint();
          $('#pixSaveMessage').textContent='Checkpoint not confirmed. Your game is paused. Press Play to resume without offline catch-up.';
          return;
        }
        gap.captured={revision:receipt.revision,through:receipt.through};
        while(owns()&&launchPending)await new Promise(r=>setTimeout(r,25));
        if(owns()){gap.visit=visit;await launchDevice({foreground:gap});
          if(owns()){
            pixHiddenGap=null; protectCheckpoint=true; last=performance.now();core.setActive(true,emulationSpeed);
            $('#pixSaveMessage').textContent=gap.externalSave ? 'A newer save is available from another tab. Load latest save to switch to it.' : 'Catch-up stopped. Your latest checkpoint is protected. Choose Load latest save to continue.';
            $('#reloadPixSave').hidden=false;
          }}
      })();
    } else { last=performance.now();core?.setActive?.(running,emulationSpeed); }
    void refreshShelf();
  }
});
const TOUR_KEY = 'tama-all-tour-v1';
const setupStep = { title:'Add a game ROM', body:'Add your own device dump and choose Launch device. Paradise’s key tools are in Device keyring.', target:'#addRom', view:'paradise' };
const buttonsStep = { title:'Play with A, B, and C', body:'Tap or hold the on-screen buttons. On a keyboard, use A, S, and D.', target:'.controls', view:'paradise' };
const wheelStep = { title:'Turn the Paradise wheel', body:'Use Up or Down to turn it. Select presses it.', target:'#paradiseWheel', view:'paradise' };
const backupStep = { title:'Save or back up your pet', body:'Tama All keeps checkpoints in this browser. Open Save & backups to save now, export a copy, or restore a backup.', target:'#backupPanel > summary', view:'paradise' };
const helpStep = { title:'Find help and care alerts', body:'Open Help to replay the tutorial or enable care notifications. Alerts are optional.', target:'#headerHelp > summary' };
const tourSteps = [
  { title:'Pick your Tamagotchi', body:'Choose a device on the shelf. Each device keeps its own ROMs and checkpoints in this browser.', target:'.device[data-model="paradise"]', view:'home' },
  setupStep, buttonsStep, wheelStep, backupStep, helpStep,
];
const activeTour = () => [
  buttonsStep,
  ...(model==='paradise'?[wheelStep]:[]),
  ...(model==='pix'?[{title:'Try the Pix camera',body:'Use Shutter in game. Open Camera if you want to let Pix use this device’s live camera.',target:'#pixCameraPanel > summary'}]:[]),
  {title:'Find play settings',body:'Volume, emulation speed, and restart options are tucked here. Pause and Fullscreen are above the display.',target:'#playerOptions > summary'},
  backupStep,
].map(step=>({...step,view:null}));
let activeTourSteps = tourSteps, tourStep = 0, tourRenderId = 0, tourScroll = 0;
const tutorial = $('#tutorial');
function placeTutorial(target) {
  if (!tutorial.open || !target || !target.getClientRects().length) return;
  const height = window.visualViewport?.height || document.documentElement.clientHeight;
  const box = target.getBoundingClientRect();
  const top = box.top + box.height / 2 > height / 2;
  tutorial.dataset.dock = top ? 'top' : 'bottom';
  const card = tutorial.getBoundingClientRect();
  const safeTop = top ? card.bottom + 12 : 12;
  const safeBottom = top ? height - 12 : card.top - 12;
  if (box.top < safeTop || box.bottom > safeBottom) {
    window.scrollTo({ top: window.scrollY + box.top + box.height/2 - (safeTop+safeBottom)/2, behavior:'instant' });
  }
}
async function renderTutorial() {
  const renderId = ++tourRenderId, step = activeTourSteps[tourStep];
  document.querySelector('.tour-target')?.classList.remove('tour-target');
  if (step.view==='paradise' && ($('#workspace').hidden || model!=='paradise')) await openWorkspace('paradise');
  if (renderId!==tourRenderId) return;
  if (step.view==='home' && $('#home').hidden) { stop(); show('home'); }
  const count=activeTourSteps.length;
  $('#tutorialStep').textContent=`STEP ${tourStep+1} OF ${count}`;
  $('#tutorialProgress').max=count; $('#tutorialProgress').value=tourStep+1;
  $('#tutorialTitle').textContent=step.title;
  $('#tutorialBody').textContent=step.body;
  $('#tutorialBack').hidden=tourStep===0;
  $('#tutorialNext').textContent=tourStep===count-1?'DONE':'NEXT';
  const target=$(step.target);
  target?.classList.add('tour-target');
  if (!tutorial.open) {
    tourScroll=window.scrollY;
    document.documentElement.classList.add('tutorial-visible');
    tutorial.showModal();
  }
  $('#tutorialNext').focus({preventScroll:true});
  placeTutorial(target);
}
function closeTutorial() {
  tourRenderId++;
  if (tutorial.open) {
    tutorial.close();
    document.documentElement.classList.remove('tutorial-visible');
    if(core) window.scrollTo({top:tourScroll,behavior:'instant'});
    if(core||window.scrollY<100) helpMenu.querySelector('summary').focus({preventScroll:true});
  }
  document.querySelector('.tour-target')?.classList.remove('tour-target');
}
$('#tutorialReplay').onclick=()=>{
  helpMenu.open=false;
  activeTourSteps=core&&!$('#workspace').hidden?activeTour():tourSteps;
  tourStep=0; void renderTutorial();
};
$('#tutorialSkip').onclick=closeTutorial;
$('#tutorialBack').onclick=()=>{if(tourStep>0){tourStep--;void renderTutorial();}};
$('#tutorialNext').onclick=()=>{if(tourStep===activeTourSteps.length-1)closeTutorial();else{tourStep++;void renderTutorial();}};
tutorial.addEventListener('cancel',event=>{event.preventDefault();closeTutorial();});
window.addEventListener('resize',()=>placeTutorial(document.querySelector('.tour-target')));
window.visualViewport?.addEventListener('resize',()=>placeTutorial(document.querySelector('.tour-target')));
updateCount(); drawIdle();
if(KIDS_PLAY){
  audioMuted=!KIDS_PLAY.sound;audioVolume=.20;emulationSpeed=1;
  const play=KIDS_PLAY,home=new URL('kids/',window.TamaKidsRoute.base);
  const shell=mountKidPlayer(play,{host:$('.player-card'),statusTarget:$('#status'),canvas:$('#screen'),
    home,enableSound:()=>resumeAudio({kidsGesture:true}),soundReady:()=>audioContext?.state==='running',getActive:()=>Boolean(core),ready:()=>!launchPending,save:async()=>{
      releaseAllButtons();return saveState(true);
    }});
  syncKidsSound=shell.syncSound;
  show('workspace');shell.show('Opening your Tama…');
  void (async()=>{
    const rom=await permittedKidRom(play.profile,play.id,play.model);
    if(!rom)throw Error('Ask a parent to add this Tama.');
    if(!await openWorkspace(play.model)||!await selectRom(rom,{kidTicket:play}))throw Error('The approved Tama could not be selected.');
    await launchDevice();
  })().catch(error=>shell.show(error.message));
}else{

if (routedModel && !routedDevice) void openWorkspace(routedModel);
if(location.hash==='#my-lab')openLab({push:false});
try {
  if (!routedDevice && !routedModel && location.hash!=='#my-lab' && !localStorage.getItem(TOUR_KEY)) {
    localStorage.setItem(TOUR_KEY, 'seen');
    void renderTutorial();
  }
} catch { if (!routedDevice && !routedModel && location.hash!=='#my-lab') void renderTutorial(); }
}
