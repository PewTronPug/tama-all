"""Cloud Chromium with generated images; no real user media or camera."""
import io,os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def payload(color,fmt,size=(320,160)):
 b=io.BytesIO();Image.new('RGB',size,color).save(b,fmt);return b.getvalue()
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port)
 browser=launch_test_browser(p,args=['--no-sandbox'])
 ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844})
 page=ctx.new_page();page.goto(origin+'/social/')
 def upload(field,body,mime,name):
  page.locator(field).set_input_files({'name':name,'mimeType':mime,'buffer':body})
 upload('#avatarFile',payload('red','PNG'),'image/png','avatar.png')
 expect(page.locator('#avatarPreview')).to_be_visible();assert page.locator('#avatarPreview').evaluate('(i)=>i.naturalWidth')==256;assert page.locator('#avatarPreview').evaluate('(i)=>i.naturalHeight')==256
 page.reload();expect(page.locator('#avatarPreview')).to_be_visible()
 rev=page.evaluate("async()=> (await (await import('/social/profile-media.mjs')).readMedia('avatar')).revision")
 upload('#avatarFile',b'x'*64,'image/png','bad.png');expect(page.locator('#mediaStatus')).to_contain_text('Invalid PNG')
 upload('#avatarFile',payload('blue','PNG'),'image/jpeg','bad.jpg');expect(page.locator('#mediaStatus')).to_contain_text('Invalid JPEG')
 upload('#avatarFile',b'x'*(2*1024*1024+1),'image/png','big.png');expect(page.locator('#mediaStatus')).to_contain_text('under 2 MiB')
 assert page.evaluate("async()=> (await (await import('/social/profile-media.mjs')).readMedia('avatar')).revision")==rev
 # A late revoked owner after DB open/lookup must not change the current row.
 assert page.evaluate("""async()=>{const m=await import('/social/profile-media.mjs');const old=await m.readMedia('avatar');let checks=0;try{await m.writeMedia('avatar',null,old.revision,()=>++checks<3);return false;}catch(e){return (await m.readMedia('avatar')).revision===old.revision;}}""")
 # Seed a generated local latest screenshot, deliberately not a real gameplay capture.
 page.evaluate("""async()=>{let m=await import('/social/profile-media.mjs');let c=document.createElement('canvas');c.width=160;c.height=128;c.getContext('2d').fillRect(0,0,160,128);let b=await new Promise(r=>c.toBlob(r,'image/png'));await m.writeMedia('latest',{blob:b,width:160,height:128,model:'pix',slot:'generated',at:Date.now()},null)}""")
 upload('#featuredFile',payload('green','JPEG',(1280,960)),'image/jpeg','pin.jpg');expect(page.locator('#screenInfo')).to_contain_text('Pinned custom image');assert page.locator('#screenPreview').evaluate('(i)=>i.naturalWidth')==640
 page.reload();expect(page.locator('#screenInfo')).to_contain_text('Pinned custom image')
 page.locator('#resetFeatured').click();expect(page.locator('#screenInfo')).to_contain_text('Latest local gameplay capture');assert page.locator('#screenPreview').evaluate('(i)=>i.naturalWidth')==160
 page.locator('#resetAvatar').click();expect(page.locator('#avatarFallback')).to_be_visible();page.reload();expect(page.locator('#avatarFallback')).to_be_visible()
 browser.close();print(LABEL+':'+' actual avatar/media: crop, reload, corrupt/MIME/oversize refusal, pinned JPEG, latest fallback and avatar reset PASS.')
