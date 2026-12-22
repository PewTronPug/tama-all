"""Actual reviewed Tama-Go Dev Harness form wrong-family and cancel negatives."""
import os,json,hashlib
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='block');page=ctx.new_page();page.goto(origin+'/dev-harness/');before=page.evaluate('indexedDB.databases()')
 rom=bytes(655360);base=b'T7P1'+bytes(6528);media=b'generated';h=lambda x:hashlib.sha256(x).hexdigest()
 trace=json.dumps(dict(schema='tamago-figure-authorized-stock-diagnostic-v1',model='friends',revision='Generated wrong model',figureType=1,figureSha256=h(media),firmwareSha256=h(rom),baselineSha256=h(base),reference='Generated negative only')).encode()
 def select():
  page.locator('#t7FigureRevision').fill('Generated wrong model')
  for id,value in [('t7FigureRomHash',h(rom)),('t7FigureBaseHash',h(base)),('t7FigureMediaHash',h(media)),('t7FigureCaptureHash',h(trace))]:page.locator('#'+id).fill(value)
  for id,name,data in [('t7FigureRom','generated.bin',rom),('t7FigureBase','generated.t7p1',base),('t7FigureMedia','generated-figure.bin',media),('t7FigureCapture','generated.json',trace)]:page.locator('#'+id).set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':data})
  page.locator('#t7FigureAuthorized').check()
 select();page.locator('#t7FigureOpen').click();expect(page.locator('#t7FigureStatus')).to_contain_text('matching figure capture')
 r=json.loads(page.locator('#receipt').input_value());assert not r['unlocks'] and not r['guestVerified'];expect(page.locator('#t7FigureWorkspace')).to_be_hidden();assert page.evaluate('indexedDB.databases()')==before
 page.evaluate("""()=>{const prior=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(this.name==='generated.bin')return new Promise(resolve=>window.releaseT7=()=>resolve(prior.call(this)));return prior.call(this);};}""")
 select();page.locator('#t7FigureOpen').click();page.wait_for_function('typeof releaseT7==="function"');page.locator('#t7FigureClose').click();page.evaluate('releaseT7()');expect(page.locator('#t7FigureStatus')).to_contain_text('Canceled');expect(page.locator('#t7FigureWorkspace')).to_be_hidden();assert page.evaluate('indexedDB.databases()')==before
 print(engine+' (cloud desktop): actual native figure fixture form refuses Friends-labeled capture, cancel during held file read, no guest/output/normal IndexedDB writes.',flush=True);b.close()
