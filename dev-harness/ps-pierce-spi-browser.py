"""Real browser WASM on manufacturer-documented generated chip subset, not stock Pierce or guest."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 engine=os.getenv('TAMA_TEST_ENGINE','chromium');assert engine in ('chromium','webkit');b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox']) if engine=='chromium' else p.webkit.launch(headless=True)
 c=b.new_context(service_workers='block');page=c.new_page();page.route(origin+'/chip-fixture',lambda r:r.fulfill(content_type='text/html',body='<html></html>'));page.goto(origin+'/chip-fixture')
 if os.getenv('TAMA_TEST_MUTABLE')=='1':
  native=page.evaluate("""async()=>{const m=await import('/dev-harness/ps-pierce-native-mutable-fixture.mjs');const bytes=new Uint8Array(await (await fetch('/dev-harness/ps-pierce-native-mutable-generated.wasm')).arrayBuffer());return m.runMutablePierceFixture(bytes);}""")
  assert native==dict(model='ps',stamp='GENERATED NATIVE MUTABLE CARD ONLY',guestVerified=False,unlocks=False),native
  print(engine+' (cloud desktop): generated native P’s SIO program/erase, busy/status, card isolation, interrupted eject, internal CCP1 zero NOR/overlay changes. No stock acceptance.',flush=True);b.close();raise SystemExit(0)
 if os.getenv('TAMA_TEST_NATIVE')=='1':
  native=page.evaluate("""async()=>{const m=await import('/dev-harness/ps-pierce-native-fixture.mjs');const bytes=new Uint8Array(await (await fetch('/dev-harness/ps-pierce-native-generated.wasm')).arrayBuffer());return m.runNativePierceFixture(bytes);}""")
  assert native==dict(model='ps',stamp='GENERATED NATIVE MMIO ONLY',guestVerified=False,unlocks=False),native
  print(engine+' (cloud desktop): actual archived Color P’s generated select/SIO MMIO, distinct iD L refusal, clean eject checkpoint, selected eject and write quarantine. No real guest/pack/physical acceptance.',flush=True);b.close();raise SystemExit(0)
 out=page.evaluate("""async()=>{const m=await import('/dev-harness/ps-pierce-spi-fixture.mjs');const bytes=new Uint8Array(await (await fetch('/dev-harness/ps-pierce-spi-generated.wasm')).arrayBuffer());return m.runPierceGeneratedFixture(bytes);}""");assert out==dict(model='ps',stamp='GENERATED CHIP COMPONENT ONLY',chip='GD25Q20-family read subset',guestMapped=False,unlocks=False),out
 print(engine+' (cloud desktop): documented P’s GD25Q20-family generated bit-clock reads, ID/status/dummy/power/selection, separate instances, unsupported write/out-of-range refused. No guest MMIO, stock media, transfer or physical device proof.',flush=True);b.close()
