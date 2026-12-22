"""Real My Lab UI/paint event path, synthetic worker and disposable browser only."""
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
WORKER="""let live=false,timer;onmessage=({data})=>{if(data.type==='open'){postMessage({type:'ready'});postMessage({type:'displayActive'});live=true;timer=setInterval(()=>{if(!live)return;const rgba=new Uint8ClampedArray(160*128*4);for(let i=0;i<rgba.length;i+=4){rgba[i]=10;rgba[i+1]=120;rgba[i+2]=80;rgba[i+3]=255;}postMessage({type:'frame',rgba:rgba.buffer},[rgba.buffer]);},75);}if(data.type==='lifecycle')live=!data.suspended;if(data.type==='prepareExit'){live=false;postMessage({type:'exitPrepared',id:data.id,durable:true});}if(data.type==='cancelExit')live=true;if(data.type==='close'){clearInterval(timer);postMessage({type:'closed',durable:true});}};"""
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');page=c.new_page()
 c.add_init_script("localStorage.setItem('tama-social:auto-capture:v1','yes')")
 page.route('**/my-lab/native/preview-worker.mjs?*',lambda r:r.fulfill(content_type='text/javascript',body=WORKER))
 page.goto(origin+'/my-lab/native/')
 page.locator('#file').set_input_files({'name':'synthetic-test.bin','mimeType':'application/octet-stream','buffer':b'\0'*(16*1024*1024)})
 expect(page.locator('#status')).to_contain_text('Native My Lab running',timeout=20000)
 snapshot=None;captured=False
 for _ in range(125):
  state=page.evaluate("""async()=>{const p=await import('/social/play-observer.mjs'),m=await import('/social/profile-media.mjs');return {record:(await p.readPlay()).find(x=>x.model==='mylab')??null,captured:(await m.readCaptureGallery()).captures.some(x=>x.media.model==='mylab')};}""")
  snapshot=state['record'];captured=state['captured']
  if snapshot and snapshot['ms']>1000 and captured:break
  page.wait_for_timeout(200)
 assert snapshot and captured,(snapshot,captured,page.url)
 assert snapshot['slot']=='mylab-workspace' and snapshot['edition']=='My Lab 1.0.00'
 # Same-tab lock is an artificial adversarial boundary; no real child or save.
 page.evaluate("localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true,profile:'111111111111111111111111'}))")
 page.wait_for_timeout(1200)
 after=page.evaluate("""async()=>{const p=await import('/social/play-observer.mjs');const rows=await p.readPlay();return {allowed:p.adultPlayAllowed(),record:rows.find(x=>x.model==='mylab')};}""")
 assert not after['allowed'] and after['record']['ms']==snapshot['ms'],(snapshot,after)
 page.evaluate("localStorage.removeItem('tama-all:kids-lock:v1')")
 page.locator('#stop').click();expect(page.locator('#status')).to_contain_text('Game closed')
 page.goto(origin+'/social/');expect(page.locator('#topPlayed')).to_contain_text('My Lab');expect(page.locator('#captureGallery')).to_contain_text('My Lab')
 b.close();print(LABEL+':'+' actual My Lab UI and generated worker display/frame hook: visible active time/capture, exact local workspace, same-tab lock no new write, close/reload profile PASS. No ROM boot or APPDATA proof.')
