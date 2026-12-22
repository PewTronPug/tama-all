"""Run local generated T18 toy IR fixture; serve exactly two fixture assets."""
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def do_GET(self):
        routes = {'/': (b'<!doctype html><title>Generated T18 toy IR only</title>', 'text/html'),
                  '/toy.mjs': (Path(__file__).with_name('meets-toy-ir-wasm.mjs').read_bytes(), 'text/javascript'),
                  '/toy.wasm': (Path(os.environ['MEETS_TOY_IR_WASM']).read_bytes(), 'application/wasm')}
        resource = routes.get(self.path)
        if not resource:
            self.send_error(404)
            return
        data, mime = resource
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(data)

with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    try:
        page=browser.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        result=page.evaluate("""async()=>{
          const m=await import('/toy.mjs');
          const bytes=new Uint8Array(await(await fetch('/toy.wasm')).arrayBuffer());
          const tested=await m.exerciseMeetsToyIrFixture(bytes);
          const changed=bytes.slice(); changed[changed.length-2]^=1;
          let refused=false;
          try{await m.openMeetsToyIrFixture(changed);}catch{refused=true;}
          return {...tested,refused};
        }""")
        assert result['bytesDelivered']==18 and result['isolatedInstances']==2 and result['refused'],result
        assert not result['stationVerified'] and not result['unlocks'],result
        print('Chromium:', result)
    finally:
        browser.close()
