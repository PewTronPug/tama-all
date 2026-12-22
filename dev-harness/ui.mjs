import {createStockRun,openStockRun,deleteStockRun,harnessDbName} from './stock.mjs';
if(window.TamaKidsRoute?.redirect||window.TamaKidsRoute?.locked||window.TamaKidsRoute?.play)throw Error('Developer harness is adult-only.');
const $=id=>document.getElementById(id);let game=null,playing=false,pending=false,last=0,frameHandle=0,selectedFile=null;
const status=text=>$('status').textContent=text;
function showReceipt(r){$('receipt').value=JSON.stringify(r,null,2);}
function paint(){if(!game)return;const {width,height,rgba}=game.frame();const c=$('lcd');if(c.width!==width||c.height!==height){c.width=width;c.height=height;}if(rgba.length===width*height*4)c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba),width,height),0,0);}
function pause(){playing=false;cancelAnimationFrame(frameHandle);game?.input(0);}
function loop(now){if(!playing||!game)return;try{game.tick(Math.min(50000,(now-last)*1000));last=now;paint();frameHandle=requestAnimationFrame(loop);}catch(e){pause();status(e.message);}}
function render(){if(!game)return;$('stock').hidden=false;const s=game.receipt.stage;showReceipt(game.receipt);$('stage').textContent=game.receipt.edition+' · '+s;$('advance').textContent=({setup:'Install test wallpaper and save','wallpaper-observed':'Add exactly 25 Gotchi Points','points-observed':'Restore the complete baseline checkpoint'})[s]??'Complete current step first';$('advance').disabled=!['setup','wallpaper-observed','points-observed'].includes(s);$('observe').disabled=!s.endsWith('-witness');$('reload').disabled=!s.endsWith('-cold');paint();}
async function action(fn){if(pending)return;pause();pending=true;try{await fn();}catch(e){status(e.message??String(e));if(game)showReceipt(game.receipt);}finally{pending=false;}}
async function load(id){game?.close();game=null;try{game=await openStockRun(id);render();status('Disposable guest opened. Native verification remains pending.');}catch(e){$('stock').hidden=false;showReceipt({mode:'STOCK DIAGNOSTIC ONLY',runId:id,verifiedInGame:false,transferLocksGranted:0,status:'BLOCKED',error:e.message});throw e;}}
$('firmware').onchange=()=>{selectedFile=$('firmware').files?.[0]??null;};
$('dropzone').addEventListener('dragover',e=>e.preventDefault());
$('dropzone').addEventListener('drop',e=>{e.preventDefault();if(pending)return;const files=e.dataTransfer?.files;if(files?.length!==1){selectedFile=null;$('firmware').value='';status('Drop exactly one authorized firmware file.');return;}selectedFile=files[0];$('firmware').value='';status('File selected locally. Confirm authorization and import.');});
$('import').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Delete or finish the existing disposable run first.');
 const f=selectedFile??$('firmware').files?.[0];if(!f||f.size!==8*1024*1024)throw Error('Select an exact 8 MiB authorized dump.');if(!$('authorized').checked)throw Error('Confirm authorization before importing.');
 const id=await createStockRun(new Uint8Array(await f.arrayBuffer()),$('edition').value,{authorized:true});location.hash=id;await load(id);$('firmware').value='';selectedFile=null;$('importStatus').textContent='Firmware fingerprint accepted into an isolated test database.';
});
$('play').onclick=()=>{if(!pending&&game&&!playing){playing=true;last=performance.now();frameHandle=requestAnimationFrame(loop);}};$('pause').onclick=pause;
for(const button of document.querySelectorAll('[data-mask]')){const release=()=>game?.input(0);button.addEventListener('pointerdown',e=>{if(!game||pending)return;e.preventDefault();button.setPointerCapture(e.pointerId);game.input(Number(button.dataset.mask));});for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);}
$('advance').onclick=()=>void action(async()=>{
 if(!game)throw Error('No authorized disposable game is running.');const stage=game.receipt.stage;
 if(stage==='setup'){
  if(!confirm('Has the real disposable pet finished setup and saved? This test changes only this disposable game.'))return;
  // A distinctive generated checker pattern, not a copyrighted stock item.
  const rgba=new Uint8ClampedArray(128*128*4);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;rgba.set(((x>>4)^(y>>4))&1?[30,140,200,255]:[255,224,90,255],i);}
  await game.wallpaper(rgba);
 }else if(stage==='wallpaper-observed')await game.points();
 else if(stage==='points-observed'){if(!confirm('Restore the entire disposable game to its original baseline?'))return;await game.rollback();}
 render();status('Checkpoint saved. Use Cold reload diagnostic page before the next observation.');
});
$('observe').onclick=()=>void action(async()=>{if(!game)throw Error('No authorized disposable game is running.');const kind=game.receipt.stage.replace('-witness','');await game.witness(kind,$('witness').value);$('witness').value='';render();status('Operator LCD observation recorded. Independent D2 sign-off remains required.');});
$('reload').onclick=()=>{if(!pending&&game?.receipt.stage.endsWith('-cold')){pause();game.close();game=null;location.reload();}};
$('discard').onclick=()=>void action(async()=>{const id=game?.id??location.hash.slice(1);if(!id||!confirm('Delete this disposable diagnostic database only?'))return;harnessDbName(id);game?.close();game=null;await deleteStockRun(id);history.replaceState(null,'',location.pathname);$('stock').hidden=true;status('Disposable diagnostic database deleted. Normal games untouched.');});
$('synthetic').onclick=()=>void action(async()=>{const {runSyntheticDiagnostics}=await import('./synthetic.mjs');const r=await runSyntheticDiagnostics({});showReceipt(r);status('Synthetic diagnostic finished. No transfer gates unlocked.');});
$('pixSynthetic').onclick=()=>void action(async()=>{const {runPixSyntheticBoundaryTests}=await import('./pix-optical-boundary.mjs');const r=runPixSyntheticBoundaryTests();showReceipt(r);status('Synthetic optical boundaries checked. No camera access or transfer gates unlocked.');});
$('psSynthetic').onclick=()=>void action(async()=>{const {runPsSyntheticBoundaryTests}=await import('./ps-boundary.mjs');const r=await runPsSyntheticBoundaryTests();showReceipt(r);status('Synthetic P’s IR/Pierce routes checked. No native transfer or unlock.');});
$('nfcSynthetic').onclick=()=>void action(async()=>{const {runNfcSyntheticDiagnostics}=await import('./nfc-fixture-boundary.mjs');const {runFouruCatalogIsolationChecks}=await import('../companion/devices/fouru-native-boundary.mjs');const r=await runNfcSyntheticDiagnostics();showReceipt({stamp:'SYNTHETIC TEST ONLY',unlocks:false,checkpoints:r,catalog:runFouruCatalogIsolationChecks()});status('4U/4U+ synthetic native restore boundaries checked. No NFC transfers or unlocks.');});
$('nfcAdmit').onclick=()=>void action(async()=>{const model=$('nfcModel').value,rom=$('nfcRom').files?.[0],save=$('nfcSave').files?.[0];if(!$('nfcAuthorized').checked)throw Error('Confirm disposable authorized firmware and checkpoint.');if(!rom||rom.size!==8*1024*1024||!save||save.size>16*1024*1024)throw Error('Select exact 8 MiB firmware and a bounded full checkpoint.');const {admitNfcCheckpointFixture}=await import('./nfc-fixture-boundary.mjs');try{const r=await admitNfcCheckpointFixture({expectedModel:model,approvedIdentity:{model,sha256:$('nfcHash').value.trim().toLowerCase()},firmware:new Uint8Array(await rom.arrayBuffer()),checkpoint:new Uint8Array(await save.arrayBuffer()),fixtureMode:'authorized-stock-diagnostic',authorized:true});showReceipt(r);status('Isolated native restore accepted, not NFC or stock feature proof.');}catch(e){showReceipt({stamp:'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model,unlocks:false,stockVerified:false,error:e.message});throw e;}finally{$('nfcRom').value=$('nfcSave').value='';}});
$('smartSynthetic').onclick=()=>void action(async()=>{const {runSmartSyntheticBoundaryTests}=await import('./smart-boundary.mjs');const r=await runSmartSyntheticBoundaryTests();showReceipt(r);status('Smart synthetic card/NOR boundaries checked. No card installed or transfer unlocked.');});
$('paradiseSynthetic').onclick=()=>void action(async()=>{const {runParadiseSyntheticBoundaryTests}=await import('./paradise-uart-boundary.mjs');showReceipt(runParadiseSyntheticBoundaryTests());status('Paradise / My Lab synthetic UART boundaries checked. No transfers unlocked.');});
$('irNativeSynthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated IR fixture.');
 const {runArchivedIrWasmFixture}=await import('./ir-wasm-runner.mjs');
 const response=await fetch(new URL('./ir-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated IR fixture is unavailable.');
 const r=await runArchivedIrWasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Original C IR timing assertions passed on generated MMIO. No stock transfer unlocked.');
});
$('t7FigureNativeSynthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated figure fixture.');
 const {runArchivedT7FigureWasmFixture}=await import('./t7-figure-wasm-runner.mjs');
 const response=await fetch(new URL('./t7-figure-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated figure fixture is unavailable.');
 const r=await runArchivedT7FigureWasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Original Tama-Go figure SPI and checkpoint guard assertions passed on generated media. No stock transfer unlocked.');
});
$('pn512NativeSynthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated PN512 fixture.');
 const {runArchivedPn512WasmFixture}=await import('./pn512-wasm-runner.mjs');
 const response=await fetch(new URL('./pn512-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated PN512 fixture is unavailable.');
 const r=await runArchivedPn512WasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Experimental 4U PN512 UART register assertions and 64 explicitly generated RX bytes passed. No RF or stock transfer verified.');
});
$('smartCardNativeSynthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated Smart card fixture.');
 const {runArchivedSmartCardWasmFixture}=await import('./smart-card-wasm-runner.mjs');
 const response=await fetch(new URL('./smart-card-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated Smart card fixture is unavailable.');
 const r=await runArchivedSmartCardWasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Original Smart card SPI assertions passed on generated blank media. No stock card or active-pet replacement verified.');
});
$('plusGpioNativeSynthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated Plus Color fixture.');
 const {runArchivedPlusColorGpioWasmFixture}=await import('./plus-color-gpio-wasm-runner.mjs');
 const response=await fetch(new URL('./plus-color-gpio-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated Plus Color fixture is unavailable.');
 const r=await runArchivedPlusColorGpioWasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Plus Color generated GPIO edge timing passed. No IR packet or stock transfer verified.');
});
$('fouruPlusPn512Synthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated 4U+ PN512 fixture.');
 const {runArchivedFouruPlusPn512WasmFixture}=await import('./fouruplus-pn512-wasm-runner.mjs');
 const response=await fetch(new URL('./fouruplus-pn512-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated 4U+ PN512 fixture is unavailable.');
 const r=await runArchivedFouruPlusPn512WasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Separate 4U+ UART register fixture and 23 explicit generated bytes passed. No RF or stock transfer verified.');
});
$('labUartNativeSynthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated UART fixture.');
 const {runArchivedParadiseUartWasmFixture}=await import('./paradise-uart-wasm-runner.mjs');
 const response=await fetch(new URL('./paradise-uart-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated UART fixture is unavailable.');
 const r=await runArchivedParadiseUartWasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Original Paradise / My Lab local UART pair carried generated bytes without loss. No stock game transfer verified.');
});
$('pixDmaNativeSynthetic').onclick=()=>void action(async()=>{
 if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before running the generated Pix fixture.');
 const {runArchivedPixDmaWasmFixture}=await import('./pix-dma-wasm-runner.mjs');
 const response=await fetch(new URL('./pix-dma-generated-fixture.wasm',import.meta.url));if(!response.ok)throw Error('Pinned generated Pix DMA fixture is unavailable.');
 const r=await runArchivedPixDmaWasmFixture(new Uint8Array(await response.arrayBuffer()));showReceipt(r);status('Original Pix generated DMA memory assertions passed. No active stock scanner or Pix Party verified.');
});
$('mealInspect').onclick=()=>void action(async()=>{
 const model=$('mealModel').value,fixtureMode=$('mealMode').value,slot=Number($('mealSlot').value),rom=$('mealRom').files?.[0],save=$('mealSave').files?.[0],record=$('mealRecord').files?.[0];
 try{
  if(game||location.hash)throw Error('Close the existing disposable stock diagnostic before inspecting a meal slot.');
  if(!$('mealAuthorized').checked)throw Error('Confirm authorization for disposable files.');
  if(!rom||rom.size!==8*1024*1024||!save||save.size>16*1024*1024||!record||record.size>16*1024*1024)throw Error('Choose exact 8 MiB firmware, bounded full checkpoint and meal download.');
  if(!$('mealSlot').value)throw Error('Select a meal slot (0–19).');
  const firmwareHash=$('mealHash').value.trim().toLowerCase();
  const {inspectColorMealSlot}=await import('./color-meal-slot-inspector.mjs');
  const r=await inspectColorMealSlot({model,slot,firmwareHash,rom:new Uint8Array(await rom.arrayBuffer()),checkpoint:new Uint8Array(await save.arrayBuffer()),record:new Uint8Array(await record.arrayBuffer()),disposableAuthorized:true,fixtureMode});
  showReceipt(r);status('Read-only slot inspection: '+r.status+'. No guest install or transfer verified.');
 }catch(e){showReceipt({stamp:fixtureMode==='synthetic'?'SYNTHETIC TEST ONLY':'STOCK DIAGNOSTIC ONLY — D2 ACCEPTANCE REQUIRED',model,slot,acceptedByGuest:false,installed:false,stockVerified:false,unlocks:false,error:e.message});throw e;}
 finally{for(const id of ['mealRom','mealSave','mealRecord'])$(id).value='';}
});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('receipt').value);status('Diagnostic receipt copied.');}catch{ $('receipt').select();status('Select and copy the receipt text.');}};
$('download').onclick=()=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([$('receipt').value],{type:'application/json'}));a.href=u;a.download='tama-all-diagnostic-receipt.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
window.addEventListener('pagehide',()=>{pause();game?.close();game=null;});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
if(location.hash){$('stock').hidden=false;void action(()=>load(location.hash.slice(1)));}
