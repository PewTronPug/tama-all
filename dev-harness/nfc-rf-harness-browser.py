"""Actual Dev Harness upstream PN512 RF diagnostic routes, no stock."""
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
 checks=[('rf4uNativeSynthetic','model','fouru'),('rf4uPlusNativeSynthetic','model','fouruplus'),('rfPaced4uSynthetic','model','fouru'),('rfPaced4uPlusSynthetic','model','fouruplus')]
 for button,key,want in checks:
  page.locator('#'+button).click(); print(engine,button,flush=True)
  page.wait_for_function("""arg=>{try{const v=JSON.parse(document.querySelector('#receipt').value);return v[arg.key]===arg.want&&Boolean(v.modeledCrcAndFinalIrq)===arg.paced&&v.stamp==='SYNTHETIC TEST ONLY'&&v.unlocks===false;}catch{return false;}}""",arg={'key':key,'want':want,'paced':button.startswith('rfPaced')},timeout=15000)
  value=json.loads(page.locator('#receipt').input_value())
  assert value.get('stockVerified',value.get('guestVerified'))==False,value
  if button.startswith('rfPaced'):assert value['byteCycles']==1132 and value['modeledCrcAndFinalIrq'] and value['midFrameAbortQuarantined'] and not value['rfVerified']
  else:assert value['twoDirections'] and value['nativeCrc'] and value['unarmedAndBusyDrops'] and value['retailFirmware']==False
 assert page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop): '+('first offline visit' if offline else 'online')+' four exact upstream and archived-host RF diagnostic routes; no stock gates or IndexedDB writes.',flush=True);b.close()
