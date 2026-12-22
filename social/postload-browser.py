"""Actual root DOM lifecycle and same-origin picker handshake, generated core only."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
PROBE="""window.generatedLoaded=(modelId,ready,protectedState,launching=false)=>{model=modelId;activeRom={id:'generated',hash:'generated',model:modelId,name:'Neon Planets'};core=ready?{}:null;running=ready;launchPending=launching||!ready;protectCheckpoint=protectedState;recoveryPreview=false;rootDeparturePending=false;$('#loadingOverlay').hidden=!launching;show('workspace');updateStatus(ready?'EMULATOR RUNNING':'DEVICE READY',ready);};
window.generatedFinishLaunch=()=>{hideLoading();launchPending=false;renderRtcInfo();};
window.generatedDeparture=()=>{rootDeparturePending=true;renderRtcInfo();};
window.generatedReplaceCore=()=>{core={};activeRom={...activeRom,id:'other-generated'};renderRtcInfo();};"""
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');page=c.new_page()
 c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
 c.route('**/app.js?*',lambda r:r.fulfill(content_type='text/javascript',body=(ROOT/'app.js').read_text()+PROBE))
 page.goto(origin+'/');expect(page.locator('#friendsPlaydate')).to_be_hidden()
 page.evaluate("generatedLoaded('paradise',false,false)");expect(page.locator('#friendsPlaydate')).to_be_hidden()
 page.evaluate("generatedLoaded('pix',true,false)");expect(page.locator('#friendsPlaydate')).to_be_hidden()
 page.evaluate("generatedLoaded('paradise',true,true)");expect(page.locator('#friendsPlaydate')).to_be_hidden()
 page.evaluate("generatedLoaded('paradise',true,false,true)");expect(page.locator('#friendsPlaydate')).to_be_hidden()
 page.evaluate("generatedFinishLaunch()");expect(page.locator('#friendsPlaydate')).to_be_visible()
 with page.expect_popup() as popup:page.locator('#friendsPlaydate').click()
 child=popup.value;expect(child.locator('#peerPanel')).to_be_visible();expect(child.locator('#loadedEdition')).to_contain_text('A running Paradise workspace was confirmed',timeout=10000);assert child.evaluate('location.hash')=='';expect(child.locator('#loadedEdition')).to_contain_text('cannot verify the loaded edition');expect(child.locator('#planet')).to_have_value('');assert not child.locator('#sendInvite').is_enabled();child.close()
 direct=c.new_page();direct.goto(origin+'/social/?playdate=1&model=paradise');expect(direct.locator('#loadedEdition')).to_contain_text('No live Paradise workspace confirmed');assert not direct.locator('#sendInvite').is_enabled();direct.close()
 # Defer child handshake until the parent either starts departure or replaces the core.
 c.route('**/social/peer-page.mjs',lambda r:r.fulfill(content_type='text/javascript',body="await new Promise(r=>window.__allowContext=r);\n"+(ROOT/'social/peer-page.mjs').read_text()))
 for scenario in ['generatedDeparture()','generatedReplaceCore()']:
  page.evaluate("generatedLoaded('paradise',true,false)");expect(page.locator('#friendsPlaydate')).to_be_visible()
  with page.expect_popup() as popup:page.locator('#friendsPlaydate').click()
  child=popup.value;child.wait_for_function("typeof window.__allowContext==='function'");page.evaluate(scenario);child.evaluate("window.__allowContext()")
  expect(child.locator('#loadedEdition')).to_contain_text('No live Paradise workspace confirmed');child.wait_for_timeout(8200)
  expect(child.locator('#loadedEdition')).not_to_contain_text('was confirmed');assert child.evaluate('location.hash')=='';child.close()
 # Simulate an actual same-origin tab lock write while root was ready; no stock save or key is used.
 c.unroute('**/social/peer-page.mjs')
 page.evaluate("generatedLoaded('paradise',true,false)");expect(page.locator('#friendsPlaydate')).to_be_visible()
 other=c.new_page();other.goto(origin+'/social/')
 other.evaluate("localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true}))")
 page.wait_for_function("location.pathname.includes('/kids/')||document.querySelector('#friendsPlaydate')?.hidden===true",timeout=10000)
 b.close();print(LABEL+':'+' post-load launch-finally readiness, single-use same-origin handshake, direct URL fail-closed, departure/replaced core revoked, Kids cross-tab lock PASS (generated guest marker, no retail or phone).')
