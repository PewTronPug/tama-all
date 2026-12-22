"""Actual original Pix native CPU-copied binary QR pixels, independent ZXing.
Only generated diagnostic data leaves the native SRAM; no stock scan proof.
Optional local optical source review is read-only and never stores payload/image.
"""
import os,threading,hashlib,base64
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from PIL import Image
import zxingcpp
root=Path(__file__).resolve().parents[1]
paths=['dev-harness/pix-original-generated-cpu-dma.mjs','dev-harness/pix-tamacode-download-reference.mjs','dev-harness/native-byte-length.mjs','companion/vendor/qrcode-generator.mjs','tests/pix/pix-virtual-camera.mjs','tests/pix/pix-photo-codec.mjs','tests/pix/jpeg-scan-lab.mjs','tests/pix/locate-album-photo.mjs','tests/pix/pix-save-compat.mjs','tests/pix/pix-sprites.mjs','tests/pix/pkg/pocketpet_wasm.js','tests/pix/pkg/pix_fast_bg.wasm']
routes={'/':('text/html',b'<title>Generated original Pix QR native DMA, not retail scan</title>')}
for path in paths:routes['/'+path]=('application/wasm' if path.endswith('.wasm') else 'text/javascript',(root/path).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
def decode_download(payload):
 assert len(payload)==53
 seed=payload[:3];key=hashlib.sha256(seed+b'z7CM9GpFmH7Nq5XSVs48NkDha2SnuZpk').digest()[:16].hex().encode()
 body=bytes(v^key[i%32] for i,v in enumerate(payload[3:]))
 assert body[:4]==b'TMG\x07' and all(v==0 for v in body[6:])
 return int.from_bytes(body[4:6],'little',signed=True)
if os.getenv('PIX_LOCAL_MISSION_APPROVED')=='1':
 path=Path(os.environ['PIX_LOCAL_MISSION_PNG']);assert path.is_absolute()
 assert hashlib.sha256(path.read_bytes()).hexdigest()=='8332ea5bce4ba4174f6e308c75c06772722dfe360f0985d71cc4653338d13cc1'
 with Image.open(path) as poster:
  assert poster.size==(1920,1075)
  result=zxingcpp.read_barcode(poster.crop((1033,135,1853,955)))
 assert result and result.format==zxingcpp.BarcodeFormat.QRCode and decode_download(result.bytes)==16412
 assert hashlib.sha256(result.bytes).hexdigest()=='d90f1b97999bda29dd610b5790e737e848fb03d386a383a6d6f085e4a0a0bcfb'
 print('Exact local first-party original Mission independently decoded, 53-byte TMG download structure verified; no image/payload distributed.',flush=True)
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   for case in ('intact','finder-damaged'):
    r=page.evaluate("""async caseId=>{const {proveOriginalPixGeneratedTamaCode:prove}=await import('/dev-harness/pix-original-generated-cpu-dma.mjs');const binary=new Uint8Array(await(await fetch('/tests/pix/pkg/pix_fast_bg.wasm')).arrayBuffer()),r=await prove({binary,caseId});
     const encode=b=>{let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s);};
     return {...r,nativeOpticalReference:encode(r.nativeOpticalReference),generatedPayload:encode(r.generatedPayload)};}""",case)
    assert r['actualNativeDmaBlocks']==18 and r['actualGuestCpuCopiedBytes']==55296 and r['terminalPC']==94 and r['terminalCycles']=='9120017'
    assert all(r[k] for k in ('generatedTamaCode','freshNativeStateExact','freshNativeLcdExact','rollbackExact','displacedRetained'))
    assert not any(r[k] for k in ('cameraConsentRequested','stockScanVerified','opticalScanStateConfirmed','unlocks'))
    raw=base64.b64decode(r['nativeOpticalReference']);payload=base64.b64decode(r['generatedPayload'])
    assert hashlib.sha256(raw).hexdigest()==r['nativeRamSha256']==r['inputSha256']
    assert decode_download(payload)==16412
    # Decode ONLY the bytes returned from actual native CPU-copied SRAM.
    # No camera permission, image file or original source raster read here.
    pixels=bytearray()
    for i in range(0,len(raw),2):
     v=raw[i]|raw[i+1]<<8;assert v in (0,65535);pixels.append(255 if v else 0)
    im=Image.frombytes('L',(192,144),bytes(pixels))
    result=zxingcpp.read_barcode(im,formats=zxingcpp.BarcodeFormat.QRCode)
    if case=='intact':
     assert result and result.bytes==payload and decode_download(result.bytes)==16412
     print(engine,'actual native SRAM RGB565 18 strips/55,296 bytes; independent ZXing decoded exact 53-byte generated original TMG download; native rollback exact.',flush=True)
    else:
     assert not result
     print(engine,'same actual native DMA of three erased QR finders; independent ZXing rejects; native rollback exact.',flush=True)
  finally:b.close()
 server.shutdown()
