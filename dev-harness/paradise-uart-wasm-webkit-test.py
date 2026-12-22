"""Run a generated wasm fixture in an isolated loopback-served WebKit page."""
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

wasm = Path(sys.argv[1]).read_bytes()
runner = Path(__file__).with_name('paradise-uart-wasm-runner.mjs').read_bytes()
routes = {
    '/': ('text/html; charset=utf-8', b'<!doctype html><title>Generated Paradise/My Lab UART checks only</title>'),
    '/runner.mjs': ('text/javascript', runner),
    '/fixture.wasm': ('application/wasm', wasm),
}
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in routes:
            self.send_error(404)
            return
        mime, body = routes[self.path]
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *_):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            path = os.environ.get('WEBKIT_RUN')
            browser = p.webkit.launch(**({'executable_path': path} if path else {}))
            try:
                page = browser.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                receipt = page.evaluate("""async () => {
                  const {runArchivedParadiseUartWasmFixture} = await import('/runner.mjs');
                  const bytes = new Uint8Array(await (await fetch('/fixture.wasm')).arrayBuffer());
                  const receipt = await runArchivedParadiseUartWasmFixture(bytes);
                  const sameAbi = new Uint8Array(bytes.length+4);
                  sameAbi.set(bytes); sameAbi.set([0,2,1,120],bytes.length);
                  const abi = WebAssembly.Module.exports(await WebAssembly.compile(bytes));
                  if (JSON.stringify(abi) !== JSON.stringify(WebAssembly.Module.exports(await WebAssembly.compile(sameAbi)))) throw Error('ABI mismatch');
                  const tampered = bytes.slice(); tampered[tampered.length-1] ^= 1;
                  for (const [input, error] of [[new Uint8Array(), /Expected/], [sameAbi, /SHA-256/], [tampered,/SHA-256/]]) {
                    await runArchivedParadiseUartWasmFixture(input).then(
                      () => { throw Error('Invalid fixture accepted'); },
                      e => { if (!error.test(String(e))) throw e; }
                    );
                  }
                  return receipt;
                }""")
                assert receipt['stamp'] == 'SYNTHETIC TEST ONLY'
                assert receipt['passed'] and not receipt['stockVerified'] and not receipt['unlocks']
                assert not any(receipt[k] for k in ('gameFlowsVerified', 'networkTested'))
                assert receipt['controllerChecks'] == 6 and receipt['pairedChecks'] == 1
                assert receipt['paradiseToMyLab'] == 37 and receipt['myLabToParadise'] == 29 and receipt['fifoDepth'] == 16
                print(receipt)
            finally:
                browser.close()
    finally:
        server.shutdown()
