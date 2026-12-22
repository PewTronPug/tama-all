"""Actual browser IDB with generated frame timestamps/permission changes; not retail gameplay."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');page=c.new_page();page.goto(origin+'/social/')
 result=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');let t=0,permitted=true,release,started,first=true;const gate=new Promise(r=>release=r),ready=new Promise(r=>started=r);
 const o=m.createPlayObserver({clock:()=>t,wall:()=>100+t,permitted:()=>permitted,captureAllowed:()=>false,interval:1e9,persist:async(r,owns)=>{if(first){first=false;started();await gate;}return m.commitPlay(r,owns);}});
 const a={session:{},model:'pix',slot:'generated-private',edition:'Generated',slotLabel:'Generated',active:true};o.step(a);t=500;o.step(a);const old=o.flush();await ready;permitted=false;t=550;o.step(a);permitted=true;t=600;o.step(a);t=650;o.step(a);release();await old;await o.flush();return (await m.readPlay()).map(x=>({ms:x.ms,model:x.model,slot:x.slot}));}""")
 assert result==[dict(ms=50,model='pix',slot='generated-private')],result
 page.reload();assert page.evaluate("async()=> (await (await import('/social/play-observer.mjs')).readPlay()).map(x=>x.ms)")==[50]
 print(LABEL+': actual IDB and cold reload: discarded 500ms never persisted after revoke/reallow, held old write refused, fresh authorized 50ms only. Generated frames, not native gameplay.',flush=True);b.close()
