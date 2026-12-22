"""Original Pix pinned ordinary native CPU generated optical DMA diagnostic."""
import os,threading,base64
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
paths=['dev-harness/pix-original-generated-cpu-dma.mjs','dev-harness/pix-tamacode-download-reference.mjs','companion/vendor/qrcode-generator.mjs','dev-harness/native-byte-length.mjs','tests/pix/pix-virtual-camera.mjs','tests/pix/pix-photo-codec.mjs','tests/pix/jpeg-scan-lab.mjs','tests/pix/locate-album-photo.mjs','tests/pix/pix-save-compat.mjs','tests/pix/pix-sprites.mjs','tests/pix/pkg/pocketpet_wasm.js','tests/pix/pkg/pix_fast_bg.wasm']
routes={'/':('text/html',b'<title>Generated Original Pix native camera DMA</title>')}
for path in paths:routes['/'+path]=('application/wasm' if path.endswith('.wasm') else 'text/javascript',(root/path).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   results=page.evaluate("""async()=>{const {proveOriginalPixGeneratedCpuDma:prove,proveOriginalPixGeneratedFullFrame:full}=await import('/dev-harness/pix-original-generated-cpu-dma.mjs');const binary=new Uint8Array(await(await fetch('/tests/pix/pkg/pix_fast_bg.wasm')).arrayBuffer()),out=[];for(const caseId of ['normal','corrupt','no-frame','cancel'])out.push(await prove({binary,caseId}));out.push(await full({binary}));return out;}""")
   for r,match in zip(results[:3],[[True,True],[True,False],[False,False]]):
    assert r['match']==match and r['actualGuestCpuCopiedBytes']==6144 and r['actualNativeDmaBlocks']==2 and r['terminalPC']==124 and r['terminalCycles']=='1440002'
    assert all(r[k] for k in ('pendingCheckpointRejected','freshNativeStateExact','freshNativeLcdExact','rollbackExact','displacedRetained')) and not r['cameraConsentRequested']
   assert results[3]['pendingCheckpointRejected'] and results[3]['rollbackExact'] and results[3]['canceledCycles']=='480001'
   r=results[4];assert r['actualNativeDmaBlocks']==18 and r['actualGuestCpuCopiedBytes']==55296 and r['counts']==list(range(1,19)) and r['terminalPC']==94 and r['terminalCycles']=='9120017'
   assert r['nativeRamSha256']==r['inputSha256']=='7c3a82bb0a79b6fe1d49186e4427141c94ea92bb24cc1dcbae841513b60c1c55' and r['freshNativeStateExact'] and r['freshNativeLcdExact'] and r['rollbackExact'] and r['displacedRetained']
   assert all(r['stamp']=='SYNTHETIC TEST ONLY' and not r['stockScanVerified'] and not r['opticalScanStateConfirmed'] and not r['unlocks'] for r in results)
   print(engine+' actual original Pix native CPU two CSC DMA blocks 6144 bytes read/copied to disjoint native SRAM, exact guest state/LCD fresh and rollback, corrupt/null frame/cancel negative and full 18-block native CPU exact RGB565 (5/5).',flush=True)
   if os.getenv('PIX_PRIVATE_REF_APPROVED')=='1':
    path=Path(os.environ['PIX_PRIVATE_REF_RGB565']);assert path.is_absolute()
    ref=base64.b64encode(path.read_bytes()).decode()
    r=page.evaluate("""async encoded=>{const {proveOriginalPixGeneratedFullFrame:full}=await import('/dev-harness/pix-original-generated-cpu-dma.mjs');const binary=new Uint8Array(await(await fetch('/tests/pix/pkg/pix_fast_bg.wasm')).arrayBuffer()),reference=Uint8Array.from(atob(encoded),v=>v.charCodeAt(0));return await full({binary,reference,approvedReference:true});}""",ref)
    assert r['privateOpticalReference'] and r['actualGuestCpuCopiedBytes']==55296 and r['nativeRamSha256']==r['inputSha256']=='ee5157220053b8ae1fa980015572a62eeaae48f819ab032be3a8848ccd3d2b2c' and not r['opticalScanStateConfirmed'] and not r['unlocks']
    print(engine+' exact private optical reference 55,296 native CPU-copied bytes, fresh native rollback; no stock QR acceptance (1/1).',flush=True)
  finally:b.close()
 server.shutdown()
