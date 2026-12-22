"""Software-only: actual standalone UI/lifecycle and IndexedDB, generated worker state."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROBE = """
window.generatedQuarantine = async (which) => {
  const id=which+':generated-quarantine',hash='generated-'+which;
  const rom={id,model:which,hash,name:'Generated',bytes:1,rom:Uint8Array.of(0).buffer};
  const baseline={id,model:which,romHash:hash,pixStorageRevision:'11111111-1111-4111-8111-111111111111',
    pixClockThrough:123,state:Uint8Array.of(14).buffer,meta:{}};
  const peer={...baseline,pixStorageRevision:'22222222-2222-4222-8222-222222222222',state:Uint8Array.of(22).buffer};
  await put('saves',peer);
  activeRom=rom;protectCheckpoint=false;running=true;
  const trace=[];
  const worker={isPixWorker:true,clearInput(){},setActive:v=>trace.push(v),wakes:()=>0,frame:()=>null,
    takeAudio:()=>[],saveClockCheckpoint:async()=>({state:Uint8Array.of(31),capturedAt:Date.now()})};
  core=worker;previousWorkerFrame=null;pixSaveSessions.set(worker,{seen:baseline,tail:Promise.resolve()});
  let hidden=false;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
  window.requestAnimationFrame=()=>0;
  show('workspace');
  return {booted:true};
};
window.fireGeneratedVisibility=(hidden)=>{
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
  document.dispatchEvent(new Event('visibilitychange'));
  return Boolean(pixHiddenGap?.capture);
};
window.readGeneratedQuarantine=async ()=>{
  const row=await get('saves',activeRom.id);
  return {running,quarantined:pixWriteQuarantine===core,revision:row.pixStorageRevision,
    byte:new Uint8Array(row.state)[0],worker:core?.isPixWorker===true};
};
"""
with ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=ROOT)) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    for model in ('pix','pixparty'):
        context=browser.new_context(service_workers='block', viewport={'width':390,'height':844})
        context.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
        page=context.new_page()
        page.route('**/tests/pix/app.js?*',lambda route:route.fulfill(content_type='text/javascript',
            body=(ROOT/'tests/pix/app.js').read_text()+PROBE))
        page.goto(f'{origin}/tests/pix/?model={model}')
        page.evaluate('generatedQuarantine',model)
        assert page.evaluate('fireGeneratedVisibility(true)'), (model,'did not hit exact capture branch')
        page.evaluate('fireGeneratedVisibility(false)')
        expect(page.locator('#pixSaveMessage')).to_have_text('Checkpoint not confirmed. Your game is paused. Press Play to resume without offline catch-up.')
        quarantined=page.evaluate('readGeneratedQuarantine()')
        assert quarantined==dict(running=False,quarantined=True,revision='22222222-2222-4222-8222-222222222222',byte=22,worker=True),quarantined
        page.locator('#saveNow').evaluate('(button)=>button.click()')
        expect(page.locator('#toast')).to_contain_text('Press Play to resume before saving.')
        assert page.evaluate('readGeneratedQuarantine()')==quarantined
        page.locator('#play').evaluate('(button)=>button.click()')
        expect(page.locator('#pixSaveMessage')).to_contain_text('Resumed without applying offline time.')
        resumed=page.evaluate('readGeneratedQuarantine()')
        assert resumed==dict(quarantined,running=True,quarantined=False),resumed
        page.locator('#saveNow').evaluate('(button)=>button.click()')
        expect(page.locator('#toast')).to_contain_text('Checkpoint changed elsewhere.')
        assert page.evaluate('readGeneratedQuarantine()')==resumed
        print(f'{model}: actual foreground-capture branch quarantined, explicit Play retains worker and peer bytes. SOFTWARE ONLY.')
        context.close()
