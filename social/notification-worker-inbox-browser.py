"""Real service worker reads real local inbox; test-only message probes its guard, not OS click."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
PROBE="""self.addEventListener('message',e=>{if(e.data?.kind==='test-local-worker-inbox'&&e.ports?.[0])e.waitUntil(pendingSocialInvite(e.data.id).then(v=>e.ports[0].postMessage(v)));});"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/sw.js':
   data=((ROOT/'sw.js').read_text()+'\n'+PROBE).encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  super().do_GET()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context();page=ctx.new_page();page.goto(origin+'/social/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
 result=page.evaluate("""async()=>{
  const id='11111111-1111-4111-8111-111111111111',second='44444444-4444-4444-8444-444444444444',room='33333333-3333-4333-8333-333333333333',friendId='22222222-2222-4222-8222-222222222222';
  const probe=id=>new Promise(resolve=>{const c=new MessageChannel(),timer=setTimeout(()=>resolve('timeout'),3000);c.port1.onmessage=e=>{clearTimeout(timer);c.port1.close();resolve(e.data);};navigator.serviceWorker.controller.postMessage({kind:'test-local-worker-inbox',id},[c.port2]);});
  const missing=await probe(id),names=await indexedDB.databases();if(names.some(d=>d.name==='tama-social-inbox-v1'))throw Error('Missing click created inbox');
  const m=await import('/social/invite-notifications.mjs');await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:id,room,friendId,edition:'Land'});
  const pending=await probe(id);await m.finishIncoming(id,'declined',{room,friendId});const terminal=await probe(id);
  await m.putIncoming({wallDeadline:Date.now()+60000,monoDeadline:performance.now()+60000,request:second,room,friendId,edition:'Land'});
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('tama-social-inbox-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  await new Promise((resolve,reject)=>{const tx=db.transaction('invites','readwrite'),s=tx.objectStore('invites'),r=s.get(second);r.onsuccess=()=>s.put({...r.result,expires:Date.now()-1000},second);tx.oncomplete=resolve;tx.onabort=reject;});db.close();
  const expired=await probe(second);const row=await new Promise((resolve,reject)=>{const req=indexedDB.open('tama-social-inbox-v1');req.onsuccess=()=>{const db=req.result,tx=db.transaction('invites','readonly'),r=tx.objectStore('invites').get(second);r.onsuccess=()=>resolve(r.result);tx.oncomplete=()=>db.close();};req.onerror=reject;});return {missing,pending,terminal,expired,terminalized:row.status==='timed-out',invalid:await probe('invalid')};
 }""")
 assert result==dict(missing=False,pending=True,terminal=False,expired=False,terminalized=True,invalid=False),result
 print(LABEL+': real controlling service worker durable inbox gate rejects missing/expired/terminal rows without creating nonexistent inbox, admits exact pending row. Test-only message probe, not OS click.',flush=True);b.close()
