"""Actual cloud desktop P's native read-only operator, generated data only."""
import hashlib,json,os,socket,subprocess,tempfile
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
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);directory=Path(directory)
 gen="""import{readFileSync,writeFileSync}from'node:fs';import{createHash}from'node:crypto';import{instantiateAssertWasi}from'./dev-harness/assert-wasi-fixture.mjs';import{generatedPsPierceReadFirmware}from'./dev-harness/s1c33-generated-ir-fixtures.mjs';const path=process.argv[1],firmware=generatedPsPierceReadFirmware(),h=b=>createHash('sha256').update(b).digest('hex'),firmwareSha256=h(firmware),media=new Uint8Array(0x40000);media[7]=57;const mediaSha256=h(media);const capture=JSON.stringify({schema:'ps-original-pierce-readonly-v1',model:'ps',revision:'GENERATED',part:'generated-only',firmwareSha256,mediaSha256,jedecId:[18,52,18],idleStatus:28});const{instance:{exports:e}}=await instantiateAssertWasi(readFileSync('dev-harness/ps-pierce-stock-probe.wasm'));e._initialize();const v=(p,n)=>new Uint8Array(e.memory.buffer,p,n);v(e.color_rom(),firmware.length).set(firmware);v(e.color_digest(),32).set(Buffer.from(firmwareSha256,'hex'));if(!e.ps_stock_open()||!e.ps_stock_probe_prepare())throw Error();const cp=v(e.color_blob(),e.ps_stock_save()).slice();for(const [name,data] of [['firmware',firmware],['media',media],['capture',capture],['baselineFile',cp]])writeFileSync(path+'/'+name,data);"""
 subprocess.run(['node','--input-type=module','-e',gen,str(directory)],cwd=ROOT,check=True)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');offline=os.getenv('TAMA_TEST_OFFLINE')=='1';b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='allow' if offline else 'block',viewport={'width':390,'height':844});page=ctx.new_page()
 if offline:
  page.goto(origin+'/');page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=60000)
  if engine=='webkit':Quiet.available=False
  else:ctx.set_offline(True)
 page.goto(origin+'/dev-harness/ps-pierce-stock-operator.html');before=page.evaluate('indexedDB.databases()')
 def setup(bad=False):
  page.locator('#fixtureMode').select_option('synthetic');page.locator('#revision').fill('GENERATED')
  for field,digest in [('firmware','firmwareHash'),('media','mediaHash'),('capture','captureHash'),('baselineFile','baselineHash')]:
   f=directory/field;source=f
   if bad and field=='media':source=directory/'bad-media';data=bytearray(f.read_bytes());data[0]^=1;source.write_bytes(data)
   page.locator('#'+field).set_input_files(str(source));page.locator('#'+digest).fill(hashlib.sha256(f.read_bytes()).hexdigest())
  page.locator('#authorized').check();page.locator('#open').click()
 setup(True);expect(page.locator('#status')).to_contain_text('digest mismatch',timeout=20000);expect(page.locator('#workspace')).to_be_hidden()
 setup();expect(page.locator('#workspace')).to_be_visible(timeout=20000);page.locator('#step').click();page.locator('#baseline').click();expect(page.locator('#status')).to_contain_text('Quiet baseline')
 page.locator('#step').click();expect(page.locator('#mount')).to_be_disabled();page.locator('#baseline').click();expect(page.locator('#mount')).to_be_enabled();page.locator('#mount').click();expect(page.locator('#probe')).to_contain_text('Mounted read-only');expect(page.locator('#mount')).to_be_disabled()
 page.locator('#play').click();button=page.locator('[data-mask="1"]');button.scroll_into_view_if_needed();box=button.bounding_box();page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);page.mouse.down();expect(page.locator('#probe')).to_contain_text('consumed 1/1',timeout=10000);page.mouse.up();page.locator('#pause').click();expect(page.locator('#eject')).to_be_enabled();page.locator('#eject').click();page.locator('#post').click();expect(page.locator('#status')).to_contain_text('Detached post-read checkpoint');page.locator('#fresh').click();expect(page.locator('#status')).to_contain_text('recaptured exactly',timeout=20000)
 r=json.loads(page.locator('#receipt').input_value());assert r['stamp']=='SYNTHETIC TEST ONLY' and r['guestReads']==r['dataReads']==1 and r['mediaWrites']==0 and r['fresh']['baselineExact'] and r['fresh']['displacedExact'] and not r['unlocks'];assert r['baseline']['sha256']!=r['post']['sha256'];assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert page.evaluate('indexedDB.databases()')==before
 peer=ctx.new_page();peer.goto(origin+'/dev-harness/ps-pierce-stock-operator.html');peer.evaluate("""()=>{localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true}));localStorage.removeItem('tama-all:kids-lock:v1');}""");page.wait_for_function("location.pathname.includes('/kids/') || document.querySelector('#status')?.textContent.includes('Adult workspace closed')",timeout=10000)
 if '/kids/' in page.url:page.goto(origin+'/dev-harness/ps-pierce-stock-operator.html');expect(page.locator('#status')).to_contain_text('No native guest')
 expect(page.locator('#workspace')).to_be_hidden();assert not page.locator('#receipt').input_value()
 print(engine+' (cloud desktop) '+('first offline' if offline else 'online')+': SYNTHETIC TEST ONLY actual original P’s CPU slot read, wrong digest refusal, stale baseline blocked, one read-only mount/eject, exact fresh native checkpoint and rollback, two-tab transient Kids lock discards, no normal DB writes.',flush=True);b.close()
