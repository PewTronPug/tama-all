"""Actual Dev Harness route through six assertion-enabled compiled C probes and separate Smart read audit."""
import os,json,socket
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 available=True
 def log_message(self,*args):pass
 def do_GET(self):
  if self.available:return super().do_GET()
  self.connection.shutdown(socket.SHUT_RDWR);self.close_connection=True
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');offline=os.getenv('TAMA_TEST_OFFLINE')=='1'
 b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='allow' if offline else 'block');page=ctx.new_page()
 if offline:
  page.goto(origin+'/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  if engine=='webkit':Quiet.available=False
  else:ctx.set_offline(True)
 page.goto(origin+'/dev-harness/');before=page.evaluate('indexedDB.databases()')
 checks=[('irNativeSynthetic','deviceFamily','legacy Color IR'),('pn512NativeSynthetic','deviceFamily','4U archived host UART, modeled PN512 subset'),('fouruPlusPn512Synthetic','deviceFamily','4U+ archived host UART, modeled PN512 subset'),('plusGpioNativeSynthetic','deviceFamily','archived Plus Color GPIO input'),('smartCardNativeSynthetic','deviceFamily','archived Smart removable card SPI'),('t7FigureNativeSynthetic','deviceFamily','Tama-Go figure SPI'),('smartCardReadOnlySynthetic','model','smart')]
 for button,key,want in checks:
  page.locator('#'+button).click(); print(engine,button,flush=True)
  page.wait_for_function("""arg=>{try{const v=JSON.parse(document.querySelector('#receipt').value);return v[arg.key]===arg.want&&v.stamp==='SYNTHETIC TEST ONLY'&&v.unlocks===false;}catch{return false;}}""",arg={'key':key,'want':want},timeout=15000)
  value=json.loads(page.locator('#receipt').input_value())
  assert value.get('stockVerified',value.get('guestVerified'))==False,value
  if button=='smartCardReadOnlySynthetic':assert value['programAttemptQuarantined'] and value['internalNorUnchanged']
  else:assert value['passed']
 assert page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop): '+('first offline visit' if offline else 'online')+' seven actual Dev Harness assertion-enabled native C routes; no stock gates or IndexedDB writes.',flush=True);b.close()
