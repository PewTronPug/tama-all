"""Separate generated Party native Sonix CAP and CPU-copied YUYV.
Independent host decoder reads actual native guest RAM; never stock scanner.
"""
import os,threading,hashlib,base64
from pathlib import Path
from urllib.parse import urlsplit
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from PIL import Image
import zxingcpp
root=Path(__file__).resolve().parents[1]
paths=['dev-harness/pix-party-tamacube-candidate.mjs','dev-harness/pixparty-tamacode-reference.mjs','dev-harness/native-byte-length.mjs','companion/vendor/qrcode-generator.mjs','dev-harness/pix-party-tamacube-qr-generated.wasm']
routes={'/':('text/html',b'<title>Generated Pix Party native YUYV QR diagnostic</title>')}
for path in paths:routes['/'+path]=('application/wasm' if path.endswith('.wasm') else 'text/javascript',(root/path).read_bytes())
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if path not in routes:self.send_error(404);return
  mime,body=routes[path];self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
def verify_party(payload):
 assert len(payload)==53
 key=hashlib.sha256(payload[:3]+b'z7CM9GpFmH7Nq5XSVs48NkDha2SnuZpk').digest()[:16].hex().encode()
 body=bytes(v^key[i%32] for i,v in enumerate(payload[3:]))
 assert body[:4]==b'TG2\x08' and int.from_bytes(body[4:8],'little')==0x3142414c
 stats=int.from_bytes(body[8:14],'little')
 for value,width in ((3,8),(12,10),(0,6),(0,6),(2,8),(10,10)):
  assert stats&((1<<width)-1)==value;stats>>=width
 profile=int.from_bytes(body[14:17],'little')
 for value,width in ((1,4),(1,5),(3,4),(0,6)):
  assert profile&((1<<width)-1)==value;profile>>=width
 name=int.from_bytes(body[17:20],'big')>>3
 alphabet=' 0123456789+-ABCDEFGHIJKLMNOPQRSTUVWXYZ'
 assert ''.join(alphabet[((name>>i)&127)-0x28] for i in (14,7,0))=='LAB'
 assert not any(body[20:])
with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as p:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 for engine in os.getenv('TAMA_TEST_ENGINES','chromium,webkit').split(','):
  b=getattr(p,engine).launch(**({'executable_path':os.environ['CHROMIUM_RUN'],'args':['--no-sandbox']} if engine=='chromium' else {}))
  try:
   page=b.new_page();page.goto('http://127.0.0.1:'+str(server.server_port))
   for case in ('intact','finder-damaged','cancel'):
    r=page.evaluate("""async caseId=>{const {proveGeneratedPartyTamaCode:prove}=await import('/dev-harness/pix-party-tamacube-candidate.mjs');const binary=new Uint8Array(await(await fetch('/dev-harness/pix-party-tamacube-qr-generated.wasm')).arrayBuffer()),r=await prove({binary,caseId});
     const encode=b=>{let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s);};
     return caseId==='cancel'?r:{...r,nativeOpticalReference:encode(r.nativeOpticalReference),generatedPayload:encode(r.generatedPayload)};}""",case)
    assert r['pendingCheckpointRejected'] and r['rollbackExact'] and not r['stockScanVerified'] and not r['opticalScanStateConfirmed'] and not r['unlocks']
    if case=='cancel':
     assert 0<r['partialLines']<240;print(engine,'Party native pending CAP cancel, no active checkpoint, exact rollback.',flush=True);continue
    assert r['actualNativeYuyvBytes']==153600 and r['actualNativeCaptureLines']==240 and r['nativeFrameTicks']==4 and r['terminalCycles']=='5120000'
    assert r['fullFlashExact'] and r['freshNativeStateExact'] and r['freshNativeLcdExact'] and r['displacedRetained'] and not r['originalPixDmaUsed']
    raw=base64.b64decode(r['nativeOpticalReference']);payload=base64.b64decode(r['generatedPayload'])
    assert hashlib.sha256(raw).hexdigest()==r['nativeRamSha256']
    assert hashlib.sha256(payload).hexdigest()=='009dd8691b89227376811e7393ea5daf11911e00a47809729237e0c754fd5653'
    verify_party(payload)
    assert set(raw[1::2])=={128}
    im=Image.frombytes('L',(320,240),raw[0::2])
    result=zxingcpp.read_barcode(im,formats=zxingcpp.BarcodeFormat.QRCode)
    if case=='intact':
     assert result and result.bytes==payload;verify_party(result.bytes)
     print(engine,'Party native Sonix CAP/CPU-copy 153,600 YUYV bytes from 240 lines; independent binary TG2 party QR decoded; exact native state/flash/LCD/rollback.',flush=True)
    else:
     assert not result
     print(engine,'Party native CPU-copied finder-damaged YUYV cannot be decoded; exact rollback.',flush=True)
  finally:b.close()
 server.shutdown()
