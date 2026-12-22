"""Real Chromium native Smart card probe; only generated RAM media/firmware."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=ROOT)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    engine=os.getenv('TAMA_TEST_ENGINE','chromium'); b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    page=b.new_page()
    page.route(f'{origin}/isolated-smart-card-abi',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
    page.goto(f'{origin}/isolated-smart-card-abi')
    result=page.evaluate("""async()=>{
      const {openSmartGeneratedCard}=await import('/dev-harness/smart-card-browser-runtime.mjs');
      const binary=new Uint8Array(await (await fetch('/dev-harness/smart-card-native-disposable.wasm')).arrayBuffer());
      const s=await openSmartGeneratedCard({binary,syntheticConsent:true});
      try{
        const p=s.probe(),mounted=s.mount(p.revision);
        let refused=false;try{s.snapshot();}catch{refused=true;}
        const oversized=new Uint8Array(0x40001);Object.defineProperty(oversized,'length',{value:1});let bounded=false;try{s.restore(oversized);}catch(e){bounded=/fresh generated/.test(e.message);}const intact=s.probe().nativeCycles===0n;
        return {mounted,refused,bounded,intact,cs:p.chipSelected,nor:p.internalNorBusy,cycles:String(p.nativeCycles),verified:s.stockCardVerified};
      }finally{s.free();}
    }""")
    assert result==dict(mounted=False,refused=True,bounded=True,intact=True,cs=True,nor=False,cycles='0',verified=False),result
    print(engine+' (cloud desktop) actual isolated Smart WASM: native CS refuses mount/snapshot, spoofed snapshot geometry rejected before native write; NOR stays separate; no stock.')
