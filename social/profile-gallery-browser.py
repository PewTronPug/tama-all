"""Generated active canvas -> actual local bounded capture gallery; no stock or camera."""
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
 def capture(model,color):
  return page.evaluate("""async ([model,color])=>{const {createPlayObserver}=await import('/social/play-observer.mjs'),{readCaptureGallery}=await import('/social/profile-media.mjs');const before=await readCaptureGallery();let t=0;const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;canvas.getContext('2d').fillStyle=color;canvas.getContext('2d').fillRect(0,0,128,128);const o=createPlayObserver({clock:()=>t,wall:()=>Date.now(),interval:1e9});const a={session:{},model,slot:'generated-'+model,slotLabel:'generated',edition:'generated',active:true,canvas};o.step(a);for(let x=0;x<11000;x+=500){t+=500;o.step(a);}await o.flush();for(let n=0;n<100;n++){const g=await readCaptureGallery();if(g.revision!==before.revision)return g.revision;await new Promise(r=>setTimeout(r,20));}return null;}""",[model,color])
 assert capture('pix','green');assert capture('smart','red')
 page.get_by_role('button',name='Refresh playtime').click();expect(page.locator('#captureGallery article')).to_have_count(2)
 older=page.locator('#captureGallery article').filter(has_text='Pix');older.get_by_role('button',name='Pin this capture').click();expect(page.locator('#screenInfo')).to_contain_text('Pinned gameplay capture')
 saved=page.evaluate("""async()=>{const m=await import('/social/profile-media.mjs');const f=await m.readMedia('featured');return [f.revision,f.media.model]}""");assert saved[1]=='pix'
 outdated=page.evaluate("""async()=>{const m=await import('/social/profile-media.mjs');const g=await m.readCaptureGallery();return {id:g.captures[0].id,revision:g.revision}}""")
 assert capture('paradise','blue')
 assert page.evaluate("""async ([stale,saved])=>{const m=await import('/social/profile-media.mjs');try{await m.pinCapture(stale.id,stale.revision,saved[0]);return false;}catch{return (await m.readMedia('featured')).revision===saved[0];}}""",[outdated,saved])
 assert capture('pix','yellow')
 for model in ['friends','p1','p2','fouru','id']:assert capture(model,'purple')
 page.reload();expect(page.locator('#captureGallery article')).to_have_count(5);expect(page.locator('#screenInfo')).to_contain_text('Pinned gameplay capture')
 expect(page.locator('#captureGallery')).not_to_contain_text('Pix')
 expect(page.locator('#topPlayed article').first).to_contain_text('Pix');expect(page.locator('#topPlayed article img')).to_have_count(3)
 assert page.evaluate("""async()=>{const m=await import('/social/profile-media.mjs');const s=await m.readShowcaseCaptures(),p=s.captures.find(x=>x.media.model==='pix');const bmp=await createImageBitmap(p.media.blob);const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.drawImage(bmp,0,0);const rgb=[...ctx.getImageData(0,0,1,1).data];bmp.close();return rgb[0]===255&&rgb[1]===255&&rgb[2]===0&&s.captures.filter(x=>x.media.model==='pix').length===1;}""")
 assert page.evaluate("""async()=>{const m=await import('/social/profile-media.mjs');return (await m.readMedia('featured')).media.model==='pix';}""")
 page.locator('#autoCapture').uncheck();assert capture('idl','orange') is None
 page.get_by_role('button',name='Refresh playtime').click();expect(page.locator('#captureGallery article')).to_have_count(5)
 page.locator('#clearCaptures').click();expect(page.locator('#captureGallery article')).to_have_count(5)
 page.locator('#clearCaptures').click();expect(page.locator('#captureGallery article')).to_have_count(0);expect(page.locator('#screenInfo')).to_contain_text('Pinned gameplay capture')
 page.reload();expect(page.locator('#captureGallery article')).to_have_count(0);expect(page.locator('#screenInfo')).to_contain_text('Pinned gameplay capture');expect(page.locator('#topPlayed article img')).to_have_count(0)
 page.locator('#resetFeatured').click();expect(page.locator('#screenFallback')).to_be_visible()
 b.close();print(LABEL+':'+' actual opt-in generated canvas capture gallery: bounded history, per-edition Top 3 latest screenshot even after recency eviction, pin older, latest updates, stale CAS rejected, cold reload, opt-out, confirmed clear retains pin, revert PASS.')
