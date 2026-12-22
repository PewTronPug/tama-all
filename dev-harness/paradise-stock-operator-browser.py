"""Real browser operator route, generated invalid inputs only; never loads stock."""
import hashlib,os,socket,tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
CANDIDATE=Path(os.environ['PARADISE_LINK_ROOM_CANDIDATE_DIST'])
class Quiet(SimpleHTTPRequestHandler):
 available=True
 def log_message(self,*args):pass
 def do_GET(self):
  if self.available:return super().do_GET()
  self.connection.shutdown(socket.SHUT_RDWR);self.close_connection=True
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');offline=os.getenv('TAMA_TEST_OFFLINE')=='1'
 browser=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=browser.new_context(service_workers='allow' if offline else 'block',viewport={'width':390,'height':844})
 page=ctx.new_page()
 if offline:
  page.goto(origin+'/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  if engine=='webkit':Quiet.available=False
  else:ctx.set_offline(True)
 page.goto(origin+'/dev-harness/paradise-stock-operator.html')
 expect(page.locator('h1')).to_contain_text('Paradise native operator diagnostic')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 before=page.evaluate('indexedDB.databases()')
 page.locator('#open').click();expect(page.locator('#status')).to_contain_text('Confirm disposable')
 page.locator('#action').select_option('playdate')
 raw=bytearray(0x1000000);raw[1]=17
 generated=tempfile.NamedTemporaryFile(suffix='.bin');generated.write(raw);generated.flush()
 def fill(expected):
  page.locator('#candidateJs').set_input_files(str(CANDIDATE/'pocketpet_wasm.js'))
  page.locator('#candidateWasm').set_input_files(str(CANDIDATE/'normalized.wasm'))
  for r in ['sender','receiver']:
   page.locator('#'+r+'Edition').select_option('water')
   page.locator('#'+r+'Revision').fill('Generated test only')
   page.locator('#'+r+'Hash').fill(expected)
   page.locator('#'+r+'Ref').fill('Generated invalid diagnostic input')
   page.locator('#'+r+'Rom').set_input_files(generated.name)
  page.locator('#authorized').check()
 fill('1'*64);page.locator('#open').click()
 expect(page.locator('#status')).to_contain_text('does not match',timeout=20000)
 expect(page.locator('#workspace')).to_be_hidden()
 assert page.locator('#senderKey').input_value()=='' and page.locator('#senderRom').evaluate('e=>e.files.length')==0
 assert page.evaluate('indexedDB.databases()')==before
 # With matching generated hashes, tampered compiled bytes must still refuse
 # before any native guest is loaded; no legitimate ROM is supplied.
 fill(hashlib.sha256(raw).hexdigest())
 page.locator('#candidateWasm').set_input_files({'name':'tampered.wasm','mimeType':'application/wasm','buffer':b'not reviewed'})
 page.locator('#open').click();expect(page.locator('#status')).to_contain_text('pin mismatch',timeout=20000)
 expect(page.locator('#workspace')).to_be_hidden()
 assert page.evaluate('indexedDB.databases()')==before
 if not offline:
  other=ctx.new_page();other.goto(origin+'/dev-harness/')
  other.evaluate("localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true,profile:'a'.repeat(24)}))")
  page.wait_for_url('**/kids/**',timeout=10000);assert '/kids/' in page.url;other.close()
 print(engine,'first-offline' if offline else 'online', 'actual operator UI, matching generated identity but tampered code refused, mobile viewport, no guest/no IDB writes'+(' and Kids redirect' if not offline else ''),flush=True)
 generated.close();browser.close()
