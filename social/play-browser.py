"""Cloud Chromium actual browser storage/UI + generated foreground paint inputs, not retail games."""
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
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');page=c.new_page();page.goto(origin+'/social/')
 page.locator('#autoCapture').check()
 result=page.evaluate("""async()=>{const {createPlayObserver,readPlay,topPlayed}=await import('/social/play-observer.mjs');let t=0;const o=createPlayObserver({clock:()=>t,wall:()=>100000+t,interval:1e9});const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;canvas.getContext('2d').fillStyle='lime';canvas.getContext('2d').fillRect(0,0,128,128);
 for(const [model,duration] of [['p1',2000],['pix',13000],['smart',9000],['paradise',5000]]){const session={},a={session,model,slot:'generated'+model,edition:'generated',slotLabel:model+' local',active:true,canvas};o.step(a);for(let x=0;x<duration;x+=500){t+=500;o.step(a);}o.reset();await o.flush();t+=50000;}
 return topPlayed(await readPlay()).map(x=>[x.model,x.ms]);}""")
 assert result==[['pix',13000],['smart',9000],['paradise',5000]],result
 # Capture ownership prevents stale post-session image; now run a sustained Pix session until image is stored.
 page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');let t=0;let canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;canvas.getContext('2d').fillRect(0,0,128,128);let o=m.createPlayObserver({clock:()=>t,wall:()=>200000+t,interval:1e9});const a={session:{},model:'pix',slot:'generated-pix2',edition:'generated',slotLabel:'Second slot',active:true,canvas};o.step(a);for(let x=0;x<11000;x+=500){t+=500;o.step(a);}window.keepGeneratedObserver=o;await o.flush();}""")
 page.wait_for_function("async()=>!!(await (await import('/social/profile-media.mjs')).readMedia('latest')).media")
 page.get_by_role('button',name='Refresh playtime').click();expect(page.locator('#topPlayed')).to_contain_text('Pix');expect(page.locator('#screenInfo')).to_contain_text('Latest local gameplay capture')
 page.reload();expect(page.locator('#topPlayed')).to_contain_text('Pix');expect(page.locator('#screenInfo')).to_contain_text('Latest local gameplay capture')
 assert page.locator('#topPlayed article').count()==3;assert page.locator('#topPlayed article').first.inner_text().startswith('Pix')
 b.close();print(LABEL+':'+' generated four model play samples, top3, pause gap exclusion, actual canvas auto screenshot, cold reload PASS.')
