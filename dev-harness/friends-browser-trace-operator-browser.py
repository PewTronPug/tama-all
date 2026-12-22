"""Actual desktop cloud Friends observer UI; generated 6502 bank only."""
import hashlib,json,os,socket,tempfile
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
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');offline=os.getenv('TAMA_TEST_OFFLINE')=='1';b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='allow' if offline else 'block',viewport={'width':390,'height':844});page=ctx.new_page()
 if offline:
  page.goto(origin+'/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  if engine=='webkit':Quiet.available=False
  else:ctx.set_offline(True)
 page.goto(origin+'/dev-harness/friends-browser-trace-operator.html');before=page.evaluate('indexedDB.databases()')
 fw=bytearray(786432);fw[0x4000:]=b'\xea'*(len(fw)-0x4000);fw[0x4000:0x4009]=bytes([0xad,0x16,0x30,0xad,0x70,0x30,0x4c,0,0xc0]);fw[0x4020]=0x40
 for i in range(0x7fc0,0x7fe0,2):fw[i:i+2]=bytes([0x20,0xc0])
 fw[0x7ffc:0x7ffe]=bytes([0,0xc0]);rom=Path(directory)/'generated-friends.bin';rom.write_bytes(fw)
 def setup(bad=False):
  page.locator('#fixtureMode').select_option('synthetic');page.locator('#revision').fill('GENERATED');page.locator('#firmwareHash').fill('0'*64 if bad else hashlib.sha256(fw).hexdigest());page.locator('#firmware').set_input_files(str(rom));page.locator('#authorized').check();page.locator('#open').click()
 setup(True);expect(page.locator('#status')).to_contain_text('mismatch',timeout=20000)
 page.locator('#checkpointHash').fill('0'*64);setup();expect(page.locator('#status')).to_contain_text('original Friends disposable firmware required',timeout=20000)
 page.locator('#checkpointHash').fill('');setup();expect(page.locator('#workspace')).to_be_visible(timeout=20000)
 page.locator('#phase').select_option(label='Idle / no peer');page.locator('#record').click();page.locator('#step').click();page.locator('#finish').click();r=json.loads(page.locator('#receipt').input_value());assert r['stamp']=='SYNTHETIC TEST ONLY' and r['actualScheduler'] and r['count']>2 and not r['truncated'] and not r['radioFrames'] and not r['unlocks'];assert all(row['address'] in ('0x3016','0x3070') and row['direction']=='read' and set(row)=={'instructionCycle','address','direction'} for row in r['records'])
 page.locator('#phase').select_option(label='Unrelated native menu');page.locator('#record').click();page.locator('#play').click();page.wait_for_timeout(300);page.locator('#finish').click();r=json.loads(page.locator('#receipt').input_value());assert r['truncated'] and r['dropped']>0 and r['count']==4096
 page.locator('#record').click();page.locator('#clear').click();assert not page.locator('#receipt').input_value();assert page.evaluate('indexedDB.databases()')==before
 page.locator('#cancel').click();expect(page.locator('#workspace')).to_be_hidden();assert page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop) '+('first offline' if offline else 'online')+': SYNTHETIC TEST ONLY actual original Friends scheduler selected address trace, bounded overflow, cancel, wrong digest, no normal DB; no physical Bump proof.',flush=True);b.close()
