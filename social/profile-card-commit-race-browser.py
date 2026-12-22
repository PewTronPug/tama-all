"""Card export read-back refuses live concurrent profile/media mutations."""
import io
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
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');a=c.new_page();other=c.new_page()
 a.goto(origin+'/social/');other.goto(origin+'/social/')
 a.locator('#username').fill('Alice');a.locator('#tag').fill('1234');a.locator('#bio').fill('old private bio');a.locator('#profile button').click();expect(a.locator('#identity')).to_contain_text('Alice#1234')
 out=io.BytesIO();Image.new('RGB',(96,96),'red').save(out,'PNG')
 def avatar():
  a.locator('#avatarFile').set_input_files({'name':'test.png','mimeType':'image/png','buffer':out.getvalue()});expect(a.locator('#avatarPreview')).to_be_visible()
 avatar()
 for race in ['profile','avatar']:
  a.locator('#shareBio').check();a.locator('#shareAvatar').check()
  a.evaluate("""()=>{if(!window.realBitmap)window.realBitmap=window.createImageBitmap;window.raceEntered=false;window.createImageBitmap=async (...args)=>{window.raceEntered=true;await new Promise(r=>window.releaseBitmap=r);return window.realBitmap(...args);};}""")
  a.locator('#exportCard').click();a.wait_for_function('window.raceEntered')
  if race=='profile':
   # direct IDB operation from another context: no synthetic BroadcastChannel notification.
   other.evaluate("""async()=>{window.BroadcastChannel=undefined;const m=await import('/social/profile-store.mjs');const s=await m.localSocial();await m.localSocial({seen:s.revision,op:{kind:'profile',username:'Alice',tag:'1234',bio:''}});}""")
  else:
   other.evaluate("""async()=>{const m=await import('/social/profile-media.mjs');const s=await m.readMedia('avatar');await m.writeMedia('avatar',null,s.revision);}""")
  a.evaluate('()=>{window.createImageBitmap=window.realBitmap;window.releaseBitmap();}');expect(a.locator('#status')).to_contain_text('changed in another tab');assert a.locator('#cardOut').input_value()==''
  a.reload();expect(a.locator('#identity')).to_contain_text('Alice#1234')
 b.close();print(LABEL+': actual cross-tab bio or avatar mutation during bitmap export refused by durable read-back; stale card absent PASS.')
