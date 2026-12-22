"""Actual browser service-worker Client.id handshake, no OS click/send proof."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
PREFIX='/tama-all' if os.getenv('TAMA_TEST_SUBPATH')=='1' else ''
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def translate_path(self,path):
  return super().translate_path(path[len(PREFIX):] if PREFIX and path.startswith(PREFIX+'/') else path)
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)+PREFIX
 b=launch_test_browser(p,args=['--no-sandbox']);context=b.new_context();pages=[context.new_page() for _ in range(3)]
 a,d,root=pages
 for page in (a,d):page.goto(origin+'/social/');page.wait_for_function("async()=>!!(await navigator.serviceWorker.getRegistration('../'))?.active",timeout=30000);page.reload();page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 root.goto(origin+'/');root.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 probe="""()=>new Promise(resolve=>{const sw=navigator.serviceWorker.controller,ch=new MessageChannel();const t=setTimeout(()=>{ch.port1.close();resolve(null)},750);ch.port1.onmessage=e=>{clearTimeout(t);ch.port1.close();resolve(e.data)};sw.postMessage({kind:'tama-invite-client',v:1},[ch.port2]);})"""
 one=a.evaluate(probe);two=d.evaluate(probe);assert one['kind']==two['kind']=='tama-invite-client' and one['clientId']!=two['clientId'],(one,two)
 assert root.evaluate(probe) is None
 assert a.evaluate(probe)==one
 # Inject permission/notification display sensors only; keep the actual worker
 # controller, registration, IDB and MessageChannel. No OS display is claimed.
 observed=a.evaluate("""async()=>{const m=await import(new URL('./invite-notifications.mjs',location.href));Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';}});await m.enableNotificationsFromGesture();const proto=ServiceWorkerRegistration.prototype,original=proto.showNotification;let seen=null;proto.showNotification=async (_title,options)=>{seen=structuredClone(options.data);};try{const id='11111111-1111-4111-8111-111111111111';await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,edition:'Land',room:'33333333-3333-4333-8333-333333333333',friendId:'22222222-2222-4222-8222-222222222222'},()=>true,{ownerId:'66666666-6666-4666-8666-666666666666',policyRevision:1,friendFingerprint:null,ownerFingerprint:null});const ok=await m.notifyIncoming(id,()=>{});return {ok,seen,intent:localStorage.getItem('tama-social:invite-notify:v1:intent')};}finally{proto.showNotification=original;localStorage.removeItem('tama-social:invite-notify:v1');}}""")
 assert observed['ok'] and observed['seen']==dict(v=2,kind='tama-invite',id='11111111-1111-4111-8111-111111111111',ownerClientId=one['clientId'],intent=observed['intent']),observed
 assert a.evaluate("document.querySelector('link[rel=manifest]').href")==origin+'/manifest.webmanifest'
 assert a.evaluate("document.querySelector('meta[name=apple-mobile-web-app-capable]').content")=='yes'
 print(LABEL+' '+(PREFIX or '/')+': actual controlling root SW returns distinct exact social clients and ignores root; stable source ID, correct display payload with generated permission/display sensors, manifest and Apple install metadata present. No OS permission, click or physical phone proof.',flush=True)
 b.close()
