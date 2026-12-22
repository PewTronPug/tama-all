"""Actual separate browser WASM native T18 optional SPI checkpoint proof.
Generated ROM and temporary candidate only. No stock/save mutation.
"""
import hashlib
import os
import pathlib
import runpy
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
harness=runpy.run_path(str(HERE/'native-meets-toy-cpu-review.py'))
source_tree,ROM,TERMINAL=harness['source_tree'],harness['ROM'],harness['TERMINAL']
ZIG=os.environ.get('ZIG','/tmp/tama-zig/ziglang/zig')
assert subprocess.check_output([ZIG,'version'],text=True).strip()=='0.15.2'
with tempfile.TemporaryDirectory() as d:
    tmp=pathlib.Path(d);src=source_tree(tmp);binary=tmp/'candidate.wasm'
    names=('pp_web_on_save_size','pp_web_on_save','pp_web_on_frame','pp_d2_toy_open','pp_d2_toy_start','pp_d2_toy_tick','pp_d2_toy_cycles','pp_d2_toy_tx_deadline','pp_d2_toy_byte_cycles','pp_d2_toy_rx_cycle','pp_d2_toy_txn','pp_d2_toy_waiting','pp_d2_toy_consumed','pp_d2_toy_native_rx_count','pp_d2_toy_take','pp_d2_toy_offer','pp_d2_toy_checkpoint_size','pp_d2_toy_capture','pp_d2_toy_restore','pp_d2_toy_alloc','pp_d2_toy_free','tg18_d2_toy_register_offset','tg18_d2_toy_register_count_offset')
    subprocess.run([ZIG,'cc','-target','wasm32-wasi','-mexec-model=reactor','-O2','-DT18_HOLE_IX','-DT18_LINK','-Wl,-z,stack-size=1048576','-Wl,--strip-all',*['-Wl,--export='+n for n in names],*src,'-o',str(binary)],check=True,env={**os.environ,'ZIG_GLOBAL_CACHE_DIR':str(tmp/'global'),'ZIG_LOCAL_CACHE_DIR':str(tmp/'local')})
    payload=binary.read_bytes();print('private generated wasm bytes/hash',len(payload),hashlib.sha256(payload).hexdigest(),flush=True)
    routes={'/':('text/html',b'<title>Generated T18 native SPI checkpoint extension test</title>'),'/candidate.wasm':('application/wasm',payload),'/generated.bin':('application/octet-stream',ROM),'/review.mjs':('text/javascript',(HERE/'native-meets-toy-cpu-browser.mjs').read_bytes())}
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            path=urlsplit(self.path).path
            if path not in routes:self.send_error(404);return
            mime,data=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
        def log_message(self,*_):pass
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
            b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
            try:
                page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
                result=page.evaluate("""async args=>{const {run}=await import('/review.mjs');return run(args);}""",{'firmwareSha':hashlib.sha256(ROM).hexdigest(),'wasmSha':hashlib.sha256(payload).hexdigest(),'terminal':TERMINAL})
                assert result['stamp']=='SYNTHETIC TEST ONLY' and result['nativePeerBytes']==8 and result['cancelRollback'] and result['rollbackExact'] and not result['unlocks'],result
                print(engine,result,flush=True)
            finally:b.close()
        server.shutdown()
