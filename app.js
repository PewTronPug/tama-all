import {createParadisePickerOffer} from './social/paradise-picker-context.mjs';
import {createPlayObserver,adultPlayAllowed,bindSocialPrivacyEvents} from './social/play-observer.mjs';
import {prepareRootGameDeparture} from './root-game-departure.mjs';
import {createLocalRowOps,sameLocalRomRow} from './local-db-row-ops.mjs';
import {readParadiseUartDiagnostics} from './companion/devices/paradise-native-boundary.mjs';
import {exportCompanionGameCheckpoint} from './companion/game-checkpoint-export.mjs';
import {prepareLabHandoff} from './companion/lab-handoff.mjs';
import {appendStudioStation} from './companion/devices/meets-on.mjs';
import {createCompanionHook} from './companion/player-hook.mjs';
import {createFramePreview,clearFrame,clearFrames} from './pearl-last-frame.mjs?v=crisp15';
import {localSmartPlayer} from './smart-local/player-rtc.mjs?v=smart-rtc-808247c6-companion-save-resume-1-card-read-1-native-generation-activity-boundary';
import {wireSmartScreen} from './smart-local/touch-zones.mjs';
import {replayT7Normal} from './t7-normal-stage.mjs';
import {t7NormalModel,isT7Full,createNormalT7Core} from './t7-normal-core.mjs';
import {replayParadiseShadow} from './paradise-offline-replay.mjs';
import {openParadiseJournal} from './paradise-resume-storage.mjs';
import {normalColorModel,isNormalColorCheckpoint,createNormalColorCore} from './color-normal-runtime.mjs?v=rtc-r33-immutable-firmware';
import {mainColorReplayBase,mainColorReplayStore} from './color-normal-journal.mjs';
import {restoreAndReplay as resumeNormalColor} from './color-normal-replay.mjs';
import {createFouruClockCore,isFouruClockCheckpoint} from './fouru-clock-core.mjs';
import {storeStarBabySlot,validateStarBabyPacket} from './star-baby-bridge.mjs';
import {initMeetsTabs} from './meets-tabs.mjs';
import {resumeMeetsClock} from './meets-clock-stage.mjs?v=meets-rtc-split-2005';
import {classicClockModel,stageClassicClock} from './classic-clock-stage.mjs';
import {isOfflineRtcPaused,rtcInfo,setOfflineRtcPaused} from './rtc-offline-settings.mjs';
import {resumeFouruClock} from './fouru-clock-stage.mjs';
import {createOfflineClockJournal} from './offline-clock-journal.mjs';
import {writeCheckpoint,importParadiseCheckpoint,reviewNativeCheckpointImport,supportsNativeCheckpointImport,nativeImportBackupPrefix,nativeImportBackupPointer,updateCheckpointMeta,rebaseCheckpointClock,openMeetsShadowReplay,openT7ShadowReplay,restoreMeetsCompanionCheckpoint} from './shared-checkpoint.mjs?v=meets-rtc-split-2005-companion-rollback5-reviewed-import';
import {createCloseCheckpoint} from './close-checkpoint.mjs?v=retry-unconfirmed-1';
import { createPixWorkerCore } from './pix-worker-client.mjs?v=pix-care-double-litter-v57';
import { createPixTouchLatch } from './pix-touch-latch.mjs';
import { findMeetsContent, makeMeetsPicture, meetLabels, meetsImageSize, planMeetsInstall, parseMeetsRecord, readMeetsPack } from './meets-content.mjs';
import { getMeetsAccount, commitMeetsPoints } from './meets-points.mjs';
import { supportedOnEdition } from './star-trail/studio/supported.mjs';
import { initMeetsStudio } from './meets-studio.mjs';
import { takePixRtcWake, takePixStandbyShutter, restoreRetainedPixBoot } from './pix-rtc-wake.mjs?v=pix-home-clock-v51';
import { createPixPhoneCamera } from './pix-phone-camera.mjs?v=pix-public-camera-1';
import { createPixSpeaker } from './pix-audio.mjs';
import { createPixVirtualCamera } from './pix-virtual-camera.mjs?v=pix-album-v52';
import { formatCareAlert, careNotificationTag, newCareAlerts, CARE_LOCAL_PREFIX, CARE_OPT_IN, parseCareRecord, careRecordKey, saveCareRecord, listCareRecords, careNotificationsEnabled, setCareNotificationsEnabled } from './care-alerts.mjs';
import { preparePush, enablePush, schedulePush, cancelPush } from './push-client.mjs';
import {ADULT_DB,kidDbName,permittedKidRom,saveKidPreview} from './kids/kid-store.mjs';
import {mountKidPlayer} from './kids/player.mjs';
import {getLock} from './kids/parent-lock.mjs';
const KIDS_PLAY=window.TamaKidsRoute?.play;
const socialPlay=window.TamaKidsRoute&&!KIDS_PLAY&&!window.TamaKidsRoute.locked&&!window.TamaKidsRoute.redirect?createPlayObserver({permitted:adultPlayAllowed}):null;
bindSocialPrivacyEvents(socialPlay);
document.addEventListener('visibilitychange',()=>{socialPlay?.reset();if(document.hidden)void socialPlay?.flush();});
window.addEventListener('pagehide',()=>{socialPlay?.reset();void socialPlay?.flush();});
const pearlFramePreview=createFramePreview(!KIDS_PLAY&&!window.TamaKidsRoute?.locked);
if(!window.TamaKidsRoute?.redirect&&!KIDS_PLAY&&getLock()?.active){
  document.documentElement.hidden=true;location.replace(new URL('./kids/',location.href));
  throw Error('Kids Mode route redirected.');
}
if(window.TamaKidsRoute?.redirect)throw Error('Kids Mode route redirected.');
if(!KIDS_PLAY)void preparePush();
const $ = (selector) => document.querySelector(selector);
let meetsStudioReady = false;
let meetsTabs;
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
  smart: { id: 13, title: 'Tamagotchi Smart', badge: 'PLAYABLE PREVIEW', desc: 'Play using your own Smart firmware. Touch the four corners of the LCD; use Home to finish name entry. Progress saves in this browser. Smart catches up on time away once it has a full clock checkpoint.', available: !KIDS_PLAY },
  pix: { id: 14, title: 'Tamagotchi Pix', badge: 'SNC7320A · PARTIAL', desc: 'Boot, setup, and the pet room use your own dump. The camera uses a color pattern by default. You can opt in to your phone camera. Boot and button sounds use the emulated speaker. Some graphics and later features are incomplete.' },
  pixparty: { id: 15, title: 'Tamagotchi Pix Party', badge: 'SNC7320A · PARTIAL', desc: 'Some Pix Party features may not work.' },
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
const {all,get,put,putReviewed,del,delReviewed,getSave}=createLocalRowOps(db);
// Return only a timestamp from the active regular-mode Classic slot.
async function companionClassicCheckpoint(){
  const rom=activeRom,which=model;
  const current=()=>!KIDS_PLAY&&(which==='p1'||which==='p2')&&model===which&&activeRom===rom&&rom?.model===which&&!document.getElementById('workspace').hidden;
  if(!current())return null;
  const snapshot=await get('saves',rom.id);
  return current()&&snapshot?.id===rom.id&&snapshot.model===which&&snapshot.romHash===rom.hash&&
    Number.isSafeInteger(snapshot.updated)&&snapshot.updated>0&&snapshot.updated<=8640000000000000?snapshot.updated:null;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const toast = (message) => { const node = $('#toast'); node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 2600); };

let model = 'paradise', activeRom = null, core = null, running = false, raf = 0, last = 0, autoSave = 0;
const syncCompanionHook = createCompanionHook(document.getElementById('companionWorkspace'));
const refreshCompanion = () => syncCompanionHook({
 device:model,romId:activeRom?.id,visible:!document.getElementById('workspace').hidden,profileRestricted:Boolean(KIDS_PLAY),
 openNativeLab:openLabFromParadise,
 useMeetsPoints:companionMeetsPoints,
 readMeetsPoints:companionMeetsBalance,
 readClassicCheckpoint:companionClassicCheckpoint,
 saveSmartBeforeCard:companionSmartCheckpoint,
 readSmartCardDiagnostics:companionSmartCardDiagnostics,
 readParadiseDiagnostics:companionParadiseDiagnostics,
 exportGameCheckpoint:companionGameCheckpoint,
 openMeetsView:view=>{if(model==='on'&&!KIDS_PLAY&&!$('#meetsStudio').hidden)meetsTabs?.pick(view,{focus:true,scroll:true});}
});
const fouruSessions = new WeakMap();
const normalColorSessions = new WeakMap();
const paradiseSessions = new WeakMap();
const classicSessions = new WeakMap();
const meetsSessions = new WeakMap();
const t7NormalSessions = new WeakMap();
const durableModel = model => model === 'fouru' || model === 'paradise' || model === 'on' || classicClockModel(model) || normalColorModel(model) || t7NormalModel(model);
let smartSession=null,smartPlaying=false;
async function companionSmartCheckpoint(){
  const selected=smartSession,rom=activeRom;
  const owns=()=>!KIDS_PLAY&&model==='smart'&&rom?.model==='smart'&&activeRom===rom&&
    selected&&smartSession===selected&&!launchPending&&!$('#workspace').hidden;
  if(!owns())throw Error('Launch your selected Smart game first.');
  if(smartPlaying)throw Error('Pause your Smart before saving from the card manager.');
  await selected.saveGame();
  if(!owns())throw Error('The Smart game changed. No save confirmation is available here.');
}
async function companionSmartCardDiagnostics(){
  const selected=smartSession,rom=activeRom;
  const current=()=>!KIDS_PLAY&&model==='smart'&&rom?.model==='smart'&&activeRom===rom&&selected&&smartSession===selected&&
    !smartPlaying&&!launchPending&&!rtcChangePending&&!$('#workspace').hidden;
  if(!current())throw Error('Launch and pause the selected Smart game first.');
  const diagnostic=await selected.cardDiagnostics();
  if(!current()||!diagnostic||diagnostic.replacementAllowed!==false||diagnostic.cardBusVerified!==false)throw Error('Smart session changed. No card diagnostic available.');
  return {...diagnostic,stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',firmwareSha256:rom.hash,checkedAt:new Date().toISOString(),transferLocksGranted:0};
}
function companionParadiseDiagnostics(){
  const selected=core,rom=activeRom;
  if(KIDS_PLAY||model!=='paradise'||rom?.model!=='paradise'||!selected||
    !paradiseSessions.has(selected)||launchPending||rtcChangePending||labNavigationPending||
    paradiseLongController||protectCheckpoint||recoveryPreview||$('#workspace').hidden)
    throw Error('Launch the selected Paradise game and finish any catch-up first.');
  // Native getters only; this does not step, pause, drain UART or save the game.
  return {...readParadiseUartDiagnostics(selected,{model:'paradise'}),stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',transferLocksGranted:0};
}
function companionGameCheckpoint(){
  const rom=activeRom,which=model;
  return exportCompanionGameCheckpoint({rom,which,
    isCurrent:()=>!KIDS_PLAY&&!launchPending&&activeRom===rom&&model===which&&!$('#workspace').hidden,
    load:id=>get('saves',id),isFull:t7NormalModel(which)?isT7Full:which==='fouru'?isFouruClockCheckpoint:isNormalColorCheckpoint,
    deliver:(state,name)=>download(new Blob([state],{type:'application/octet-stream'}),name)});
}
const smartPointers=new Map(),smartHome=new Set();
let smartSpeed=1;
let launchPending = false, protectCheckpoint = false, recoveryPreview = false, paradisePickerOffer=null, paradisePickerReceiptOwner=null, paradisePickerReceiptTimer=null, paradisePickerPausedOwner=null;
let pixCamera = null, pixSpeaker = null, phoneCamera = null, pixRomBytes = null, pixTouchLatch = null;
let buttonMask = 0, touchButtonMask = 0, wasm = null, wasmPromise = null, audioContext = null, lastAudio = 0, frameImage = null;
const SPEED_KEY = 'tama-all-emulation-speed';
let emulationSpeed = 1;
try { emulationSpeed = Math.max(1, Math.min(10, Math.round(Number(localStorage.getItem(SPEED_KEY)) || 1))); } catch {}
$('#speed').value = String(emulationSpeed);
$('#speedValue').textContent = `${emulationSpeed}×`;
$('#speed').addEventListener('input', event => {
  emulationSpeed = Math.max(1, Math.min(10, Number(event.target.value) || 1));
  $('#speedValue').textContent = `${emulationSpeed}×`;
  core?.setActive?.(running&&!document.hidden,emulationSpeed);
  last = performance.now();
  core?.setActive?.(running && !document.hidden, emulationSpeed);
  try { localStorage.setItem(SPEED_KEY, String(emulationSpeed)); } catch {}
});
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
  if(which!=='workspace')meetsTabs?.clear();
  $('#home').hidden = which !== 'home'; $('#workspace').hidden = which !== 'workspace'; $('#library').hidden = which !== 'library';
  refreshCompanion();
  $('#labWorkspace').hidden = which !== 'lab';
  $('#libraryButton').disabled = which === 'lab';
  renderParadiseFriendPicker();
}
let labFrame = null, labExitTimer = null, labRomWasLoaded = false, labReturn = null;
const LAB_ROM_SESSION_KEY = 'tama-all-mylab-rom-loaded-this-session';
try { labRomWasLoaded = sessionStorage.getItem(LAB_ROM_SESSION_KEY) === 'yes'; } catch {}
function renderLabRomStatus() {
  const badge = $('#myLabRomStatus');
  badge.textContent = labRomWasLoaded ? 'ROM loaded' : 'No ROM loaded';
  badge.title = labRomWasLoaded ? 'Loaded in this tab. Choose the same ROM file when reopening My Lab.' : '';
}
renderLabRomStatus();
async function openLab({save=true, returnTo=null}={}) {
  if(labFrame||(labNavigationPending&&save)||rootDeparturePending)return;
  if(save&&(core||smartSession)){if(!await leaveRootGame())return;}
  else stop({save:false});
  if(labFrame)return;
  const frame=document.createElement('iframe');
  frame.title='My Lab emulator';
  frame.src='./my-lab/native/?embedded=1';
  labReturn=returnTo;
  labFrame=frame;
  $('#labBack').textContent=returnTo ? '← Back to Paradise' : '← All devices';
  $('#labMount').replaceChildren(frame);
  show('lab');
  $('#labStatus').textContent='';
  if(location.hash!=='#my-lab')history.pushState(null,'','#my-lab');
  $('#labWorkspaceTitle').focus({preventScroll:true});
  window.scrollTo(0,0);
}
let labNavigationPending = false;
async function openLabFromParadise() {
  if (model !== 'paradise' || $('#workspace').hidden || labNavigationPending || rootDeparturePending) return;
  if (launchPending || rtcChangePending || paradiseLongController || protectCheckpoint || recoveryPreview) {
    toast('Finish opening or recovering Paradise before switching to My Lab.');
    return;
  }
  const session=core, rom=activeRom, scrollTop=window.scrollY;
  labNavigationPending=true;renderRtcInfo();
  try {
    const current=()=>core===session && activeRom===rom && model==='paradise' && !$('#workspace').hidden;
    const result=await prepareLabHandoff({hasCore:!!session,hasRom:!!rom,current,
      suspend:()=>{
        const wasRunning=running;
        running=false; cancelAnimationFrame(raf); releaseAllButtons();
        stopParadiseVoices(); stopLegacyToneForParadise();
        updateStatus('SAVING FOR MY LAB');
        return ()=>{
          if(!wasRunning){updateStatus('PAUSED');return;}
          running=true;last=performance.now();raf=requestAnimationFrame(loop);
          updateStatus('EMULATOR RUNNING',true);
        };
      },
      save:()=>saveState(false)
    });
    if(result==='blocked')toast('Paradise did not confirm a save. My Lab was not opened.');
    if(result==='ready'&&current())openLab({save:false,returnTo:{romId:rom?.id ?? null,scrollTop}});
  } catch {
    toast('Paradise could not save. My Lab was not opened.');
  } finally { labNavigationPending=false;renderRtcInfo(); }
}
function requestLabExit() {
  if (!labFrame || labExitTimer) return;
  $('#labStatus').textContent='Checking save…';
  $('#labBack').disabled=true;
  labExitTimer=setTimeout(()=>{
    labExitTimer=null; $('#labBack').disabled=false;
    $('#labStatus').textContent='Try Save & leave in My Lab.';
  },3500);
  labFrame.contentWindow?.postMessage({type:'tama-lab-request-exit'},location.origin);
}
$('#myLabTile').addEventListener('click', event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();openLab();
});
$('#labBack').onclick=requestLabExit;
window.addEventListener('message', event=>{
  if (event.origin!==location.origin||!labFrame||event.source!==labFrame.contentWindow)return;
  if (event.data?.type==='tama-lab-rom-loaded') {
    labRomWasLoaded=true;
    try { sessionStorage.setItem(LAB_ROM_SESSION_KEY,'yes'); } catch {}
    renderLabRomStatus();
    return;
  }
  if(event.data?.type==='tama-lab-fullscreen'&&typeof event.data.active==='boolean'){if(!KIDS_PLAY&&!getLock()?.active)document.documentElement.classList.toggle('lab-immersive',event.data.active);return;}
  if(event.data?.type!=='tama-lab-exit-result')return;
  clearTimeout(labExitTimer);labExitTimer=null;$('#labBack').disabled=false;
  if(event.data.ok!==true){$('#labStatus').textContent='Save not confirmed. My Lab is still open.';return;}
  document.documentElement.classList.remove('lab-immersive');$('#labMount').replaceChildren();labFrame=null;
  if (location.hash==='#my-lab')history.replaceState(null,'',location.pathname+location.search);
  const returnTo=labReturn;
  labReturn=null;
  // Keep the selected slot; reopening it through the shelf can pick a default.
  if(returnTo && model==='paradise' && (activeRom?.id ?? null)===returnTo.romId){
    show('workspace');
    drawIdle();
    ($('#companionWorkspace summary') || $('#launch')).focus({preventScroll:true});
    window.scrollTo(0,returnTo.scrollTop);
    return;
  }
  show('home');void refreshShelf();$('#myLabTile').focus({preventScroll:true});
});
window.addEventListener('popstate',()=>{
  if (location.hash==='#my-lab') openLab();
  else if(labFrame) requestLabExit();
});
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
function canOpenParadiseFriendPicker(paused=false){
  return Boolean(socialPlay&&adultPlayAllowed()&&core&&activeRom?.model==='paradise'&&model==='paradise'&&(paused?!running:running)&&
    !$('#workspace').hidden&&$('#loadingOverlay').hidden&&!launchPending&&!protectCheckpoint&&!recoveryPreview&&
    !labNavigationPending&&!rootDeparturePending&&!rtcChangePending&&!paradiseLongController&&!labFrame);
}
function cancelParadisePickerOffer(){paradisePickerOffer?.close();paradisePickerOffer=null;}
function clearParadisePickerReceipt(){clearTimeout(paradisePickerReceiptTimer);paradisePickerReceiptTimer=null;paradisePickerReceiptOwner=null;const note=$('#friendsPlaydateReceipt');if(note){note.hidden=true;note.textContent='';}}
function renderParadiseFriendPicker(){
  const button=$('#friendsPlaydate'),pauseButton=$('#friendsPausePlaydate'),ready=canOpenParadiseFriendPicker();
  if(button)button.hidden=!ready;
  if(pauseButton)pauseButton.hidden=!ready;
  const paused=Boolean(paradisePickerPausedOwner?.());
  if(!paused)paradisePickerPausedOwner=null;
  if(!ready&&!paused)cancelParadisePickerOffer();
  if((!ready&&!paused)||(paradisePickerReceiptOwner&&!paradisePickerReceiptOwner()))clearParadisePickerReceipt();
}
function updateStatus(text, isRunning = false) {
  renderParadiseFriendPicker();
  $('#status').innerHTML = `<i></i> ${esc(text)}`; $('#status').classList.toggle('running', isRunning);
  const play=$('#play'), pause=$('#pause');
  const active=document.activeElement;
  play.hidden=!(core||smartSession)||isRunning; pause.hidden=!(core||smartSession)||!isRunning;
  $('#workspace').classList.toggle('session-ready',Boolean(core||smartSession));
  $('#workspace').classList.toggle('smart-session',Boolean(smartSession));
  $('#smartSpeed').hidden=$('#smartHome').hidden=!smartSession;
  if(active===play&&play.hidden&&!pause.hidden)pause.focus({preventScroll:true});
  if(active===pause&&pause.hidden&&!play.hidden)play.focus({preventScroll:true});
}
function stop({ save = true } = {}) {
  socialPlay?.reset();void socialPlay?.flush();
  pearlFramePreview.leave();
  if(smartSession){setSmartFullscreen(false);smartSession.close();smartSession=null;smartPlaying=false;}
  running = false; cancelAnimationFrame(raf); clearInterval(autoSave);
  releaseAllButtons(); clearPixTouch(); core?.setActive?.(false,emulationSpeed);
  stopParadiseVoices();
  stopLegacyToneForParadise();
  if (save && core && activeRom) saveState(false).catch(() => {});
  pixSpeaker?.stop(); pixSpeaker = null;
  phoneCamera?.stop(); phoneCamera = null;
  $('#pixUseCamera').disabled = true;
  pixCamera?.close(); pixCamera = null; pixRomBytes = null; pixTouchLatch = null;
  core?.free(); core = null; frameImage = null; previousWorkerFrame = null; protectCheckpoint = false; recoveryPreview = false;
  for (const field of ['pc', 'cycles', 'rtcSeconds', 'deepSleep', 'pixRtcWakes', 'pixWorker']) delete $('#status').dataset[field];
  updateStatus('DEVICE READY');
  renderRtcInfo();
}
let rtcChangePending=false, paradiseResumeChoice=null, paradiseLongController=null;
let rootDeparturePending=false;
async function leaveRootGame(){
  if(rootDeparturePending||labNavigationPending||companionPointsOwner||launchPending||rtcChangePending){
    toast('Wait for the current game action to finish.');return false;
  }
  const session=core,smart=smartSession,rom=activeRom,which=model;
  const identity=rom&&{id:rom.id,hash:rom.hash,model:rom.model};
  const current=()=>core===session&&smartSession===smart&&activeRom===rom&&model===which&&
    (!identity||rom.id===identity.id&&rom.hash===identity.hash&&rom.model===identity.model);
  rootDeparturePending=true;renderRtcInfo();
  try{
    const ok=await prepareRootGameDeparture({session:smart||session,protectedCheckpoint:!smart&&(protectCheckpoint||recoveryPreview),
      current,kidMode:Boolean(KIDS_PLAY),legacyPix:which==='pix'&&!durableModel(which),
      pause:()=>{
        releaseAllButtons();clearPixTouch();
        if(smart){smartPlaying=false;smart.pause();updateStatus('SMART PAUSED');return;}
        running=false;phoneCamera?.stop();phoneControl.disabled=true;pixSpeaker?.stop();
        session?.setActive?.(false,emulationSpeed);session?.takeAudio?.();cancelAnimationFrame(raf);
        stopParadiseVoices();stopLegacyToneForParadise();updateStatus('PAUSED');
      },
      save:async()=>{
        if(smart){await smart.saveGame();return true;}
        return saveState(false);
      },
      dispose:()=>stop({save:false})});
    if(!ok)toast('Game checkpoint was not confirmed. Reopen or retry before leaving.');
    return ok;
  }catch(error){toast(error.message||String(error));return false;}
  finally{rootDeparturePending=false;renderRtcInfo();}
}
function renderRtcInfo(){
  renderParadiseFriendPicker();
  const info=rtcInfo(model);
  $('#rtcInfoText').textContent=info.text;
  $('#rtcPauseRow').hidden=!info.available;
  const paused=isOfflineRtcPaused(model,activeRom?.id);
  const hasSelection=activeRom?.model===model;
  if(model==='smart')$('#clock').textContent=paused?'RTC · PAUSED WHILE CLOSED':hasSelection?'RTC · CATCH-UP ON':'RTC · AVAILABLE';
  const rtcSession=model==='smart'?smartSession:core;
  const editable=info.available&&hasSelection&&(rtcSession||!paused)&&!launchPending&&!rtcChangePending&&!labNavigationPending&&!rootDeparturePending;
  $('#rtcPause').disabled=!editable;
  $('#rtcPause').checked=paused;
  $('#rtcPauseHint').hidden=Boolean(rtcSession);
  $('#rtcPauseHint').textContent=!hasSelection?'Select a game to use this setting.':paused
    ?'Launch this game paused before you can turn catch-up back on.'
    :'You can pause time away before launching. The next launch uses the saved game without catching up.';
}
$('#rtcPause').addEventListener('change',async event=>{
  const rom=activeRom,which=model,paused=event.target.checked;
  const session=which==='smart'?smartSession:core;
  if(rom?.model!==which||launchPending||rtcChangePending||labNavigationPending||rootDeparturePending||(!session&&!paused)){renderRtcInfo();return;}
  rtcChangePending=true;renderRtcInfo();
  $('#rtcPauseNotice').hidden=true;
  try{
    // Make the switch durable only once this live session has saved against its
    // latest row. The old closed gap can never be credited by unpausing early.
    if(session){
      const saved=await (which==='smart'?session.saveGame():saveState(false));
      if(!saved||(which==='smart'?smartSession:core)!==session||model!==which||activeRom?.id!==rom.id)
        throw Error('Open this saved game again before changing its RTC setting.');
    }
    if(!setOfflineRtcPaused(which,rom.id,paused))throw Error('The setting could not be saved in this browser.');
  }catch(error){
    $('#rtcPauseNotice').textContent=error.message||String(error);
    $('#rtcPauseNotice').hidden=false;
  }finally{rtcChangePending=false;renderRtcInfo();}
});
window.addEventListener('storage',event=>{
  if(event.key?.startsWith('tama-all:pause-offline-rtc:'))renderRtcInfo();
  if(event.key==='tama-all:kids-lock:v1'){
    let denied=false;try{denied=event.newValue!==null&&JSON.parse(event.newValue)?.active!==false;}catch{denied=true;}
    if(denied)cancelParadisePickerOffer();renderParadiseFriendPicker();
  }
});
async function openWorkspace(nextModel) {
  if(!await leaveRootGame())return false;
  $('#workspace').dataset.controlTheme=nextModel;
  if(nextModel==='pixparty'||(!KIDS_PLAY&&nextModel==='pix')){location.assign('./tests/pix/?model='+nextModel);return true;}
  if (nextModel === 'paradise' && model !== 'paradise') stopLegacyToneForParadise();
  model = nextModel; if (activeRom?.model !== model) activeRom = null;
  $('#paradiseSkip').hidden=true;$('#paradiseLong').hidden=true;paradiseResumeChoice=null;
  $('#rtcInfo').open=false;
  $('#rtcPauseNotice').hidden=true;
  renderRtcInfo();
  const spec = MODELS[model]; $('#modelEyebrow').textContent = `DEVICE ${String(spec.id + 1).padStart(2, '0')} / LOCAL WORKSPACE`;
  $('#pixShutter').hidden = model !== 'pix';
  $('#pixCameraPanel').hidden = model !== 'pix';
  $('#recoverPix').hidden = model !== 'pix';
  $('#reset').textContent = isPix(model) ? 'Boot fresh' : 'Reload checkpoint';
  $('#reset').title = isPix(model) ? 'Start from the ROM without loading or overwriting your checkpoint' : '';
  $('#addRom').textContent = 'Add ROM';
  $('#playerKeyboardHint').textContent = model === 'paradise' ? 'Keyboard: A, S, D · Wheel: ↑, ↓, Enter' : model === 'pix' ? 'Keyboard: A, S, D · Shutter: Space' : 'Keyboard: A, S, D';
  $('#modelTitle').textContent = spec.title; $('#modelDescription').textContent = spec.desc; $('#modelBadge').textContent = spec.badge;
  updateStatus(spec.available === false ? 'EMULATOR CORE UNAVAILABLE' : 'DEVICE READY');
  $('#launch').textContent = spec.available === false ? 'Emulator core unavailable' : 'Launch device';
  for (const id of ['play','pause','reset','saveNow','exportSave','importSave','saveMeta','muteAudio','volume','speed']) $(`#${id}`).disabled = spec.available === false;
  document.querySelectorAll('[data-key]').forEach((button) => { button.disabled = spec.available === false; });
  if(model==='smart')for(const id of ['reset','saveNow','exportSave','importSave','saveMeta','speed']) $(`#${id}`).disabled=true;
  $('#keysPanel').hidden = model !== 'paradise';
  $('#exportNativeImportOriginal').hidden=Boolean(KIDS_PLAY)||!supportsNativeCheckpointImport(model);
  $('#exportColorOriginal').hidden=!normalColorModel(model);
  $('#exportParadiseOriginal').hidden=model!=='paradise';
  $('#deviceActions').hidden = !['paradise','pix','on'].includes(model) && !classicClockModel(model);
  $('#classicSkip').hidden=true;
  $('#pixCurrent').hidden = model !== 'pix';
  $('#meetsStudio').hidden = model !== 'on';
  $('#meetsSkipClock').hidden=true;
  if(model!=='on')meetsTabs?.clear();
  $('#meetsPointsStatus').textContent = '';
  $('#meetsContentStatus').textContent = '';
  if (model === 'on' && !meetsStudioReady) { initMeetsStudio($('#meetsStudio')); meetsTabs=initMeetsTabs($('#meetsStudio'),{keepBaby:keepStarBaby}); appendStudioStation($('#meetsStudio')); meetsStudioReady = true; }
  $('#paradiseWheel').hidden = model !== 'paradise';
  $('#editorNote').textContent = spec.available === false ? 'Save editing and audio require a compatible emulator core.' : model === 'paradise'
    ? 'No Paradise game RAM/flash fields are mapped yet; these are local notes only.'
    : `No game RAM/flash fields are mapped for ${spec.title}; these are local notes only.`;
  show('workspace'); await refreshRoms(); await refreshKey(); drawIdle();return true;
}
document.querySelectorAll('.device[data-model]').forEach((button) => button.addEventListener('click', () => openWorkspace(button.dataset.model)));
// Pearl's shelf hands the selection to the same launch path used by the
// workspace. Resolve the actual local row, not display text or a UI timeout.
window.addEventListener('tama:pearl-open', event => {
  const { device, play } = event.detail ?? {};
  if (KIDS_PLAY || !Object.hasOwn(MODELS, device)) return;
  event.preventDefault();
  if (play) void resumeAudio();
  void (async () => {
    if(!await openWorkspace(device))return;
    if (!play || model !== device || $('#workspace').hidden) return;
    const rows = (await all('roms')).filter(row => row.model === device);
    if (rows.length !== 1 || model !== device || $('#workspace').hidden) return;
    if(!await selectRom(rows[0]))return;
    if (model === device && !$('#workspace').hidden && activeRom?.id === rows[0].id && !$('#launch').disabled) {
      await launchDevice();
    }
  })().catch(error => { updateStatus('DEVICE COULD NOT OPEN'); toast(error.message || String(error)); });
});

$('#backHome').onclick = async () => {
  if(!await leaveRootGame())return;
  show('home'); void refreshShelf();
};
$('#libraryButton').onclick = async () => {
  const rom=activeRom,which=model,session=core,smart=smartSession;
  if(labNavigationPending||labFrame||rootDeparturePending)return;
  await refreshLibrary();
  if(rom!==activeRom||which!==model||session!==core||smart!==smartSession||labFrame)return;
  if(await leaveRootGame())show('library');
};
$('#libraryBack').onclick = () => show('home');
$('#brandHome').onclick = event => { event.preventDefault(); if (labFrame) requestLabExit(); else if ($('#home').hidden) $('#backHome').click(); };
const helpMenu = $('#headerHelp');
document.addEventListener('click', event => { if (!helpMenu.contains(event.target)) helpMenu.open=false; });
document.addEventListener('keydown', event => {
  if (event.key==='Escape'&&helpMenu.open&&!$('#tutorial').open) {
    helpMenu.open=false; helpMenu.querySelector('summary').focus();
  }
});

async function keepStarBaby(payload,stillOpen) {
  const selectedId=activeRom?.id,selectedHash=activeRom?.hash;
  const owns=()=>model==='on'&&!KIDS_PLAY&&!document.hidden&&!$('#workspace').hidden&&
    !$('#meetsTrialPanel').hidden&&activeRom?.id===selectedId&&activeRom?.hash===selectedHash&&stillOpen();
  const guard=()=>{if(!owns())throw Error('The Star Trail was closed or the game selection changed. Nothing was imported.');};
  guard();
  // The event supplies a disposable buffer. Own it before an async ROM lookup.
  const p=validateStarBabyPacket(payload,{takeOwnership:true});
  const rows=await all('roms');
  guard();
  const rom=rows.find(r=>r.model==='on'&&r.hash===p.romHash&&r.id==='on:'+p.romHash)
    ??rows.find(r=>r.model==='on'&&r.hash===p.romHash);
  if(!rom)throw Error('Add the same firmware to the main Meets / On workspace, then try again.');
  const state=await new Promise((resolve,reject)=>{
    const w=new Worker(new URL('./star-baby-verify-worker.mjs',import.meta.url),{type:'module'});
    const finish=()=>{clearTimeout(timer);w.terminate();};
    const fail=msg=>{finish();reject(Error(msg));};
    const timer=setTimeout(()=>fail('The separate emulator did not finish checking the baby. Nothing was imported.'),15000);
    w.onerror=()=>fail('Could not start the separate verifier. Nothing was imported.');
    w.onmessage=({data})=>{
      if(data?.ok!==true||!(data.state instanceof ArrayBuffer))return fail(data?.message??'The baby could not be checked.');
      finish();resolve(data.state);
    };
    try{
      // Keep the isolated verifier and persist the same selected local ROM.
      const bytes=rom.rom.slice(0);
      w.postMessage({rom:bytes,romHash:p.romHash,lcdHash:p.lcdHash,state:p.state,gen:p.gen},[bytes,p.state]);
    }catch{fail('Could not send the baby to the separate verifier. Nothing was imported.');}
  });
  guard();
  const database=await db;
  guard();
  const row=await storeStarBabySlot(database,{rom,state,isCurrent:owns,takeOwnership:true});
  void updateCount();
  if(owns())await refreshRoms();
  return row.name;
}
async function refreshRoms() {
  if(KIDS_PLAY)return;
  const listedModel=model;
  const rows = (await all('roms')).filter((row) => row.model === listedModel);
  if(model!==listedModel)return;
  $('#romList').innerHTML = rows.length ? rows.map((row) => `<div class="rom-row"><span>${esc(row.name)}<small>${(row.bytes / 1048576).toFixed(2)} MB · ${row.hash.slice(0, 12)}</small></span><span><button data-select="${esc(row.id)}">SELECT</button> <button data-delete="${esc(row.id)}" aria-label="Remove ROM">×</button></span></div>`).join('') : '';
  $('#romList').querySelectorAll('[data-select]').forEach((button) => button.onclick = async () => {try{await selectRom(await get('roms', button.dataset.select));}catch(error){toast(error.message);}});
  $('#romList').querySelectorAll('[data-delete]').forEach((button) => button.onclick = async () => {
    try{
      const id=button.dataset.delete,listed=rows.find(row=>row.id===id),selected=activeRom;
      let session=core,smart=smartSession;
      const canRemove=()=>!KIDS_PLAY&&!window.TamaKidsRoute?.locked&&!window.TamaKidsRoute?.redirect&&
        !$('#workspace').hidden&&model===listedModel&&activeRom===selected&&
        core===session&&smartSession===smart&&!rootDeparturePending&&!labNavigationPending&&!companionPointsOwner&&
        !launchPending&&!rtcChangePending;
      const sameRow=row=>sameLocalRomRow(row,listed,listedModel);
      if(!listed||!canRemove())return;
      const row=await get('roms',id);
      if(!canRemove()||!sameRow(row))throw Error('The ROM or selected game changed; nothing was removed.');
      const removingActive=selected?.id===row.id;
      if(removingActive){
        if(!sameRow(selected))throw Error('The selected ROM changed; nothing was removed.');
        if(session||smart){
          if(!await leaveRootGame())return;
          session=null;smart=null;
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
  renderActive();
}
async function selectRom(row) {
  if(!row||row.model!==model||labNavigationPending||companionPointsOwner||rootDeparturePending||launchPending||rtcChangePending)return false;
  const which=model;
  if((core||smartSession)&&(activeRom?.id!==row.id||activeRom?.hash!==row.hash||activeRom?.model!==row.model)){
    if(!await leaveRootGame()||model!==which)return false;
  }
  $('#classicSkip').hidden=true;$('#meetsSkipClock').hidden=true;
  $('#paradiseSkip').hidden=true;$('#paradiseLong').hidden=true;paradiseResumeChoice=null;
  activeRom=row;renderActive();$('#launch').disabled=MODELS[model].available===false;void refreshKey();return true;
}
function renderActive() {
  refreshCompanion();renderCareAlerts();
  renderRtcInfo();
  $('#activeRom').textContent = activeRom ? `SELECTED · ${activeRom.name} · ${(activeRom.bytes / 1048576).toFixed(2)} MB${MODELS[model].available === false ? ' · ROM stored; emulator core unavailable' : ''}` : ($('#romList').childElementCount?'Select a ROM from the list.':'Add your game ROM to begin.');
}
$('#addRom').onclick = () => $('#romFile').click();
$('#romFile').onchange = async (event) => {
  const file = event.target.files[0]; if (!file) return;
  try {
    setLoading('Importing firmware', `${file.name} · reading locally`, null);
    const importing=model,previous=activeRom,previousCore=core,previousSmart=smartSession;
    const current=()=>importing===model&&activeRom===previous&&core===previousCore&&smartSession===previousSmart&&!rootDeparturePending&&!launchPending&&!$('#workspace').hidden;
    if(!current())throw Error('Finish the current game action before importing firmware.');
    if(importing==='smart'&&file.size!==16*1024*1024)throw Error('Smart needs a local 16 MiB firmware image');
    const bytes = await file.arrayBuffer();
    let hash;
    if(importing==='smart')hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
    else {await loadWasm();hash=hex(wasm.rom_sha256(new Uint8Array(bytes)));}
    if(!current())throw Error('Device selection changed; choose the file again');
    const row = { id: `${importing}:${hash}`, model:importing, name:file.name,bytes:file.size,hash,rom:bytes,added:Date.now() };
    await put('roms',row,{isCurrent:current});
    const selected=current()&&await selectRom(row);
    await refreshRoms();await refreshKey();await updateCount();
    toast(selected?'ROM stored in this browser profile':'ROM stored, but the previous game was kept selected.');
  } catch (error) { toast(`ROM import failed: ${error.message}`); }
  finally { hideLoading(); event.target.value = ''; }
};

let keyReview=null,keyReviewGeneration=0;
function selectedKeyScope() {
  const selected=activeRom, id=selected?.id, hash=selected?.hash, name=selected?.name;
  const current=()=>model==='paradise'&&selected?.model==='paradise'&&typeof id==='string'&&Boolean(id)&&
    typeof hash==='string'&&Boolean(hash)&&activeRom===selected&&selected.id===id&&selected.hash===hash&&
    selected.name===name&&!$('#workspace').hidden;
  return {current,hash,name};
}
function sameKeyRecord(stored,before){
  return stored===before||Boolean(stored&&before&&
    ['id','romName','hex','romHash','updated','recovered'].every(field=>stored[field]===before[field]));
}
async function refreshKey() {
  const generation=++keyReviewGeneration;
  keyReview=null;
  $('#keyInput').value='';
  for(const id of ['keyInput','saveKey','keyFile','exportKey'])$(`#${id}`).disabled=true;
  $('#exportKey').hidden=true;
  $('#keyStatus').classList.toggle('ready',false);
  const scope=selectedKeyScope(),current=()=>keyReviewGeneration===generation&&scope.current();
  $('#keyStatus').textContent=current()?'CHECKING LOCAL PAIRING…':'SELECT A PARADISE ROM';
  if(!current())return;
  let record;
  try{record=await get('keys',scope.hash);}
  catch{if(current())$('#keyStatus').textContent='LOCAL PAIRING COULD NOT BE READ';return;}
  if(!current())return;
  keyReview={...scope,current,before:record};
  $('#keyStatus').textContent = record ? `PAIRED · 0x${record.hex} · ${record.romName}` : 'NO KEY PAIRED · automatic recovery runs at launch';
  $('#keyStatus').classList.toggle('ready', !!record); $('#keyInput').value = record ? `0x${record.hex}` : '';
  for(const id of ['keyInput','saveKey','keyFile'])$(`#${id}`).disabled=false;
  $('#exportKey').hidden = $('#exportKey').disabled = !record;
}
function reviewedKeySelection() {
  const scope=keyReview;
  if (!scope?.current()) throw Error('The selected game changed or its pairing record is still loading; nothing was written.');
  return scope;
}
async function pairKey(value, scope) {
  if(!scope.current())throw Error('The selected game changed; nothing was written.');
  const match = value.trim().match(/^(?:0x)?([0-9a-fA-F]{1,8})$/);
  if (!match) throw Error('Enter a 32-bit hexadecimal key (up to 8 hex digits)');
  const record = { id: scope.hash, romName: scope.name, hex: match[1].toUpperCase().padStart(8, '0'), romHash: scope.hash, updated: Date.now() };
  if(!await putReviewed('keys',record,stored=>sameKeyRecord(stored,scope.before),{isCurrent:scope.current}))
    throw Error('The pairing record changed; review it and try again.');
  if(scope.current()){
    toast('Key paired with this ROM');
    await refreshKey();
  }
}
$('#saveKey').onclick = async () => {
  const value=$('#keyInput').value;
  try { await pairKey(value,reviewedKeySelection()); }
  catch(error){ toast(error.message); }
};
$('#keyFile').onchange = async (event) => {
  try {
    const file = event.target.files[0]; if (!file) return;
    const scope=reviewedKeySelection();
    if (file.size === 4) { const bytes = new Uint8Array(await file.arrayBuffer()); await pairKey(`0x${new DataView(bytes.buffer).getUint32(0, true).toString(16)}`,scope); }
    else await pairKey(await file.text(),scope);
  } catch (error) { toast(error.message); }
  finally { event.target.value = ''; }
};
$('#exportKey').onclick = async () => {
  const scope=keyReview;
  if(!scope?.before||!scope.current())return;
  const key=await get('keys',scope.hash);
  if(!key||!scope.current()||!sameKeyRecord(key,scope.before))return;
  download(new Blob([`0x${key.hex}\n`], { type: 'text/plain' }), `${scope.name}.key`);
};

async function loadWasm() {
  if (wasm) return wasm;
  if (!wasmPromise) wasmPromise = (async () => {
    const url = new URL('./pkg/pocketpet_wasm.js?build=pix-care-double-litter-v57', import.meta.url);
    const wasmUrl = new URL('./pkg/pocketpet_wasm_bg.wasm?build=pix-home-clock-v51', import.meta.url);
    const { default: initialize } = await import(url); await initialize({ module_or_path: wasmUrl }); return import(url);
  })();
  wasm = await wasmPromise; return wasm;
}
const nextTurn = () => new Promise((resolve) => setTimeout(resolve, 0));
function reportParadiseScan(progress) {
  setLoading('Recovering Paradise device key', `Checking key candidates · ${Math.floor(progress * 4294967296).toLocaleString()} tried`, progress);
}
async function scanParadiseOnPage(bytes) {
  const scanner = new wasm.BrowserCore();
  let result = -1;
  try {
    if (!scanner.keyscan_start(bytes)) throw Error('This image has no recoverable encrypted Paradise load table. Pair a key manually if the dump is encrypted.');
    while (result === -1) {
      const deadline = performance.now() + 8;
      do {
        result = scanner.keyscan_step(65536);
      } while (result === -1 && performance.now() < deadline);
      const progress = scanner.keyscan_progress();
      setLoading('Recovering Paradise device key', `Checking key candidates · ${Math.floor(progress * 4294967296).toLocaleString()} tried`, progress);
      if (result === -1) await nextTurn();
    }
  } finally {
    scanner.free();
  }
  return result;
}
function scanParadiseInWorker(bytes) {
  if (typeof Worker !== 'function') return Promise.resolve(null);
  return new Promise(resolve => {
    let worker;
    const finish = result => { worker?.terminate(); resolve(result); };
    try {
      worker = new Worker(new URL('./paradise-scan-worker.mjs', import.meta.url), {type:'module'});
      worker.onerror = () => finish(null);
      worker.onmessageerror = () => finish(null);
      worker.onmessage = ({data}) => {
        if (data.type === 'progress') reportParadiseScan(data.value);
        else if (data.type === 'done') finish(data.result);
        else if (data.type === 'unsupported') finish(false);
        else finish(null);
      };
      worker.postMessage(bytes);
    } catch { finish(null); }
  });
}
async function recoverParadiseKey(bytes, rom) {
  setLoading('Recovering Paradise device key', 'Searching locally. Keep Safari open until recovery finishes.', 0);
  const backgroundResult = await scanParadiseInWorker(bytes);
  if (backgroundResult === false) throw Error('This image has no recoverable encrypted Paradise load table. Pair a key manually if the dump is encrypted.');
  const result = backgroundResult ?? await scanParadiseOnPage(bytes);
  if (result < 0) throw Error('Key recovery finished without a match. Enter the key manually or import a .key file.');
  const hexKey = Math.trunc(result).toString(16).toUpperCase().padStart(8, '0');
  await put('keys', { id: rom.hash, romName: rom.name, hex: hexKey, romHash: rom.hash, updated: Date.now(), recovered: true });
  await refreshKey(); toast('Paradise key recovered and paired locally');
  return parseInt(hexKey, 16);
}
async function launchDevice({ fresh = false, recover = false, skipClassicReplay = false, skipMeetsReplay = false, skipParadiseChoice = null, longParadiseChoice = null } = {}) {
  if (launchPending || rtcChangePending || companionPointsOwner || labNavigationPending || rootDeparturePending) return;
  const launchRom=activeRom,launchModel=model;
  if(!launchRom||launchRom.model!==launchModel)return toast('Choose a ROM for this console');
  if(MODELS[launchModel].available===false)return toast(`${MODELS[launchModel].title} hardware emulation is not implemented`);
  if(recover&&launchModel!=='pix')return toast('Recovery is only available on the original Pix.');
  const launchIdentity={id:launchRom.id,hash:launchRom.hash,model:launchRom.model};
  const ownsLaunch=()=>activeRom===launchRom&&activeRom.id===launchIdentity.id&&activeRom.hash===launchIdentity.hash&&
    activeRom.model===launchIdentity.model&&model===launchModel&&!$('#workspace').hidden;
  // A reload is a departure too. Don't initialize a new native instance or
  // free the current pet until the preceding save is acknowledged.
  if((core||smartSession)&&!await leaveRootGame())return;
  if(!ownsLaunch())return toast('Device selection changed. Launch the intended game again.');
  launchPending = true;renderRtcInfo();
  void resumeAudio();
  let candidate = null, paradiseIdentity=null;
  $('#paradiseSkip').hidden=true;$('#paradiseLong').hidden=true;paradiseResumeChoice=null;
  try {
    if(!ownsLaunch())throw Error('Device selection changed. Launch the intended game again.');
    if(launchModel==='smart'){
      const owns=ownsLaunch;
      let rtcVisible=false;
      const loading=localSmartPlayer({canvas:$('#screen'),context:audioContext,destination:audioGain,
        owns,offlinePaused:()=>KIDS_PLAY?!KIDS_PLAY.rtc:isOfflineRtcPaused('smart',launchRom.id),
        onRTC:flow=>{
          if(!owns())return;
          if(!flow){if(rtcVisible)hideLoading();rtcVisible=false;return;}
          rtcVisible=true;
          setLoading('Smart is catching up',Math.floor(flow.done/1000)+' / '+Math.ceil(flow.total/1000)+' seconds',flow.done/flow.total);
        },
        onActivityBoundary:()=>{if(owns())socialPlay?.reset();},
        onFrame:(cycles,source)=>{if(!owns())return;$('#status').dataset.cycles=cycles;if(activeRom?.model==='smart'&&source!=='duplicate'&&source!=='manual-duplicate'){pearlFramePreview.mark('smart',$('#screen'));observeSocialFrame({session:smartSession,model:'smart',slot:activeRom.id,edition:activeRom.edition,slotLabel:activeRom.name,active:source==='live-step'&&smartPlaying&&!document.hidden&&!launchPending,canvas:$('#screen')});}},
        onDisplayWait:waiting=>{ if(owns())$('#smartDisplayWait').hidden=!waiting; },
        onSaveStatus:ok=>{if(owns()&&smartPlaying){
          if(!ok)updateStatus('SMART SAVE NOT AVAILABLE',true);
          else if($('#status').textContent==='SMART SAVE NOT AVAILABLE')updateStatus('SMART RUNNING',true);
        }},
        onError:error=>{if(!owns())return;stop({save:false});updateStatus('SMART STOPPED');toast(error.message);}
      });
      try{
        setLoading('Starting Smart','Opening the local image',null);
        const {usedNativeFallback}=await loading.open(launchRom.rom.slice(0),launchRom.hash);
        if(!owns())throw Error('Smart selection changed');
        smartSession=loading;smartPlaying=true;smartSpeed=1;
        $("#smartSpeed").textContent="1×";loading.resume();
        updateStatus('SMART RUNNING',true);renderRtcInfo();hideLoading();
        if(usedNativeFallback)toast('Smart opened its last native save. Time away was not applied.');
        return;
      }catch(error){loading.close();throw error;}
    }
    const pauseOfflineRtc=KIDS_PLAY?!KIDS_PLAY.rtc:isOfflineRtcPaused(launchModel,launchRom.id);
    for(const field of ['paradiseReplayMs','fouruReplayMs','classicReplayMs','meetsReplayMs','meetsReplayFromMs','colorReplayMs','offlineRtcPausedAt'])
      delete $('#status').dataset[field];
    delete $('#status').dataset.t7ReplayMs;

    setLoading('Preparing device', 'Loading the shared emulator core', 0.05);
    const bytes = new Uint8Array(launchRom.rom);
    let key = null;
    if (launchModel === 'paradise') {
      const [paired] = await Promise.all([get('keys', launchRom.hash), loadWasm()]);
      if (paired) key = parseInt(paired.hex, 16);
      else {
        candidate = new wasm.BrowserCore();
        try { candidate.load(0, bytes, 0, false); }
        catch (error) {
          candidate.free(); candidate = null;
          const reason = String(error).toLowerCase();
          if (!reason.includes('key') && !reason.includes('encrypt')) throw error;
          key = await recoverParadiseKey(bytes, launchRom);
        }
      }
    } else if (launchModel !== 'fouru' && (launchModel !== 'pix' || typeof Worker !== 'function')) {
      await loadWasm();
    }
    if (!ownsLaunch()) throw Error('ROM selection changed during launch. Select the intended dump and launch again.');
    setLoading('Booting firmware', `${MODELS[launchModel].title} · initializing display, input and real-time clock`, 0.82);
    const bootFresh = !KIDS_PLAY&&(fresh || new URL(location.href).searchParams.has('fresh'));
    let t7Head;
    if(t7NormalModel(launchModel)){
      t7Head=await getSave(launchRom);
      try{candidate=await createNormalT7Core(launchRom,bytes,bootFresh?null:t7Head?.state);}
      catch(error){console.warn(error);throw Error('T7 could not restore this checkpoint. The existing save was kept unchanged.');}
    }
    if(t7NormalModel(launchModel)&&!bootFresh&&!pauseOfflineRtc&&isT7Full(t7Head?.state)&&Number.isSafeInteger(t7Head.capturedAt)){
      const target=Date.now(), gap=target-t7Head.capturedAt;
      if (!Number.isSafeInteger(gap)||gap<0) throw Error('The device clock is earlier than your save. Your checkpoint was kept.');
      if(gap>0){
        const owner=new AbortController();
        const exit=()=>owner.abort();
        const hide=()=>{if(document.hidden)exit();};
        const owns=()=>!document.hidden&&ownsLaunch()&&(KIDS_PLAY?KIDS_PLAY.rtc:!isOfflineRtcPaused(launchModel,launchRom.id));
        const pauseButton=$('#pauseClockReplay');
        pauseButton.hidden=false;pauseButton.onclick=exit;
        window.addEventListener('pagehide',exit,{once:true});document.addEventListener('visibilitychange',hide);
        try{
          setLoading('Catching up your Tama','Checking time since your last save',0);
          const shadow=await openT7ShadowReplay(await db,{rom:launchRom,seen:t7Head,target,isCurrent:owns,signal:owner.signal});
          if(shadow.head!==t7Head){
            const resumed=await createNormalT7Core(launchRom,bytes,shadow.head.state);
            candidate.free();candidate=resumed;
          }
          t7Head=await replayT7Normal({candidate,saved:shadow.head,target,owns,signal:owner.signal,commit:shadow.commit,
            onProgress:at=>setLoading('Catching up your Tama',Math.floor((at-(target-gap))/1000).toLocaleString()+' of '+Math.ceil(gap/1000).toLocaleString()+' seconds', (at-(target-gap))/gap)});
          $('#status').dataset.t7ReplayMs=String(gap);
        }finally{
          pauseButton.hidden=true;pauseButton.onclick=null;
          window.removeEventListener('pagehide',exit);
          document.removeEventListener('visibilitychange',hide);
        }
      }
    }
    const buildSession = async () => {
      if (launchModel === 'fouru') return createFouruClockCore(bytes);
      if(normalColorModel(launchModel))return createNormalColorCore(launchModel,bytes);
      if (launchModel === 'pix' && typeof Worker === 'function') {
        let workerCore;
        try {
          workerCore = await createPixWorkerCore(bytes,{
            fatal(error) {
              if (workerCore && core === workerCore) {
                stop({save:false});updateStatus('CORE STOPPED');toast(error.message);
              }
            },
            warn(message) { console.warn('Pix worker:', message); },
            frameReady() { if (workerCore && core===workerCore && running && !document.hidden) paintWorkerFrame(); }
          });
          return workerCore;
        } catch (error) { console.warn('Pix worker unavailable, falling back to main thread', error); }
      }
      await loadWasm();
      const local = new wasm.BrowserCore();
      try { local.load(MODELS[launchModel].id, bytes, key || 0, key !== null); return local; }
      catch(error) { local.free(); throw error; }
    };
    candidate ??= await buildSession();
    if (launchModel === 'paradise') candidate.set_rom_name(launchRom.name);

    let colorHead=normalColorModel(launchModel)?await getSave(launchRom):null;
    let fouruHead = launchModel === 'fouru' ? await getSave(launchRom) : null;
    let paradiseHead = launchModel === 'paradise' ? await getSave(launchRom) : null;
    let classicHead = classicClockModel(launchModel) ? await getSave(launchRom) : null;
    let meetsHead=launchModel==='on'?await getSave(launchRom):null;
    const saved = bootFresh && !recover ? null : launchModel === 'fouru' ? fouruHead : launchModel === 'paradise' ? paradiseHead : classicClockModel(launchModel) ? classicHead : launchModel==='on' ? meetsHead : normalColorModel(launchModel) ? colorHead : t7NormalModel(launchModel) ? t7Head : await getSave(launchRom);
    if (!ownsLaunch()) throw Error('ROM selection changed during launch. Select the intended dump and launch again.');
    if (recover) {
      if (!saved?.state) throw Error('No Pix checkpoint is available to recover.');
      const bytes = new Uint8Array(saved.state);
      if (candidate.isPixWorker) await candidate.recover(bytes);
      else restoreRetainedPixBoot(candidate,bytes);
    } else if (saved?.state && !t7NormalModel(launchModel)) {
      try { await candidate.restore(new Uint8Array(saved.state)); }
      catch (error) {
        if (normalColorModel(launchModel))throw Error('This color save could not resume. The original save was kept unchanged.');
        if (launchModel === 'fouru') throw Error('4U could not restore this save. The existing save was kept unchanged.');
        if (launchModel === 'paradise' || launchModel==='on' || classicClockModel(launchModel)) throw Error('This device could not restore the checkpoint. The existing save was kept unchanged.');
        console.warn('Old checkpoint ignored', error);
        // A failed restore can leave a partially modified machine. Load a new one.
        candidate.free(); candidate = null;
        candidate = await buildSession();
        if (launchModel === 'paradise') candidate.set_rom_name(launchRom.name);
      }
    }
    if (!ownsLaunch()) throw Error('ROM selection changed during launch. Select the intended dump and launch again.');
    if(launchModel==='paradise'&&saved?.state)paradiseIdentity={id:launchRom.id,rev:saved.storageRevision??null,at:saved.capturedAt};
    const skipParadise=Boolean(skipParadiseChoice&&paradiseIdentity&&skipParadiseChoice.id===paradiseIdentity.id&&
      skipParadiseChoice.rev===paradiseIdentity.rev&&skipParadiseChoice.at===paradiseIdentity.at);
    const longParadise=Boolean(longParadiseChoice&&paradiseIdentity&&longParadiseChoice.id===paradiseIdentity.id&&
      longParadiseChoice.rev===paradiseIdentity.rev&&longParadiseChoice.at===paradiseIdentity.at&&!pauseOfflineRtc);
    if((skipParadiseChoice&&!skipParadise)||(longParadiseChoice&&!longParadise))throw Error('Your checkpoint changed. Tap Launch device again to see the latest recovery options.');
    if((pauseOfflineRtc||skipParadise||skipClassicReplay&&classicClockModel(launchModel))&&saved?.state&&(!normalColorModel(launchModel)||isNormalColorCheckpoint(saved.state))&&(!t7NormalModel(launchModel)||isT7Full(saved.state))){
      // Credit no guest time for this gap. Persist the new wall marker before
      // controls become available, even when a browser dies before autosave.
      const controller=new AbortController();
      const exit=()=>controller.abort();
      const hide=()=>{if(document.hidden)exit();};
      const owns=()=>!document.hidden&&ownsLaunch();
      window.addEventListener('pagehide',exit,{once:true});
      document.addEventListener('visibilitychange',hide);
      try{
        const capturedAt=Date.now();
        const rebased=launchModel==='fouru'||classicClockModel(launchModel)
          ? await createOfflineClockJournal(await db,{rom:launchRom,seen:saved,owns,signal:controller.signal}).skip(capturedAt)
          : await rebaseCheckpointClock(await db,{rom:launchRom,seen:saved,capturedAt,isCurrent:owns,signal:controller.signal});
        if(!rebased||!owns())throw Error('The clock pause could not be saved. Reopen this device to use its latest checkpoint.');
        if(launchModel==='fouru')fouruHead=rebased;
        else if(launchModel==='paradise')paradiseHead=rebased;
        else if(launchModel==='on')meetsHead=rebased;
        else if(normalColorModel(launchModel))colorHead=rebased;
        else if(t7NormalModel(launchModel))t7Head=rebased;
        else classicHead=rebased;
        $('#status').dataset.offlineRtcPausedAt=String(capturedAt);
      }finally{
        window.removeEventListener('pagehide',exit);
        document.removeEventListener('visibilitychange',hide);
      }
    }
    if(!pauseOfflineRtc&&normalColorModel(launchModel)&&saved?.state&&isNormalColorCheckpoint(saved.state)&&
       saved.storageRevision&&Number.isSafeInteger(saved.capturedAt)){
      const interrupted=new AbortController(),pauseCtl=new AbortController();
      const exit=()=>{interrupted.abort();pauseCtl.abort(new DOMException('Catch-up interrupted. Relaunch to continue.','AbortError'));};
      const hide=()=>{if(document.hidden)exit();};
      const owns=()=>!interrupted.signal.aborted&&!document.hidden&&ownsLaunch()&&(KIDS_PLAY?KIDS_PLAY.rtc:!isOfflineRtcPaused(launchModel,launchRom.id));
      const pauseButton=$('#normalColorPauseCatchup');
      const target=Date.now(),base=mainColorReplayBase(saved);
      window.addEventListener('pagehide',exit,{once:true});document.addEventListener('visibilitychange',hide);
      try{
        setLoading('Catching up the game clock','Replaying elapsed time',0);
        pauseButton.hidden=target<=base.stamp;
        pauseButton.onclick=()=>{pauseButton.disabled=true;pauseCtl.abort(new DOMException('Catch-up paused. Relaunch this same game to continue.','AbortError'));};
        if(!pauseButton.hidden)pauseButton.focus({preventScroll:true});
        const replayed=await resumeNormalColor({open:buildSession,key:launchRom.id,base,end:target,live:owns,pauseSignal:pauseCtl.signal,latestTarget:()=>Date.now(),
          store:mainColorReplayStore(await db,{rom:launchRom,saved,owns,signal:interrupted.signal}),
          progress:(done,total)=>setLoading('Catching up the game clock',Math.floor(done/1000)+' of '+Math.ceil(total/1000)+' seconds',total?done/total:1)});
        if(!owns()||pauseCtl.signal.aborted)throw new DOMException('Catch-up interrupted. Relaunch to continue.','AbortError');
        candidate.free();candidate=replayed.core;colorHead=replayed.row.mainRow??saved;
        $('#status').dataset.colorReplayMs=String(replayed.cursor-base.stamp);
      }finally{
        pauseButton.hidden=true;pauseButton.disabled=false;pauseButton.onclick=null;
        window.removeEventListener('pagehide',exit);document.removeEventListener('visibilitychange',hide);
      }
    }
    if (!pauseOfflineRtc && launchModel === 'fouru' && saved?.state && isFouruClockCheckpoint(saved.state)) {
      const controller = new AbortController();
      const hide = () => { if (document.hidden) controller.abort(); };
      const exit = () => controller.abort(new DOMException('Catch-up paused. Launch again to continue.','AbortError'));
      const owns = () => !document.hidden&&ownsLaunch() && (KIDS_PLAY?KIDS_PLAY.rtc:!isOfflineRtcPaused(launchModel,launchRom.id));
      if (!owns()) throw Error('Bring this tab to the foreground and launch 4U again.');
      window.addEventListener('pagehide',exit,{once:true});
      document.addEventListener('visibilitychange',hide);
      try {
        setLoading('Resuming 4U clock','Checking time since your last save',0);
        $('#pauseClockReplay').hidden=false;
        $('#pauseClockReplay').onclick=exit;
        const staged = await resumeFouruClock({
          candidate,saved,target:Date.now(),signal:controller.signal,owns,
          journal:createOfflineClockJournal(await db,{rom:launchRom,seen:saved,owns,signal:controller.signal}),
          onProgress:(done,total) => setLoading('Resuming 4U clock',Math.floor(done/1000)+' of '+Math.ceil(total/1000)+' seconds replayed',done/total)
        });
        if (!owns() || controller.signal.aborted) throw Error('4U launch interrupted. Launch again to resume.');
        if (staged) { fouruHead=staged.row; $('#status').dataset.fouruReplayMs=String(staged.elapsedMs); }
      } finally {
        window.removeEventListener('pagehide',exit);
        document.removeEventListener('visibilitychange',hide);
      }
    }
    if (!pauseOfflineRtc && !skipParadise && launchModel === 'paradise' && saved?.state && Number.isSafeInteger(saved.capturedAt)) {
      const controller=new AbortController();paradiseLongController=controller;
      const exit=()=>controller.abort();
      const hide=()=>{if(document.hidden)exit();};
      const owns=()=>!document.hidden&&ownsLaunch();
      let journal, resumeBase=saved;
      window.addEventListener('pagehide',exit,{once:true});
      document.addEventListener('visibilitychange',hide);
      $('#pauseLongParadise').hidden=false;
      try {
        if(!resumeBase.storageRevision){
          // Restore already verified this legacy format. Add only a revision;
          // keep its original elapsed marker and every guest byte.
          resumeBase=await rebaseCheckpointClock(await db,{rom:launchRom,seen:saved,capturedAt:saved.capturedAt,isCurrent:owns,signal:controller.signal});
          if(!resumeBase)throw Error('Your checkpoint changed. Reopen Paradise to load the latest save.');
          paradiseIdentity={id:launchRom.id,rev:resumeBase.storageRevision,at:resumeBase.capturedAt};
        }
        journal=await openParadiseJournal(launchRom.id,KIDS_PLAY?.profile);
        setLoading('Catching up Paradise','Keep Safari open. Pause if you need to leave.',0);
        candidate.free();candidate=null;
        const staged=await replayParadiseShadow({open:async()=>{const c=await buildSession();c.set_rom_name(launchRom.name);return c;},
          base:resumeBase,target:Date.now(),journal,signal:controller.signal,owns,
          commit:async(state,capturedAt,seen,signal)=>writeCheckpoint(await db,{rom:launchRom,seen,state,capturedAt,isCurrent:owns,signal}),
          onProgress:(done,total)=>setLoading('Catching up Paradise',Math.floor(done/1000)+' of '+Math.ceil(total/1000)+' seconds replayed',done/total)
        });
        candidate=staged.core;paradiseHead=staged.row;$('#status').dataset.paradiseReplayMs=String(staged.elapsedMs);
      } catch(error) {
        if(error?.name==='AbortError'&&paradiseIdentity&&ownsLaunch()){
          hideLoading();paradiseResumeChoice=paradiseIdentity;
          $('#paradiseSkip').hidden=false;$('#paradiseLong').hidden=false;
          updateStatus('CATCH-UP PAUSED · SAVE KEPT');
          toast('Your playable save is unchanged. Launch again to continue catching up.');
          return;
        }
        throw error;
      } finally {
        journal?.close();paradiseLongController=null;
        $('#pauseLongParadise').hidden=true;
        window.removeEventListener('pagehide',exit);document.removeEventListener('visibilitychange',hide);
      }
    }
    if (!pauseOfflineRtc && classicClockModel(launchModel) && saved?.state && Number.isSafeInteger(saved.capturedAt) && !skipClassicReplay) {
      const controller=new AbortController();
      const exit=()=>controller.abort(new DOMException('Catch-up paused. Launch again to continue.','AbortError'));
      const hide=()=>{ if(document.hidden)exit(); };
      const owns=()=>!document.hidden&&ownsLaunch()&&(KIDS_PLAY?KIDS_PLAY.rtc:!isOfflineRtcPaused(launchModel,launchRom.id));
      const target=Date.now();
      $('#classicSkip').hidden=!(target>saved.capturedAt);
      window.addEventListener('pagehide',exit,{once:true});
      document.addEventListener('visibilitychange',hide);
      try {
        setLoading('Resuming clock','Checking elapsed time',0);
        $('#pauseClockReplay').hidden=false;
        $('#pauseClockReplay').onclick=exit;
        const staged=await stageClassicClock({
          candidate,saved,target,signal:controller.signal,owns,
          journal:createOfflineClockJournal(await db,{rom:launchRom,seen:saved,owns,signal:controller.signal}),
          onProgress:(done,total)=>setLoading('Resuming clock',Math.floor(done/1000)+' of '+Math.ceil(total/1000)+' seconds replayed',done/total)
        });
        if(staged){ classicHead=staged.row; $('#status').dataset.classicReplayMs=String(staged.elapsedMs); }
      } finally {
        window.removeEventListener('pagehide',exit);
        document.removeEventListener('visibilitychange',hide);
      }
    }
    if(!pauseOfflineRtc&&launchModel==='on'&&saved?.state&&Number.isSafeInteger(saved.capturedAt)&&!skipMeetsReplay){
      const controller=new AbortController();
      const exit=()=>controller.abort();
      const hide=()=>{if(document.hidden)exit();};
      const owns=()=>!document.hidden&&ownsLaunch();
      const target=Date.now();
      $('#meetsSkipClock').hidden=true;
      window.addEventListener('pagehide',exit,{once:true});
      document.addEventListener('visibilitychange',hide);
      try{
        setLoading('Resuming Meets / On clock','Checking elapsed time',0);
        const journal=await openMeetsShadowReplay(await db,{rom:launchRom,seen:saved,target,isCurrent:owns,signal:controller.signal});
        const from=journal.head;
        if(from!==saved){
          try{await candidate.restore(new Uint8Array(from.state));}
          catch{throw Error('The Meets / On catch-up checkpoint could not be restored. Use Pause RTC to reopen the original save.');}
        }
        const offset=from.capturedAt-saved.capturedAt;
        $('#status').dataset.meetsReplayFromMs=String(offset);
        if(from!==saved&&from.capturedAt===target){
          const row=await journal.commit(new Uint8Array(from.state),target,from);
          if(!row)throw Error('Meets / On checkpoint changed in another tab. Launch again to use the latest save.');
          meetsHead=row;
          $('#status').dataset.meetsReplayMs='0';
        }else{
          const staged=await resumeMeetsClock({
            candidate,saved:from,target,signal:controller.signal,owns,commit:journal.commit,
            onProgress:(done,total)=>setLoading('Resuming Meets / On clock',Math.floor((offset+done)/1000)+' of '+Math.ceil((offset+total)/1000)+' seconds replayed',(offset+done)/(offset+total))
          });
          if(staged){meetsHead=staged.row;$('#status').dataset.meetsReplayMs=String(staged.elapsedMs);}
        }
        if(!owns()||controller.signal.aborted)throw Error('Meets / On launch interrupted. Launch again to resume.');
      }finally{
        window.removeEventListener('pagehide',exit);
        document.removeEventListener('visibilitychange',hide);
      }
    }
    if(!ownsLaunch()||core||smartSession)throw Error('Device selection changed before launch. No new game was attached.');
    core = candidate; candidate = null;
    if(t7NormalModel(launchModel))t7NormalSessions.set(core,{seen:t7Head,tail:Promise.resolve(),blocked:bootFresh&&Boolean(t7Head),legacy:!bootFresh&&Boolean(t7Head)&&!isT7Full(t7Head.state)});
    if(normalColorModel(launchModel))normalColorSessions.set(core,{seen:colorHead,tail:Promise.resolve(),blocked:bootFresh&&Boolean(colorHead),legacy:core.restoredLegacy()});
    if (launchModel === 'fouru') fouruSessions.set(core,{seen:fouruHead,tail:Promise.resolve(),blocked:bootFresh&&Boolean(fouruHead)});
    if (launchModel === 'paradise') paradiseSessions.set(core,{seen:paradiseHead,tail:Promise.resolve(),blocked:bootFresh&&Boolean(paradiseHead)});
    if (classicClockModel(launchModel)) classicSessions.set(core,{seen:classicHead,tail:Promise.resolve(),blocked:bootFresh&&Boolean(classicHead)});
    $('#classicSkip').hidden=true;
    if(launchModel==='on')meetsSessions.set(core,{seen:meetsHead,tail:Promise.resolve(),blocked:bootFresh&&Boolean(meetsHead)});
    $('#meetsSkipClock').hidden=true;
    if (launchModel === 'pix') {
      pixRomBytes = bytes;
      $('#status').dataset.pixRtcWakes = '0';
      $('#status').dataset.pixWorker = String(Boolean(core.isPixWorker));
      if (core.isPixWorker) pixCamera = core.camera;
      else {
        pixTouchLatch = createPixTouchLatch();
        wasm.pixCameraExports().pix_take_rtc_wake_edge?.();
        pixCamera = createPixVirtualCamera(wasm.pixCameraExports());
      }
      pixSpeaker = createPixSpeaker();
      const albumSupport = $('#pixAlbumSupport');
      albumSupport.textContent = core.photoAlbumAvailable ? 'Open Camera → Album on your Pix to view saved photos.' : 'Photo saving and Album are unavailable in this session. Live preview still works.';
      albumSupport.hidden = false;
      cameraState("off");
      $('#pixUseCamera').disabled = false;
    }
    protectCheckpoint = (bootFresh || recover) && isPix(launchModel);
    recoveryPreview = recover;
    if (buttonMask || isPix(launchModel)) dispatchButtons();
    nextPixDiagnostics = 0;
    $('#screen').width = core.width(); $('#screen').height = core.height(); frameImage = null;
    running = true; last = performance.now();
    if (core.isPixWorker) { paintWorkerFrame(); core.setActive(!document.hidden,emulationSpeed); }
    raf = requestAnimationFrame(loop);
    clearInterval(autoSave); autoSave = setInterval(() => { if (!durableModel(model) || !document.hidden) void saveState(false).catch(console.error); }, 15000);
    updateStatus(recover ? 'RECOVERY PREVIEW · CHECKPOINT PROTECTED' : protectCheckpoint ? 'FRESH BOOT · CHECKPOINT PROTECTED' : 'EMULATOR RUNNING', true);
    if(t7NormalModel(launchModel)&&!bootFresh&&t7Head&&!isT7Full(t7Head.state))toast('Battery save loaded without offline catch-up. Save now creates a full checkpoint and keeps the original.');
    if (recover) toast('Original checkpoint kept. Use Save now only after checking your pet.');
    if(normalColorSessions.get(core)?.legacy)toast('Old flash save opened. Use Save now only after checking your pet and its in-game clock.');
    await refreshKey();
    hideLoading();
  } catch (error) {
    console.error(error); hideLoading();
    if (!core) updateStatus('BOOT FAILED');
    toast(error.message || String(error));
  } finally {
    $('#pauseClockReplay').hidden=true; $('#pauseClockReplay').onclick=null;
    candidate?.free(); launchPending = false;renderRtcInfo();
  }
}
$('#launch').onclick = () => launchDevice();
$('#paradiseSkip').onclick = () => {if(paradiseResumeChoice)void launchDevice({skipParadiseChoice:paradiseResumeChoice});};
$('#paradiseLong').onclick=()=>{if(paradiseResumeChoice)void launchDevice({longParadiseChoice:paradiseResumeChoice});};
$('#pauseLongParadise').onclick=()=>paradiseLongController?.abort();
$('#classicSkip').onclick = () => launchDevice({skipClassicReplay:true});
$('#meetsSkipClock').onclick=()=>launchDevice({skipMeetsReplay:true});
$('#recoverPix').onclick = () => launchDevice({recover:true});

// Keep indexed browser saves intact until the device itself resumes normally.
function restartTimedPix(byShutter = false) {
  if (model !== 'pix' || !pixRomBytes) return false;
  const raw = wasm.pixCameraExports();
  const make = () => {
    const candidate = new wasm.BrowserCore();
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
  core.input(pixTouchLatch?.mask ?? buttonMask, 0);
  const status = $('#status');
  status.dataset.pixRtcWakes = String(Number(status.dataset.pixRtcWakes || 0) + 1);
  return true;
}
function pressPixShutter() {
  if (running && pixCamera && (!core?.isPixWorker ? !restartTimedPix(true) : true)) pixCamera.shutter(true);
}

let previousWorkerFrame = null, nextPixDiagnostics = 0;
const canvasContext = $('#screen').getContext('2d', { alpha: false });
// Profile identity is descriptive only. For Meets, use the exact existing
// approved full firmware fingerprint, never a filename or declared edition.
// Cache by hash to keep the frame loop free of repeated byte conversions.
let socialEditionHash=null,socialEditionLabel=null;
function socialEditionForRom(rom){
  if(rom?.model!=='on')return rom?.edition;
  const hash=rom.hash;
  if(typeof hash!=='string'||!/^[a-f0-9]{64}$/i.test(hash))return undefined;
  if(hash!==socialEditionHash){socialEditionHash=hash;socialEditionLabel=supportedOnEdition(Uint8Array.from(hash.match(/../g),v=>Number.parseInt(v,16)))??undefined;}
  return socialEditionLabel;
}
function observeSocialFrame(data){try{socialPlay?.step(data);}catch{/* Local profile telemetry must never interrupt a guest. */}}
function paintLcd(rgba) {
  const w=core.width(),h=core.height();
  if(!frameImage||frameImage.width!==w||frameImage.height!==h)frameImage=new ImageData(w,h);
  if(rgba.length===frameImage.data.length){frameImage.data.set(rgba);canvasContext.putImageData(frameImage,0,0);if(activeRom?.model===model){pearlFramePreview.mark(model,canvasContext.canvas);observeSocialFrame({session:core,model,slot:activeRom.id,edition:socialEditionForRom(activeRom),slotLabel:activeRom.name,active:running&&!document.hidden&&!launchPending&&!protectCheckpoint,canvas:canvasContext.canvas,cameraActive:pixCamera?.source==='live'||phoneControl.dataset.state==='live'||phoneControl.dataset.state==='asking'});}}
  if(t7NormalModel(model))return;
  const status=$('#status'),pc=`0x${core.program_counter?.()?.toString(16).padStart(8,'0')}`,cpu=String(core.execution_cycles());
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
    if(notes.length)pixSpeaker?.submit(audioContext,audioGain,notes,emulationSpeed);
  }catch(error){stop({save:false});updateStatus('CORE STOPPED');toast(error.message||String(error));}
}
function loop(now) {
  if (!running || !core) return;
  const wallUs = Math.min(50_000, Math.max(0, (now - last) * 1000));
  const elapsed = Math.round(wallUs * (durableModel(model) ? 1 : 1.04) * emulationSpeed); last = now;
  try {
    if (core.isPixWorker) {
      core.setActive(!document.hidden, emulationSpeed);
    } else if (pixCamera) {
      const notes = [];
      pixCamera.tick(core, elapsed, pattern => notes.push(pattern));
      const released = pixTouchLatch?.advance(elapsed);
      if (released != null) core.input(released,0);
      pixSpeaker?.submit(audioContext, audioGain, notes, emulationSpeed);
      restartTimedPix();
    } else core.tick(elapsed);
    if (!core.isPixWorker) {
      paintLcd(core.frame({composeCameraText:pixCamera?.source==='live', composeCameraGuide:true}));
      previousWorkerFrame=null;
    }
    if (model === 'paradise') {
      $('#status').dataset.rtcSeconds = String(core.rtc_seconds());
      $('#status').dataset.deepSleep = String(core.deep_sleep());
    }
    if (model === 'paradise') audioParadise(core.audio(), core.audio_generation());
    else if (!pixSpeaker) audioTone(core.audio_hz());
    const refreshDiagnostics = !isPix(model) || now >= nextPixDiagnostics;
    if (refreshDiagnostics) {
      nextPixDiagnostics=now+125;
      updateAudioStatus();
    }
    if (model && activeRom && Math.floor(now / 1000) !== careSampleSecond) {
      careSampleSecond = Math.floor(now / 1000);
      readVerifiedCareSignals();
    }
    if (refreshDiagnostics) $('#clock').textContent = model === 'paradise'
      ? `DEVICE RTC · ${core.rtc_seconds().toLocaleString()}s · ${emulationSpeed}×${core.deep_sleep() ? ' · SLEEP' : ''}`
      : normalColorModel(model) ? (core.rtc_seconds() ? 'GAME CLOCK · '+new Date(core.rtc_seconds()*1000).toISOString().slice(11,19) : 'GAME CLOCK · Not set')
      : t7NormalModel(model) ? 'CLOCK · '+(isOfflineRtcPaused(model,activeRom?.id)?'PAUSED WHILE CLOSED':t7NormalSessions.get(core)?.legacy?'SAVE TO ENABLE CATCH-UP':'CATCH-UP ON')
      : isPix(model) ? `CPU · ${core.execution_cycles().toLocaleString()} cycles · ${emulationSpeed}×`
      : `RTC · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    raf = requestAnimationFrame(loop);
  } catch (error) { stop({ save: !isPix(model) }); updateStatus('CORE STOPPED'); toast(error.message || String(error)); }
}

const heldButtons = { a: new Set(), b: new Set(), c: new Set(), select: new Set() };
const pointerButtons = new Map(), pointerStarts = new Map(), pointerReleases = new Map();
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

const wheelRepeat = new Map();
function dispatchButtons() {
  if(smartSession){
    let mask=buttonMask|(smartHome.size?16:0);
    for(const value of smartPointers.values())mask|=value;
    smartSession.input(mask);return;
  }
  if (!core) return;
  if (core.isPixWorker) core.input(buttonMask,0,touchButtonMask);
  else if (pixTouchLatch) { pixTouchLatch.set(buttonMask,touchButtonMask); core.input(pixTouchLatch.mask,0); }
  else core.input(buttonMask,0);
}
function clearPixTouch() {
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
wireSmartScreen($('#screen'),{pointer:smartPointers,input:dispatchButtons,enabled:()=>Boolean(smartSession&&smartPlaying&&!document.hidden)});
$('#smartHome').addEventListener('pointerdown',e=>{
  if(!smartSession||!smartPlaying||e.button!==0)return;
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);smartHome.add(e.pointerId);dispatchButtons();
});
for(const kind of ['pointerup','pointercancel','lostpointercapture'])$('#smartHome').addEventListener(kind,e=>{if(smartHome.delete(e.pointerId))dispatchButtons();});
$('#smartSpeed').onclick=()=>{
  if(!smartSession)return;
  releaseAllButtons();smartSpeed=smartSpeed===1?2:1;smartSession.setSpeed(smartSpeed);
  $('#smartSpeed').textContent=smartSpeed+'×';
};
function releaseAllButtons() {
  const smartHeld=smartPointers.size||smartHome.size;
  smartPointers.clear();smartHome.clear();
  clearTouchFeedback();
  for (const timer of wheelRepeat.values()) clearInterval(timer);
  wheelRepeat.clear();
  for(const timer of pointerReleases.values())clearTimeout(timer);
  pointerReleases.clear();pointerStarts.clear();pointerButtons.clear();
  Object.values(heldButtons).forEach((sources) => sources.clear());
  syncButtons();
  if(smartHeld&&smartSession)dispatchButtons();
}
gameButtons.forEach((element) => {
  const key = element.dataset.key;
  const press = (id, x) => {
    if(paradisePickerPausedOwner?.())return;
    if (key === 'up' || key === 'down') {
      if (wheelRepeat.has(id)) return;
      const step = key === 'up' ? 1 : -1;
      if (core) core.input(buttonMask, step);
      wheelRepeat.set(id, setInterval(() => { if (core && running) core.input(buttonMask, step); }, 140));
      element.classList.add('held');
      return;
    }
    if(model==='smart'&&!smartPlaying)return;
    if (key === 'wheel') { if (core) core.input(buttonMask, x < element.getBoundingClientRect().left + element.offsetWidth / 2 ? -1 : 1); return; }
    if(pointerReleases.has(id))release(id);
    pointerStarts.set(id,performance.now());pointerButtons.set(id,key);holdButton(key,id);
  };
  const release = (id,min=0) => {
    clearTimeout(pointerReleases.get(id));pointerReleases.delete(id);
    const began=pointerStarts.get(id),left=min-(performance.now()-began);
    if(left>0&&heldButtons[key]){
      pointerReleases.set(id,setTimeout(()=>release(id),left));return;
    }
    pointerStarts.delete(id);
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
    press(id, event.clientX);
  }, { passive: false });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(name,(event)=>{
      event.preventDefault();
      for(const family of ['pointer:','touch-pointer:']){
        const id=family+event.pointerId;
        setTouchFeedback(element,id,false);
        // A valid tap survives one slow frame. Cancellation never keeps input held.
        if(name==='lostpointercapture'&&pointerReleases.has(id))continue;
        release(id,name==='pointerup'&&core&&running&&!isPix(model)?34:0);
      }
    },{passive:false});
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
window.addEventListener('pagehide', () => phoneCamera?.stop());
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
  if (!key || !(core||smartSession) || !(running||smartPlaying) || (model !== 'paradise' && ['up','down','select'].includes(key)) || (event.repeat && key !== 'up' && key !== 'down')) return;
  event.preventDefault(); void resumeAudio();
  if (key === 'up' || key === 'down') { if (model === 'paradise' && core) core.input(buttonMask, key === 'up' ? 1 : -1); }
  else holdButton(key, `keyboard:${key}`);
});
window.addEventListener('keyup', (event) => { if (event.code === 'Space') pixCamera?.shutter(false); const key = { a: 'a', s: 'b', d: 'c', Enter: 'select' }[event.key]; if (key) releaseButton(key, `keyboard:${key}`); });
window.addEventListener('blur', () => { releaseAllButtons(); smartSession?.clearInput(); pixCamera?.shutter(false); });
function openParadiseFriendPicker(pauseForReview=false){
  if(!canOpenParadiseFriendPicker()){renderParadiseFriendPicker();return;}
  cancelParadisePickerOffer();clearParadisePickerReceipt();paradisePickerPausedOwner=null;
  const selectedCore=core,rom=activeRom,id=rom.id,hash=rom.hash;
  const sameGuest=()=>core===selectedCore&&activeRom===rom&&rom.id===id&&rom.hash===hash;
  if(pauseForReview){
    // Use the ordinary player pause action: release input, stop actual native
    // frame advancement, stop audio, flush active time and request save.
    // A social invite never automatically resumes or changes this game.
    $('#pause').click();
    if(!sameGuest()||!canOpenParadiseFriendPicker(true))return;
    paradisePickerPausedOwner=()=>sameGuest()&&canOpenParadiseFriendPicker(true);
  }
  const owns=()=>sameGuest()&&canOpenParadiseFriendPicker(pauseForReview)&&(!pauseForReview||paradisePickerPausedOwner!==null);
  paradisePickerOffer=createParadisePickerOffer({owns,mode:pauseForReview?'paused':'running',onReceipt:edition=>{
    if(!owns())return;
    const note=$('#friendsPlaydateReceipt');if(!note)return;
    const wall=Date.now(),mono=performance.now();
    paradisePickerReceiptOwner=()=>{const w=Date.now()-wall,m=performance.now()-mono;return owns()&&w>=0&&w<120000&&m>=0&&m<120000;};
    note.textContent='Earlier picker reported an accepted '+edition+' invitation (declared planet only). No game linked or changed.'+(pauseForReview?' Game remains paused until you resume it.':'');note.hidden=false;
    paradisePickerReceiptTimer=setTimeout(clearParadisePickerReceipt,120000);
  }});
  const url=new URL('social/?playdate=1&model=paradise',location.href);
  if(paradisePickerOffer)url.hash='paradise-ready='+paradisePickerOffer.nonce;
  if(!owns()){cancelParadisePickerOffer();renderParadiseFriendPicker();return;}
  try{window.open(url,'_blank','noopener,noreferrer');}catch(error){cancelParadisePickerOffer();toast('Could not open the friend picker.');}
}
$('#friendsPlaydate').onclick=()=>openParadiseFriendPicker(false);
$('#friendsPausePlaydate').onclick=()=>openParadiseFriendPicker(true);
window.addEventListener('pagehide',()=>{paradisePickerPausedOwner=null;cancelParadisePickerOffer();clearParadisePickerReceipt();});
window.addEventListener('focus',renderParadiseFriendPicker);
$('#play').onclick = () => { if(rootDeparturePending||labNavigationPending||(model==='on'&&(companionPointsBusy||meetsEditPending)))return; void resumeAudio(); if(smartSession){smartPlaying=true;smartSession.resume();updateStatus('SMART RUNNING',true);return;} if (core && !running) { paradisePickerPausedOwner=null;cancelParadisePickerOffer();clearParadisePickerReceipt();running = true; if (pixCamera) phoneControl.disabled = false; last = performance.now(); if (core.isPixWorker) { paintWorkerFrame(); core.setActive(!document.hidden,emulationSpeed); } raf = requestAnimationFrame(loop); updateStatus(recoveryPreview ? 'RECOVERY PREVIEW · CHECKPOINT PROTECTED' : protectCheckpoint ? 'FRESH BOOT · CHECKPOINT PROTECTED' : 'EMULATOR RUNNING', true); } };
$('#pause').onclick = () => { socialPlay?.reset();void socialPlay?.flush(); if(rootDeparturePending||labNavigationPending)return; if(smartSession){releaseAllButtons();smartPlaying=false;smartSession.pause();updateStatus('SMART PAUSED');void smartSession.saveGame().catch(error=>toast(error.message));return;} phoneCamera?.stop(); phoneControl.disabled = true; pixSpeaker?.stop(); running = false; releaseAllButtons(); clearPixTouch(); core?.setActive?.(false,emulationSpeed); core?.takeAudio?.(); cancelAnimationFrame(raf); stopParadiseVoices(); stopLegacyToneForParadise(); updateStatus('PAUSED'); saveState(false); };
$('#reset').onclick = async () => {
  if(labNavigationPending||companionPointsOwner||rootDeparturePending||launchPending||rtcChangePending)return;
  if(isPix(model)&&!activeRom)return toast('Select or add a Pix ROM first');
  if(activeRom)return launchDevice({fresh:isPix(model)});
};
// Dedicated play stage: only the LCD and original controls are visible.
const exclusiveWorkspace=$('#workspace'), exclusiveCard=exclusiveWorkspace.querySelector('.player-card');
const exclusiveShell=$('#shell'), exclusiveCanvas=$('#screen'), exclusiveExit=$('#exclusiveExit');
let rootExclusive=false, rootExclusiveNative=false, rootExclusiveResize=null, rootExclusiveScroll=0, rootExclusiveTrigger=null;
function fitRootExclusive(){
  if(!rootExclusive)return;
  const vv=window.visualViewport, native=document.fullscreenElement===exclusiveCard;
  // WebKit may report its previous visualViewport after rotation. At normal
  // scale the dynamic CSS viewport follows the real layout; use visual offsets
  // only while zoomed. No form inputs are visible on the play stage.
  const zoomed=!native&&vv&&vv.scale>1.01;
  exclusiveCard.classList.toggle('exclusive-zoomed',Boolean(zoomed));
  const width=zoomed?Math.min(vv.width,innerWidth):innerWidth;
  const height=zoomed?Math.min(vv.height,innerHeight):innerHeight;
  for(const [key,value] of Object.entries({'--root-visible-x':zoomed?vv.offsetLeft:0,'--root-visible-y':zoomed?vv.offsetTop:0,'--root-visible-w':width,'--root-visible-h':height}))
    exclusiveCard.style.setProperty(key,Math.max(0,value)+'px');
  const box=exclusiveShell.getBoundingClientRect(), w=Math.max(1,exclusiveCanvas.width),h=Math.max(1,exclusiveCanvas.height);
  const scale=Math.max(0,Math.min(box.width/w,box.height/h));
  exclusiveShell.style.setProperty('--lcd-ratio',String(w/h));
  exclusiveShell.style.setProperty('--exclusive-lcd-w',w*scale+'px');
  exclusiveShell.style.setProperty('--exclusive-lcd-h',h*scale+'px');
}
async function closeRootExclusive(){
  if(!rootExclusive)return;
  rootExclusive=false;rootExclusiveNative=false;exclusiveCard.classList.remove('exclusive-zoomed');
  exclusiveExit.hidden=true;
  document.documentElement.classList.remove('root-exclusive','tama-exclusive');
  rootExclusiveResize?.disconnect();rootExclusiveResize=null;
  for(const k of ['--root-visible-x','--root-visible-y','--root-visible-w','--root-visible-h'])exclusiveCard.style.removeProperty(k);
  for(const k of ['--exclusive-lcd-w','--exclusive-lcd-h'])exclusiveShell.style.removeProperty(k);
  releaseAllButtons();clearPixTouch();smartSession?.clearInput();
  $('#fullscreen').setAttribute('aria-pressed','false');
  $('#fullscreen').setAttribute('aria-label','Fullscreen');$('#fullscreen').title='Fullscreen';
  try{if(document.fullscreenElement===exclusiveCard)await document.exitFullscreen();}catch{}
  window.scrollTo(0,rootExclusiveScroll);
  if(!exclusiveWorkspace.hidden)(rootExclusiveTrigger??$('#fullscreen')).focus({preventScroll:true});
  rootExclusiveTrigger=null;
}
async function openRootExclusive(){
  if(rootExclusive||exclusiveWorkspace.hidden)return;
  rootExclusive=true;rootExclusiveNative=false;
  rootExclusiveScroll=window.scrollY;rootExclusiveTrigger=document.activeElement;
  document.documentElement.classList.add('root-exclusive','tama-exclusive');
  document.body.classList.remove('immersive');
  exclusiveExit.hidden=false;$('#fullscreen').setAttribute('aria-pressed','true');
  $('#fullscreen').setAttribute('aria-label','Exit fullscreen');$('#fullscreen').title='Exit fullscreen';
  fitRootExclusive();
  if(typeof ResizeObserver==='function'){
    rootExclusiveResize=new ResizeObserver(fitRootExclusive);
    rootExclusiveResize.observe(exclusiveShell);rootExclusiveResize.observe(exclusiveCanvas);
  }
  if(!(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&exclusiveCard.requestFullscreen){
    try{await exclusiveCard.requestFullscreen();rootExclusiveNative=document.fullscreenElement===exclusiveCard;}catch{}
    if(!rootExclusive&&document.fullscreenElement===exclusiveCard){await document.exitFullscreen().catch(()=>{});return;}
  }
  if(rootExclusive)exclusiveExit.focus({preventScroll:true});
}
function setSmartFullscreen(active){
  if(KIDS_PLAY){document.body.classList.toggle('immersive',active);return;}
  if(active)void openRootExclusive();else void closeRootExclusive();
}
$('#fullscreen').onclick=async()=>{
  void resumeAudio();
  if(KIDS_PLAY){
    document.body.classList.toggle('immersive');return;
  }
  if(rootExclusive)await closeRootExclusive();else await openRootExclusive();
};
exclusiveExit.onclick=()=>void closeRootExclusive();
document.addEventListener('fullscreenchange',()=>{
  if(rootExclusiveNative&&!document.fullscreenElement)void closeRootExclusive();else fitRootExclusive();
});
function refitRootExclusive(){fitRootExclusive();requestAnimationFrame(fitRootExclusive);setTimeout(fitRootExclusive,120);}
window.addEventListener('resize',refitRootExclusive);
window.visualViewport?.addEventListener('resize',refitRootExclusive);
window.visualViewport?.addEventListener('scroll',refitRootExclusive);
new MutationObserver(()=>{if(exclusiveWorkspace.hidden)void closeRootExclusive();else fitRootExclusive();}).observe(exclusiveWorkspace,{attributes:true,attributeFilter:['hidden','data-control-theme','class']});
document.addEventListener('keydown',event=>{
  if(!rootExclusive){if(event.key==='Escape'&&KIDS_PLAY)document.body.classList.remove('immersive');return;}
  if(event.key==='Escape'){event.preventDefault();void closeRootExclusive();return;}
  if(event.key!=='Tab')return;
  const items=[exclusiveExit,...exclusiveCard.querySelectorAll('.controls button,#paradiseWheel button,#smartHome,#pixShutter')].filter(el=>!el.disabled&&el.getClientRects().length);
  const current=items.indexOf(document.activeElement);
  if(current<0||(event.shiftKey?current===0:current===items.length-1)){
    event.preventDefault();items[event.shiftKey?items.length-1:0]?.focus({preventScroll:true});
  }
});

let lastKidPreviewAt=-Infinity;
async function saveState(notify = true, editOwner = null) {
  if(companionPointsOwner&&editOwner!==companionPointsOwner)return false;
  if (!core || !activeRom || (protectCheckpoint && !notify)) return;
  const rom = activeRom, which = model, session = core;
  const saveRom={id:rom.id,hash:rom.hash,model:rom.model,name:rom.name};
  const current=()=>core===session&&activeRom?.id===saveRom.id&&activeRom?.hash===saveRom.hash&&model===which;
  let kidRevision;
  const meta = { points: Number($('#points').value) || 0, character: $('#character').value };
  if (durableModel(which)) {
    const token = (t7NormalModel(which)?t7NormalSessions:normalColorModel(which)?normalColorSessions:which === 'fouru' ? fouruSessions : which === 'paradise' ? paradiseSessions : which === 'on' ? meetsSessions : classicSessions).get(session);
    if(!token||token.legacy&&!notify)return;
    if (token?.blocked) {
      if (notify) throw Error('Existing checkpoint kept. Relaunch the device to load it.');
      return;
    }
    const write = token.tail.then(async () => {
      if (!current()) return false;
      const capturedAt = Date.now();
      const state = await session.save();
      const next = await writeCheckpoint(await db,{rom:saveRom,seen:token.seen,state,capturedAt,meta,isCurrent:current});
      if (!next) {
        if (!current()) return false;
        throw Error('Checkpoint changed in another tab. Relaunch the device to load the latest save.');
      }
      token.seen = next;token.legacy=false;kidRevision=next.storageRevision;
      return true;
    });
    token.tail = write.catch(() => {});
    if (!await write) return;
  } else {
    const state = await session.save();
    const updated=Date.now();kidRevision=updated;
    await put('saves', { id: saveRom.id, romHash: saveRom.hash, model: which, romName: saveRom.name,
      state: state.buffer.slice(state.byteOffset, state.byteOffset + state.byteLength), updated, meta },{isCurrent:current});
  }
  void refreshShelf();
  if (notify && recoveryPreview && core === session && model === which) {
    recoveryPreview = false; protectCheckpoint = false;
    updateStatus(running ? 'EMULATOR RUNNING' : 'PAUSED', running);
  }
  if (notify) toast('Checkpoint saved locally');
  if(KIDS_PLAY&&kidRevision!==undefined){
    if(!notify&&(document.hidden||performance.now()-lastKidPreviewAt>30_000)&&core===session&&activeRom?.id===rom.id){
      lastKidPreviewAt=performance.now();
      void saveKidPreview(KIDS_PLAY.profile,rom.id,$('#screen'),{expectedRevision:kidRevision}).catch(()=>{});
    }
    return {revision:kidRevision};
  }
  return true;
}
$('#meetsPointsForm').addEventListener('submit', async event => {
  event.preventDefault();
  const status=$('#meetsPointsStatus'),button=event.currentTarget.querySelector('button');
  if(button.disabled)return;
  const selected=core,amount=$('#meetsPointsAmount').valueAsNumber;
  button.disabled=true;
  try {
    // Use one transaction for both Studio and Companion, including the backup
    // and edition checks. Never announce a save based on an unconfirmed write.
    const result=await companionMeetsPoints({amount});
    if(core===selected)status.textContent='Added '+result.added.toLocaleString()+' points. Balance: '+result.after.toLocaleString()+'. Reopen your in-game status screen to refresh it.';
  }catch(error){if(core===selected)status.textContent=String(error.message??error);}
  finally{button.disabled=false;}
});
const companionPointsUndo = new WeakMap();
let companionPointsBusy = false, companionPointsOwner = null;
function companionMeetsContext(){
  const selected=editableMeets(),rom=activeRom;
  if(KIDS_PLAY||!/^[a-f0-9]{64}$/i.test(rom.hash)||
      !supportedOnEdition(Uint8Array.from(rom.hash.match(/../g),b=>parseInt(b,16))))
    throw Error('Supported for the verified Fairy and Magic revisions only.');
  return {selected,rom};
}
function companionMeetsBalance(){
  const {selected}=companionMeetsContext();
  if(companionPointsBusy||meetsEditPending)throw Error('Wait for the current Meets Studio change to finish.');
  return getMeetsAccount(selected,wasm.pixCameraExports()).read();
}
async function companionMeetsPoints({amount,undo=false}={}){
  const {selected,rom}=companionMeetsContext();
  if(running)throw Error('Pause the running pet before changing points.');
  if(companionPointsBusy||meetsEditPending)throw Error('A Meets Studio change is already saving.');
  const token=meetsSessions.get(selected);
  if(!token||token.legacy||token.blocked||recoveryPreview||rtcChangePending)throw Error('Resume and save your existing pet before changing points.');
  const identity={id:rom.id,hash:rom.hash,model:rom.model};
  const owns=()=>core===selected&&activeRom===rom&&model==='on'&&rom.id===identity.id&&rom.hash===identity.hash&&rom.model===identity.model;
  const current=()=>owns()&&!running&&!launchPending&&!protectCheckpoint&&!recoveryPreview&&!rtcChangePending;
  const undoRecord=undo?companionPointsUndo.get(selected):null;
  if(undo&&!undoRecord)throw Error('No Companion points change to undo in this game session.');
  companionPointsBusy=true;
  const editOwner=Symbol('companion-on-points');companionPointsOwner=editOwner;
  try{
    const result=await commitMeetsPoints({amount,undo:undoRecord,current,owns,
      account:()=>getMeetsAccount(selected,wasm.pixCameraExports()),
      backup:async()=>{
        if(await saveState(false,editOwner)!==true||!current())throw Error('The pre-change game checkpoint could not be saved.');
        const checkpoint=await getSave(rom);
        if(!checkpoint||checkpoint.id!==rom.id||checkpoint.model!=='on'||checkpoint.romHash!==rom.hash||checkpoint.storageRevision!==token.seen?.storageRevision||!current())
          throw Error('The game checkpoint changed. Nothing was applied.');
        if(!undo)await put('meta',{id:'companion-on-points-backup:'+identity.id,checkpoint},{isCurrent:current});
      },
      save:()=>saveState(false,editOwner)
    });
    if(undo)companionPointsUndo.delete(selected);
    else companionPointsUndo.set(selected,result);
    return result;
  }finally{companionPointsOwner=null;companionPointsBusy=false;}
}
let meetsImport = [], meetsPackGeneration = 0, meetsEditPending = false;
function editableMeets() {
  if (!core || model !== 'on' || !activeRom || launchPending || rootDeparturePending) throw Error('Launch a Meets / On pet first.');
  if (protectCheckpoint) throw Error('Use Launch Device to resume your saved pet first.');
  return core;
}
async function installMeets(record, copies, selected = editableMeets()) {
  if (meetsEditPending||companionPointsBusy) throw Error('A Meets Studio change is already saving.');
  if (editableMeets() !== selected) throw Error('The active pet changed. Try again.');
  const rom=activeRom;
  if(KIDS_PLAY||!/^[a-f0-9]{64}$/i.test(rom.hash)||
    !supportedOnEdition(Uint8Array.from(rom.hash.match(/../g),b=>parseInt(b,16))))
    throw Error('Supported for the verified Fairy and Magic revisions only.');
  if(running)throw Error('Pause your pet before installing an item or wallpaper.');
  const token=meetsSessions.get(selected);
  if(!token||token.legacy||token.blocked||recoveryPreview||rtcChangePending)
    throw Error('Resume and save your existing pet before installing content.');
  const identity={id:rom.id,hash:rom.hash,model:rom.model};
  const owns=()=>core===selected&&activeRom===rom&&model==='on'&&rom.id===identity.id&&rom.hash===identity.hash&&rom.model===identity.model;
  const current=()=>owns()&&!running&&!launchPending&&!protectCheckpoint&&!recoveryPreview&&!rtcChangePending;
  // Validate and own the requested content before the pre-edit save awaits.
  // Plan again from these same private bytes against the current native bank.
  record=parseMeetsRecord(record?.bytes);
  const storage=()=>findMeetsContent(selected,wasm.pixCameraExports());
  const editOwner=Symbol('meets-studio-content');
  meetsEditPending=true;companionPointsOwner=editOwner;
  let edit,applied=false;
  try {
    if(!current()||await saveState(false,editOwner)!==true||!current())
      throw Error('The pre-change game checkpoint did not finish saving.');
    const checkpoint=await getSave(rom);
    if(!checkpoint||checkpoint.id!==rom.id||checkpoint.model!=='on'||checkpoint.romHash!==rom.hash||
       checkpoint.storageRevision!==token.seen?.storageRevision||!current())
      throw Error('The game checkpoint changed. Nothing was installed.');
    await put('meta',{id:'meets-studio-content-backup:'+identity.id,checkpoint},{isCurrent:current});
    if(!current())throw Error('The active pet changed. Nothing was installed.');
    const {flash,state}=storage();
    edit=planMeetsInstall(flash,state,record,copies);
    edit.apply();applied=true;
    if(await saveState(false,editOwner)!==true)throw Error('The game checkpoint did not finish saving.');
  } catch(error) {
    if(applied&&owns())edit.rollback(storage());
    throw error;
  } finally {meetsEditPending=false;companionPointsOwner=null;}
}
// Restore a durable pre-edit checkpoint only while this exact adult slot is closed.
// The full game returns to the backup (not just its inventory or points). The
// discarded interval is not replayed: anchor the restored guest at rollback time.
async function restoreMeetsStudioBackup(kind){
  const rom=activeRom;
  const keys={content:'meets-studio-content-backup:',points:'companion-on-points-backup:'};
  if(KIDS_PLAY||model!=='on'||rom?.model!=='on'||!keys[kind]||
     !/^[a-f0-9]{64}$/i.test(rom.hash)||!supportedOnEdition(Uint8Array.from(rom.hash.match(/../g),b=>parseInt(b,16))))
    throw Error('Select a supported Fairy v057 or Magic v058 game slot.');
  if(core||running||launchPending||rtcChangePending||companionPointsOwner||meetsEditPending)
    throw Error('Save, close and reopen this workspace without launching the pet first.');
  const owner=Symbol('meets-studio-restore');companionPointsOwner=owner;
  const current=()=>!KIDS_PLAY&&model==='on'&&activeRom===rom&&!core&&!running&&!launchPending&&!rtcChangePending&&
    companionPointsOwner===owner&&!$('#workspace').hidden;
  let candidate;
  try{
    const stored=await get('meta',keys[kind]+rom.id),backup=stored?.checkpoint,seen=await getSave(rom);
    const valid=row=>row?.id===rom.id&&row.model==='on'&&row.romHash===rom.hash&&row.storageRevision&&row.state instanceof ArrayBuffer&&row.state.byteLength;
    if(stored?.id!==keys[kind]+rom.id||!valid(backup)||!valid(seen)||!current())
      throw Error('No matching pre-transfer checkpoint is available for this game.');
    if(!confirm('Restore the entire pet to the save before the last '+kind+' change? Later game progress will be replaced. The current checkpoint will be kept as a safety copy.'))return false;
    if(!current())throw Error('The selected game changed. Nothing was restored.');
    await loadWasm();
    if(!current())throw Error('The selected game changed. Nothing was restored.');
    candidate=new wasm.BrowserCore();
    candidate.load(MODELS.on.id,new Uint8Array(rom.rom),0,false);
    const original=new Uint8Array(backup.state);
    await candidate.restore(original);
    const restored=await candidate.save();
    if(!(restored instanceof Uint8Array)||restored.length!==original.length||!restored.every((n,i)=>n===original[i]))
      throw Error('Native checkpoint did not restore byte-for-byte. Nothing was replaced.');
    const next=await restoreMeetsCompanionCheckpoint(await db,{rom,seen,backup,state:restored,capturedAt:Date.now(),isCurrent:current});
    if(!next)throw Error('The save changed or RTC replay is pending. Nothing was replaced.');
    void refreshShelf();return true;
  }finally{candidate?.free();companionPointsOwner=null;}
}
for(const [selector,kind] of [['#meetsRestoreContent','content'],['#meetsRestorePoints','points']]){
  $(selector).onclick=async()=>{
    const button=$(selector),status=$('#meetsRollbackStatus');button.disabled=true;
    try{if(await restoreMeetsStudioBackup(kind))status.textContent='Game checkpoint restored. Launch the selected pet again to verify it.';}
    catch(error){status.textContent=error.message??String(error);}
    finally{button.disabled=false;}
  };
}
// Recover a displaced save via the normal .ppsave import path. Read only the
// explicitly selected adult slot, never a different pet or regional revision.
$('#meetsExportRollbackSafety').onclick=async()=>{
  const status=$('#meetsRollbackStatus'),rom=activeRom;
  const current=()=>!KIDS_PLAY&&model==='on'&&activeRom===rom&&rom?.model==='on'&&
    !$('#workspace').hidden&&!companionPointsOwner&&!rtcChangePending&&!launchPending;
  try{
    if(!current()||!rom||!/^[a-f0-9]{64}$/i.test(rom.hash)||!supportedOnEdition(Uint8Array.from(rom.hash.match(/../g),b=>parseInt(b,16))))
      throw Error('Select a supported Fairy v057 or Magic v058 game slot.');
    const prefix='meets-studio-rollback-safety:'+rom.id;
    const database=await db;
    const keys=await new Promise((resolve,reject)=>{
      const req=database.transaction('meta','readonly').objectStore('meta').getAllKeys(IDBKeyRange.bound(prefix+':',prefix+':\uffff'));
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    const pointer=await get('meta',prefix);
    if(!current())throw Error('The selected game changed.');
    if(!keys.length)throw Error('No displaced game checkpoint is available.');
    // Latest first. Earlier per-revision snapshots are available by selecting
    // a numbered entry in the explicit recovery picker; no other saves are read.
    const ordered=[pointer?.latestKey,...keys.filter(k=>k!==pointer?.latestKey)].filter(k=>typeof k==='string'&&keys.includes(k));
    const choice=ordered.length===1?'1':prompt('Choose a recovery copy: 1 = latest; 2–'+ordered.length+' = earlier saved revisions. Enter the number to export.','1');
    if(choice===null)return;
    const index=Number(choice)-1;if(!Number.isInteger(index)||index<0||index>=ordered.length)throw Error('Choose a listed recovery copy.');
    const key=ordered[index],stored=await get('meta',key),row=stored?.checkpoint;
    if(!current()||stored?.id!==key||row?.id!==rom.id||row.model!=='on'||row.romHash!==rom.hash||
       key!==prefix+':'+row.storageRevision||!(row.state instanceof ArrayBuffer)||!row.state.byteLength)
      throw Error('No matching recovery checkpoint is available.');
    download(new Blob([row.state],{type:'application/octet-stream'}),rom.name+'.rollback-safety-'+row.storageRevision+'.ppsave');
    status.textContent='Recovery checkpoint exported. Use Save & backups → Import to restore this copy.';
  }catch(error){status.textContent=error.message??String(error);}
};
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

$('#saveNow').onclick = () => saveState().catch((error) => toast(error.message));
$('#saveMeta').onclick = async () => {
  const rom = activeRom;
  if (!rom) return toast('Launch a ROM and save a checkpoint first');
  const meta = {points:Number($('#points').value)||0,character:$('#character').value};
  const selected={id:rom.id,hash:rom.hash,model:rom.model,name:rom.name};
  const current=()=>activeRom?.id===selected.id&&activeRom?.hash===selected.hash&&activeRom?.model===selected.model;
  try {
    // Notes edit only metadata on the current transactional save row; never
    // copy an earlier state over a more recent checkpoint.
    const next=await updateCheckpointMeta(await db,selected,meta,{isCurrent:current});
    return toast(next?'Save metadata updated':'Launch a ROM and save a checkpoint first');
  } catch (error) { toast(error.message); }
};
$('#exportSave').onclick = async () => {
  if(!activeRom)return toast('No checkpoint to export');
  const selected={id:activeRom.id,hash:activeRom.hash,model:activeRom.model,name:activeRom.name};
  const current=()=>activeRom?.id===selected.id&&activeRom?.hash===selected.hash&&activeRom?.model===selected.model&&activeRom?.name===selected.name;
  try{
    const record=await getSave(selected);if(!current())return toast('Game selection changed. Nothing downloaded.');
    if(!record)return toast('No checkpoint to export');
    download(new Blob([record.state], { type: 'application/octet-stream' }), `${selected.name}.ppsave`);
  }catch(error){toast(error.message);}
};
$('#exportColorOriginal').onclick=async()=>{
  const rom=activeRom;
  if(!rom||!normalColorModel(rom.model))return;
  const old=await get('saves','color-legacy-original:'+rom.id);
  if(activeRom!==rom)return;
  if(!(old?.state instanceof ArrayBuffer)||old.romHash!==rom.hash||old.model!==rom.model)
    return toast('No original color save backup is available yet.');
  download(new Blob([old.state],{type:'application/octet-stream'}),rom.name+'.original.ppsave');
};
$('#exportNativeImportOriginal').onclick=async()=>{
  const rom=activeRom;
  if(!rom||KIDS_PLAY||!supportsNativeCheckpointImport(rom.model))return;
  const selected={id:rom.id,model:rom.model,hash:rom.hash,name:rom.name};
  const current=()=>activeRom===rom&&activeRom.id===selected.id&&activeRom.model===selected.model&&
    activeRom.hash===selected.hash&&model===selected.model;
  try{
    const pointer=await get('saves',nativeImportBackupPointer(selected.id));
    if(!current())throw Error('Game selection changed. Nothing downloaded.');
    if(pointer?.kind!=='native-import-original-pointer'||pointer.model!==selected.model||pointer.romHash!==selected.hash||
       typeof pointer.backupId!=='string'||!pointer.backupId.startsWith(nativeImportBackupPrefix(selected.id)))
      throw Error('No pre-import backup is available for this game.');
    const backup=await get('saves',pointer.backupId);
    if(!current())throw Error('Game selection changed. Nothing downloaded.');
    if(backup?.id!==pointer.backupId||backup.kind!=='native-import-original'||
       (backup.originalId!==selected.id&&backup.originalId!==selected.hash)||
       backup.model!==selected.model||backup.romHash!==selected.hash||!(backup.state instanceof ArrayBuffer))
      throw Error('The pre-import backup could not be verified.');
    download(new Blob([backup.state],{type:'application/octet-stream'}),selected.name+'.before-import.ppsave');
  }catch(error){toast(error.message);}
};
$('#exportParadiseOriginal').onclick=async()=>{
  const rom=activeRom;
  if(!rom||rom.model!=='paradise')return;
  const selected={id:rom.id,model:rom.model,hash:rom.hash,name:rom.name};
  const current=()=>activeRom?.id===selected.id&&activeRom?.model===selected.model&&activeRom?.hash===selected.hash;
  try {
    const pointer=await get('saves','paradise-import-original-latest:'+selected.id);
    if(!current())throw Error('Game selection changed. Nothing downloaded.');
    if(pointer?.model!==selected.model||pointer.romHash!==selected.hash||typeof pointer.backupId!=='string'||!pointer.backupId.startsWith('paradise-import-original:'+selected.id+':'))
      throw Error('No pre-import Paradise backup is available yet.');
    const backup=await get('saves',pointer.backupId);
    if(!current())throw Error('Game selection changed. Nothing downloaded.');
    if(backup?.originalId!==selected.id&&backup?.originalId!==selected.hash||backup?.model!==selected.model||backup.romHash!==selected.hash||!(backup.state instanceof ArrayBuffer))
      throw Error('The pre-import Paradise backup could not be verified.');
    download(new Blob([backup.state],{type:'application/octet-stream'}),selected.name+'.before-import.ppsave');
  }catch(error){toast(error.message);}
};
const saveImportLocked=()=>Boolean(KIDS_PLAY||window.TamaKidsRoute?.locked||window.TamaKidsRoute?.redirect);
const canImportSaveHere=()=>activeRom?.model===model&&Object.hasOwn(MODELS,model)&&
  (model==='paradise'||supportsNativeCheckpointImport(model));
$('#importSave').onclick = () => {
  if(saveImportLocked())return toast('Import game backups in Regular Mode.');
  if(!canImportSaveHere())return toast('File import is not supported here. Select a matching game.');
  $('#saveFile').click();
};
$('#saveFile').onchange = async (event) => {
  try {
    if(saveImportLocked())throw Error('Import game backups in Regular Mode.');
    const file = event.target.files[0]; if (!file) return;
    if(!canImportSaveHere())throw Error('File import is not supported here. Select a matching game.');
    if(companionPointsOwner||rootDeparturePending)throw Error('Wait for the current game checkpoint action to finish.');
    const rom = activeRom, which = model, session = core;
    if(which==='paradise'){
      const selected={id:rom.id,model:rom.model,hash:rom.hash,name:rom.name};
      const bytes=new Uint8Array(rom.rom).slice();
      const current=()=>!saveImportLocked()&&core===session&&activeRom===rom&&activeRom?.id===selected.id&&activeRom?.hash===selected.hash&&activeRom?.model===selected.model&&model===which&&!launchPending&&!rtcChangePending&&!labNavigationPending&&!rootDeparturePending&&!paradiseLongController&&!protectCheckpoint&&!recoveryPreview&&!$('#workspace').hidden;
      if(!current())throw Error('Finish the current Paradise action before importing.');
      const seen=await getSave(selected);
      if(!current())throw Error('Device changed. Import again.');
      const state=new Uint8Array(await file.arrayBuffer());
      if(!current())throw Error('Device changed. Import again.');
      const token=session&&paradiseSessions.get(session);
      const replace=async()=>{
        if(!current())throw Error('Device changed. Import again.');
        const [paired]=await Promise.all([get('keys',selected.hash),loadWasm()]);
        const key=paired?parseInt(paired.hex,16):null;
        const candidate=new wasm.BrowserCore();
        try{
          if(!current())throw Error('Device changed. Import again.');
          candidate.load(MODELS.paradise.id,bytes,key??0,key!==null);
          candidate.set_rom_name(selected.name);
          await candidate.restore(state);
          const next=await importParadiseCheckpoint(await db,{rom:selected,seen,state:await candidate.save(),isCurrent:current});
          if(!next)throw Error('Checkpoint changed. The stored save was kept.');
          if(session&&current())stop({save:false});
        }finally{candidate.free();}
      };
      const work=token?token.tail.then(replace):replace();
      if(token)token.tail=work.catch(()=>{});
      await work;toast('Save imported. Launch Paradise to play it.');return;
    }
    if(supportsNativeCheckpointImport(which)){
      const selected=Object.freeze({id:rom.id,model:rom.model,hash:rom.hash,name:rom.name});
      const sharedRuntime=classicClockModel(which)||which==='on';
      if(sharedRuntime&&session)throw Error('Save and leave this game before importing. The separate import check must not replace a running game.');
      const current=()=>!saveImportLocked()&&activeRom===rom&&activeRom.id===selected.id&&activeRom.hash===selected.hash&&
        activeRom.model===selected.model&&selected.model===which&&model===which&&core===session&&
        !launchPending&&!rtcChangePending&&!labNavigationPending&&!rootDeparturePending&&!companionPointsOwner&&!companionPointsBusy&&
        !meetsEditPending&&!protectCheckpoint&&!recoveryPreview&&!$('#workspace').hidden;
      if(!current())throw Error('Finish the current game action before importing.');
      const firmware=new Uint8Array(rom.rom).slice();
      const review=await reviewNativeCheckpointImport({rom:selected,load:getSave,isCurrent:current});
      const state=new Uint8Array(await file.arrayBuffer());
      if(!current())throw Error('Device changed. Import again.');
      const token=session&&(t7NormalModel(which)?t7NormalSessions:which==='fouru'?fouruSessions:normalColorSessions).get(session);
      const replace=async()=>{
        if(!current())throw Error('Device changed. Import again.');
        let candidate;
        try{
          if(t7NormalModel(which)){
            candidate=await createNormalT7Core(selected,firmware,state);
          }else if(which==='fouru'){
            candidate=await createFouruClockCore(firmware);
          }else if(normalColorModel(which)){
            candidate=await createNormalColorCore(which,firmware);
          }else{
            await loadWasm();
            if(!current())throw Error('Device changed. Import again.');
            candidate=new wasm.BrowserCore();
            candidate.load(MODELS[which].id,firmware,0,false);
          }
          if(!current())throw Error('Device changed. Import again.');
          if(!t7NormalModel(which))await candidate.restore(state);
          // Retain Color's legacy-import representation. T7 and 4U keep
          // existing native recapture; only 4U already anchors at import time.
          const verified=normalColorModel(which)?state:await candidate.save();
          const database=await db;
          if(!current())throw Error('Device changed. Import again.');
          const next=await review.commit(database,verified,which==='fouru'?{capturedAt:Date.now()}:undefined);
          if(!next)throw Error('Checkpoint changed. The stored save was kept.');
          if(!current())return false;
          if(session)stop({save:false});
          return true;
        }finally{candidate?.free();}
      };
      const work=token?token.tail.then(replace):replace();
      if(token)token.tail=work.catch(()=>{});
      if(await work)toast('Save imported. Launch the device to play it.');
      return;
    }
    throw Error('File import is not supported here. Select a matching game.');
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
  clearFrames(); activeRom = null; refreshCompanion(); await refreshLibrary(); await updateCount(); toast('Local library cleared');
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
  void refreshPixShelf();
}
// Query Pix status from the same public library used by the Pix workspace.
function readPixShelf() {
  return new Promise(resolve => {
    const req = indexedDB.open(DB_NAME);
    req.onupgradeneeded = () => req.transaction.abort(); // Do not create a library just to inspect it.
    req.onerror = req.onblocked = () => resolve(null);
    req.onsuccess = () => {
      const library = req.result;
      if (!library.objectStoreNames.contains('roms') || !library.objectStoreNames.contains('saves')) {
        library.close(); resolve(null); return;
      }
      const range = IDBKeyRange.bound('pix:', 'pix:\uffff');
      const tx = library.transaction(['roms','saves'],'readonly');
      const roms = tx.objectStore('roms').getAllKeys(range), saves = tx.objectStore('saves').getAllKeys(range);
      tx.oncomplete = () => {
        library.close();
        const saved = new Set(saves.result);
        resolve({count:roms.result.length, checkpoint:roms.result.some(key=>saved.has(key))});
      };
      tx.onabort = () => { library.close(); resolve(null); };
    };
  });
}
let pixShelfGeneration = 0;
async function refreshPixShelf() {
  const generation=++pixShelfGeneration;
  const result=await readPixShelf().catch(()=>null);
  if(generation!==pixShelfGeneration) return;
  const count=result?.count??0;
  $('#pixRomStatus').textContent=count
    ? String(count)+' ROM'+(count===1?'':'S')+(result.checkpoint?' · CHECKPOINT':'')
    : 'NO ROM YET';
}
window.addEventListener('pageshow',()=>{void refreshPixShelf();});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && !$('#home').hidden) void refreshPixShelf();
});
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
  if(!KIDS_PLAY&&isPix(rom.model)){
    if(await leaveRootGame())location.assign('./tests/pix/?device='+encodeURIComponent(rom.id));
    return;
  }
  if(!await openWorkspace(rom.model))return; await selectRom(rom);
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
const routedModel=typeof modelQuery==='string'&&Object.hasOwn(MODELS,modelQuery)?modelQuery:null;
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
  // Don't age out guest voices behind the browser's Kids Mode sound lock.
  if (KIDS_PLAY && (audioMuted || audioContext?.state !== 'running')) {
    if (paradiseAudioVoices.size || paradiseVoiceState.size) stopParadiseVoices();
    return;
  }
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
document.querySelectorAll('.device').forEach((button) => button.addEventListener('click', () => { void resumeAudio(); }));
const durableClockModel=()=>durableModel(model);
const fouruClose = createCloseCheckpoint({enabled:session=>session===core&&durableClockModel()&&Boolean(activeRom),save:()=>saveState(false)});
window.addEventListener('pagehide', () => { if (core && durableClockModel()) { stopParadiseVoices(); void fouruClose.pagehide(core); return; } core?.setActive?.(false,emulationSpeed); stopParadiseVoices(); if (core && activeRom) saveState(false).catch(() => {}); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseAllButtons(); clearPixTouch(); core?.setActive?.(false,emulationSpeed);
    if (core && durableClockModel()) void fouruClose.hide(core);
    else if (core && activeRom) saveState(false).catch(() => {});
  } else { fouruClose.show(); last = performance.now(); core?.setActive?.(running,emulationSpeed); void refreshShelf(); }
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
  if (step.view==='paradise' && ($('#workspace').hidden || model!=='paradise')&&!await openWorkspace('paradise'))return;
  if (renderId!==tourRenderId) return;
  if(step.view==='home'&&$('#home').hidden){if(!await leaveRootGame())return;show('home');}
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
    if(!await openWorkspace(play.model)||!await selectRom(rom))throw Error('Game selection was not confirmed. Try opening your Tama again.');await launchDevice();
  })().catch(error=>shell.show(error.message));
}else{

if (location.hash==='#my-lab') openLab();
if (routedModel && !routedDevice) void openWorkspace(routedModel);
try {
  if (!labFrame && !routedDevice && !routedModel && !localStorage.getItem(TOUR_KEY)) {
    localStorage.setItem(TOUR_KEY, 'seen');
    void renderTutorial();
  }
} catch { if (!labFrame && !routedDevice && !routedModel) void renderTutorial(); }
}

function parkSmartRtc(){
  if(!smartSession)return;
  releaseAllButtons();void smartSession.suspendForAway();
}
window.addEventListener('pagehide',parkSmartRtc);
window.addEventListener('pageshow',event=>{if(event.persisted&&smartSession&&!document.hidden)void smartSession.returnFromAway(smartPlaying);});
document.addEventListener('visibilitychange',()=>{
  if(!smartSession)return;
  if(document.hidden)parkSmartRtc();else void smartSession.returnFromAway(smartPlaying);
});
