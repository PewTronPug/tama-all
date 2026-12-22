"""Actual cloud browser stock read-only Smart operator form, generated files only."""
import hashlib,json,os,struct,tempfile,socket
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 available=True
 def log_message(self,*args):pass
 def do_GET(self):
  if self.available:return super().do_GET()
  self.connection.shutdown(socket.SHUT_RDWR);self.close_connection=True
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p,tempfile.TemporaryDirectory() as directory:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');offline=os.getenv('TAMA_TEST_OFFLINE')=='1'
 b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='allow' if offline else 'block',viewport={'width':390,'height':844});page=ctx.new_page()
 if offline:
  page.goto(origin+'/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  if engine=='webkit':Quiet.available=False
  else:ctx.set_offline(True)
 page.goto(origin+'/dev-harness/smart-stock-card-operator.html')
 before=page.evaluate('indexedDB.databases()');firmware=bytearray(0x1000000);firmware[:16]=b'GP-SPIF-HEADER--';struct.pack_into('<I',firmware,0x7c,0x9000)
 card=bytearray(0x20000);header=b'BANDAINTPD_0_0_0TAMASUMA_TIM0000';card[16:16+len(header)]=header
 cap=b'GENERATED diagnostic no stock proof';h=lambda x:hashlib.sha256(x).hexdigest()
 files=[]
 for name,content in [('firmware',firmware),('card',card),('capture',cap)]:
  pth=Path(directory)/name;pth.write_bytes(content);files.append((name,pth,h(content)))
 def fill(bad=False):
  page.locator('#edition').fill('Generated test');page.locator('#revision').fill('Generated diagnostic')
  for name,pth,digest in files:
   page.locator('#'+name).set_input_files(str(pth));page.locator('#'+name+'Sha256').fill('0'*64 if bad and name=='card' else digest)
  page.locator('#authorized').check();page.locator('#open').click()
 page.locator('#generatedRestore').click();expect(page.locator('#status')).to_contain_text('native RTC/NOR restore passed',timeout=30000)
 result=json.loads(page.locator('#receipt').input_value());assert result['stamp']=='SYNTHETIC TEST ONLY' and result['actualNativeCardRead'] and result['rollback']['rtcExact'] and result['rollback']['norExact'] and result['recoverDisplaced']['cardRemountBlocked'] and not result['unlocks']
 page.evaluate("document.querySelector('#generatedRestore').click();document.querySelector('#cancel').click();");expect(page.locator('#status')).to_contain_text('discarded');assert not page.locator('#receipt').input_value()
 fill(True);expect(page.locator('#status')).to_contain_text('hash differs',timeout=25000);expect(page.locator('#workspace')).to_be_hidden()
 fill();expect(page.locator('#workspace')).to_be_visible(timeout=25000);expect(page.locator('#probe')).to_contain_text('bus busy')
 assert not page.locator('#mount').is_enabled() and not page.locator('#rollback').is_enabled() and not page.locator('#recoverDisplaced').is_enabled();page.locator('#baseline').click();expect(page.locator('#status')).to_contain_text('quiet empty')
 receipt=json.loads(page.locator('#receipt').input_value());assert receipt['cardWrites']==0 and not receipt['guestVerified'] and not receipt['unlocks'] and not receipt['baseline']
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.locator('#cancel').click();expect(page.locator('#workspace')).to_be_hidden();assert page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop) '+('first offline' if offline else 'online')+' actual Smart read-only stock operator rejects wrong digest, opens generated isolated guest, native CS blocks baseline/mount, generated native detached rollback/undo exact, clean discard and no DB writes.',flush=True);b.close()
