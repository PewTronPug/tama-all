"""Actual isolated browser IndexedDB: revoke media ownership after put approval."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start()
 origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);ctx=b.new_context(service_workers='block');a=ctx.new_page();a.goto(origin+'/social/')
 result=a.evaluate("""async()=>{
  const m=await import('/social/profile-media.mjs'),canvas=document.createElement('canvas');canvas.width=16;canvas.height=16;canvas.getContext('2d').fillRect(0,0,16,16);
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png')),media={blob,width:16,height:16,model:'pix',edition:'Generated Pix',slot:'generated',at:Date.now()};
  await m.writeMedia('avatar',media,null);await m.writeMedia('latest',media,null);
  const a0=await m.readMedia('avatar'),g0=await m.readCaptureGallery(),l0=await m.readMedia('latest'),s0=await m.readShowcaseCaptures();
  async function revokeAtPut(key,call){
    let owns=true,fired=false,rejected=false;const proto=IDBObjectStore.prototype,orig=proto.put;
    proto.put=function(value,k){const r=orig.call(this,value,k);if(this.name==='media'&&k===key)r.addEventListener('success',()=>{fired=true;owns=false;},{once:true});return r;};
    try{await call(()=>owns);}catch(e){rejected=true;}finally{proto.put=orig;}
    return {fired,rejected};
  }
  const avatar=await revokeAtPut('avatar',owns=>m.writeMedia('avatar',null,a0.revision,owns));
  const gallery=await revokeAtPut('gallery',owns=>m.clearCaptureGallery(g0.revision,owns));
  return {avatar,gallery,avatarIntact:(await m.readMedia('avatar')).revision===a0.revision,galleryIntact:(await m.readCaptureGallery()).revision===g0.revision,
    latestIntact:(await m.readMedia('latest')).revision===l0.revision,showcaseIntact:(await m.readShowcaseCaptures()).revision===s0.revision};
 }""")
 print(LABEL,result,flush=True)
 assert result==dict(avatar=dict(fired=True,rejected=True),gallery=dict(fired=True,rejected=True),avatarIntact=True,galleryIntact=True,latestIntact=True,showcaseIntact=True),result
 a.reload()
 assert a.evaluate("""async()=>{const m=await import('/social/profile-media.mjs');return !!(await m.readMedia('avatar')).media&&(await m.readCaptureGallery()).captures.length===1&&(await m.readShowcaseCaptures()).captures.length===1;}""")
 b.close();print('Cold reload retained all original generated media rows.')
