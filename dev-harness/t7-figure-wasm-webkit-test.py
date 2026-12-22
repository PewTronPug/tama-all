"""Run a generated wasm fixture in an isolated loopback-served WebKit page."""
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

wasm = Path(sys.argv[1]).read_bytes()
runner = Path(__file__).with_name('t7-figure-wasm-runner.mjs').read_bytes()
routes = {
    '/': ('text/html; charset=utf-8', b'<!doctype html><title>Generated Tama-Go figure SPI checks only</title>'),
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
                  const {runArchivedT7FigureWasmFixture} = await import('/runner.mjs');
                  return runArchivedT7FigureWasmFixture(new Uint8Array(await (await fetch('/fixture.wasm')).arrayBuffer()));
                }""")
                assert receipt['stamp'] == 'SYNTHETIC TEST ONLY'
                assert receipt['deviceFamily'] == 'Tama-Go figure SPI'
                assert receipt['passed'] and not receipt['stockVerified'] and not receipt['unlocks']
                print(receipt)
            finally:
                browser.close()
    finally:
        server.shutdown()
