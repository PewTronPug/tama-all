"""Real two local browser contexts/tabs for opt-in race; injected permission result, NOT system notification proof."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');a=c.new_page();d=c.new_page()
 for page in (a,d):page.goto(origin+'/social/')
 # Override ONLY permission API result in generated QA. Use actual localStorage, UI and two same-origin tabs.
 a.evaluate("""()=>{Object.defineProperty(window,'Notification',{configurable:true,value:class {static permission='default';static requestPermission(){return new Promise(resolve=>window.releasePermission=resolve);}}});}""")
 a.locator('#enableInviteNotifications').click();a.wait_for_function('typeof releasePermission==="function"')
 d.locator('#disableInviteNotifications').click();expect(d.locator('#notificationStatus')).to_contain_text('disabled')
 a.evaluate('releasePermission("granted")')
 expect(a.locator('#notificationStatus')).to_contain_text('default')
 assert a.evaluate("""async()=>!(await import('/social/invite-notifications.mjs')).enabled()""")
 # Actual persisted preference remains disabled after explicit opt-out and cold reload.
 d.reload();assert d.evaluate("""async()=>!(await import('/social/invite-notifications.mjs')).enabled()""")
 # With permission sensor granted, an already-visible fallback must close
 # across tabs on opt-out; no native OS display is claimed.
 a.evaluate("""async()=>{const m=await import('/social/invite-notifications.mjs');Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';constructor(){window.fallbackClosed=false;}close(){window.fallbackClosed=true;}}});Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>null}});localStorage.setItem('tama-social:invite-notify:v1','yes');const id='11111111-1111-4111-8111-111111111111';await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room:'33333333-3333-4333-8333-333333333333',friendId:'22222222-2222-4222-8222-222222222222'});if(!await m.notifyIncoming(id,()=>{}))throw Error('fallback sensor unavailable');}""")
 d.locator('#disableInviteNotifications').click();a.wait_for_function('fallbackClosed===true')
 b.close();print(LABEL+': generated permission result only; actual two-tab notification-intent opt-out remains disabled after stale grant and reload PASS. No OS grant or delivery claim.')
