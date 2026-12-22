"""Chromium transient save failure, explicit resume, cold launch and rollback; generated worker only."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[1]
PROBE="""
window.setupGenerated=async which=>{
 const id=which+':transient',hash='generated-'+which,rom={id,model:which,hash,name:'Generated',bytes:1,rom:Uint8Array.of(1).buffer};
 const row={id,model:which,romHash:hash,state:Uint8Array.of(14).buffer,meta:{},pixStorageRevision:'11111111-1111-4111-8111-111111111111',pixClockThrough:Date.now()};
 await put('roms',rom);await put('saves',row);activeRom=rom;running=true;protectCheckpoint=false;let calls=0;
 core={isPixWorker:true,clearInput(){},setActive(){},frame:()=>null,wakes:()=>0,takeAudio:()=>[],saveClockCheckpoint:async()=>{
  if(++calls===1)throw Error('generated transient checkpoint failure');
  return {state:Uint8Array.of(31),capturedAt:Date.now()};
 }};
 pixSaveSessions.set(core,{seen:row,tail:Promise.resolve()});requestAnimationFrame=()=>0;show('workspace');
};
window.visibilityGenerated=hidden=>{Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
 document.dispatchEvent(new Event('visibilitychange'));return Boolean(pixHiddenGap?.capture);};
window.generatedRead=async id=>{const r=await get('saves',id);return [new Uint8Array(r.state)[0],r.pixStorageRevision,r.pixClockThrough??null];};
"""
WORKER="""self.onmessage=({data})=>{
 if(data.kind==='init')postMessage({kind:'reply',id:data.id,out:{width:128,height:128}});
 if(data.kind==='restore'){
  const v=data.state[0];
  if(v===14||v===31){postMessage({kind:'warning',message:'generated native substitute restored '+v});postMessage({kind:'reply',id:data.id,out:true})}
  else postMessage({kind:'reply',id:data.id,error:'generated wrong model fixture'});
 }
};"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start()
 origin=f'http://127.0.0.1:{server.server_port}'
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox'])
 for model in ('pix','pixparty'):
  c=browser.new_context(service_workers='block',viewport={'width':390,'height':844})
  c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
  page=c.new_page()
  page.route('**/tests/pix/app.js?*',lambda r:r.fulfill(content_type='text/javascript',body=(ROOT/'tests/pix/app.js').read_text()+PROBE))
  page.route('**/tests/pix/pix-worker-engine.mjs*',lambda r:r.fulfill(content_type='text/javascript',body=WORKER))
  page.goto(origin+'/tests/pix/?model='+model)
  page.evaluate('setupGenerated',model)
  assert page.evaluate('visibilityGenerated(true)')
  page.evaluate('visibilityGenerated(false)')
  expect(page.locator('#pixSaveMessage')).to_contain_text('Checkpoint not confirmed')
  id=model+':transient'
  initial=page.evaluate('generatedRead',id)
  assert initial[0]==14 and initial[1]=='11111111-1111-4111-8111-111111111111',initial
  page.locator('#play').evaluate('(b)=>b.click()')
  expect(page.locator('#pixSaveMessage')).to_contain_text('Resumed without applying offline time.')
  page.locator('#saveNow').evaluate('(b)=>b.click()')
  expect(page.locator('#toast')).to_contain_text('Checkpoint saved locally')
  saved=page.evaluate('generatedRead',id)
  assert saved[0]==31 and saved[1]!=initial[1] and saved[2]>=initial[2],saved
  page.goto(origin+'/tests/pix/?device='+model+'%3Atransient')
  expect(page.locator('#activeRom')).to_contain_text('Generated')
  assert page.evaluate('generatedRead',id)==saved
  # Disable offline replay for cold boot: the stub intentionally implements no RTC physics.
  page.evaluate("""async id=>{const m=await import('/rtc-offline-settings.mjs');m.setOfflineRtcPaused(id.split(':')[0],id,true)}""",id)
  with page.expect_console_message(predicate=lambda msg:'generated native substitute restored 31' in msg.text):
   page.locator('#launch').click()
  expect(page.locator('#status')).to_contain_text('EMULATOR RUNNING')
  def import_byte(v):
   page.locator('#saveFile').set_input_files({'name':'generated.ppsave','mimeType':'application/octet-stream','buffer':bytes([v])})
  import_byte(99)
  expect(page.locator('#toast')).to_contain_text('generated wrong model fixture')
  assert page.evaluate('generatedRead',id)==saved
  import_byte(14)
  expect(page.locator('#toast')).to_contain_text('Save imported')
  recovered=page.evaluate('generatedRead',id)
  assert recovered[0]==14 and recovered[1]!=saved[1] and recovered[2] is None,recovered
  page.reload()
  assert page.evaluate('generatedRead',id)==recovered
  print(f'PASS {model}: branch-hit transient quarantine, explicit resume/save, cold load of 31, mismatch refusal, exact rollback 14 persists. Generated worker only.',flush=True)
  c.close()
 browser.close()
