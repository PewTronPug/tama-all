"""Actual canvas/IDB and two same-origin tabs; hold generated capture encode, no firmware or OS permission."""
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
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');a=c.new_page();d=c.new_page()
 for page in (a,d):page.goto(origin+'/social/')
 # A genuine default capture path with only encode completion delayed.
 a.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');m.setAutoCapture(true);const original=HTMLCanvasElement.prototype.toBlob;window.releaseCapture=null;HTMLCanvasElement.prototype.toBlob=function(callback,...rest){original.call(this,blob=>{window.releaseCapture=()=>{HTMLCanvasElement.prototype.toBlob=original;callback(blob);};},...rest);};let t=0;window.o=m.createPlayObserver({clock:()=>t,interval:1e9});const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;canvas.getContext('2d').fillRect(0,0,128,128);let arg={session:{},model:'pix',slot:'generated',edition:'Generated',active:true,canvas};o.step(arg);t=10000;o.step(arg);}""")
 a.wait_for_function('typeof releaseCapture==="function"');d.evaluate("async()=>{const m=await import('/social/play-observer.mjs');m.setAutoCapture(false);m.setAutoCapture(true);}");a.evaluate('releaseCapture()');a.wait_for_timeout(100)
 assert a.evaluate("async()=>!(await (await import('/social/profile-media.mjs')).readMedia('latest')).media")
 # An isolated generated test page deliberately has no adult route navigation.
 # Real production route guard remains unchanged; its normal redirect is tested
 # elsewhere. Here we isolate the telemetry listener's storage event behavior.
 a=c.new_page();d=c.new_page()
 for page in (a,d):
  page.route(origin+'/privacy-fixture',lambda route:route.fulfill(content_type='text/html',body='<html><script>window.TamaKidsRoute={play:null,locked:false,redirect:false}</script></html>'))
  page.goto(origin+'/privacy-fixture')
 # Observe lock-on then lock-off events even though the latest localStorage is
 # already unlocked when the event is dispatched; never mutate real data.
 a.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');let t=0,release,started,first=true;window.lockEvents=0;const gate=new Promise(r=>release=r),ready=new Promise(r=>started=r);window.play= m.createPlayObserver({clock:()=>t,wall:()=>100+t,permitted:m.adultPlayAllowed,captureAllowed:()=>false,interval:1e9,persist:async(r,owns)=>{if(first){first=false;started();await gate;}return m.commitPlay(r,owns);}});window.unbind=m.bindSocialPrivacyEvents(play);window.addEventListener('storage',e=>{if(e.key==='tama-all:kids-lock:v1')lockEvents++;});const x={session:{},model:'smart',slot:'generated-lock',edition:'E',active:true};play.step(x);t=500;play.step(x);window.oldWrite=play.flush();await ready;window.resumeAfterLock=async()=>{t=600;play.step(x);t=650;play.step(x);release();await oldWrite;await play.flush();};}""")
 d.evaluate("()=>{localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true}));localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:false}));}")
 a.wait_for_function('lockEvents>=2');a.evaluate('resumeAfterLock()');a.evaluate('unbind()')
 out=a.evaluate("async()=> (await (await import('/social/play-observer.mjs')).readPlay()).filter(r=>r.slot==='generated-lock').map(r=>r.ms)");assert out==[50],out
 a.reload();assert a.evaluate("async()=>!(await (await import('/social/profile-media.mjs')).readMedia('latest')).media")
 assert a.evaluate("async()=> (await (await import('/social/play-observer.mjs')).readPlay()).filter(r=>r.slot==='generated-lock').map(r=>r.ms)")==[50]
 print(LABEL+': actual two-tab capture off/on invalidates held canvas encode, no stale media after cold reload; delayed Kids lock/unlock events revoke pre-lock playtime, only fresh 50ms persisted. Generated session, no stock or OS proof.',flush=True);b.close()
