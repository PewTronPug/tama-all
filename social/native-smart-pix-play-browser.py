"""Generated native CPU media on ordinary Smart/Pix/Party routes only.
No proprietary firmware, optical code, stock acceptance or camera permission."""
import struct,time,hashlib,os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def image(model):
 if model=='smart':
  bank=bytearray(0x1000000);bank[:16]=b'GP-SPIF-HEADER--';struct.pack_into('<I',bank,0x7c,0x9000);return bytes(bank)
 # Unencrypted generated load-table as described by the archived Sonix
 # loader source. No product keys, assets or code; raw Thumb self branch.
 bank=bytearray(0x800000);bank[:8]=b'SONIXDEV';struct.pack_into('<II',bank,0x10,0x60000200,0x200);struct.pack_into('<I',bank,0x1f8,0x5a5a0001);struct.pack_into('<IIH',bank,0x200,0x20001000,9,0xe7fe);return bytes(bank)
def stats(page,model):
 return page.evaluate("""async model=>{const m=await import('/social/play-observer.mjs'),s=await import('/social/profile-media.mjs'),rows=(await m.readPlay()).filter(x=>x.model===model),cap=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model);return {ms:rows.reduce((a,x)=>a+x.ms,0),rows,cap:cap?{width:cap.media.width,height:cap.media.height,slot:cap.media.slot}:null};}""",model)
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);browser=launch_test_browser(p);failures=[]
 for model in os.getenv('TAMA_TEST_MODELS','smart,pix,pixparty').split(','):
  c=browser.new_context(service_workers='block',viewport={'width':390,'height':844});c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen');window.__cameraRequests=0;if(navigator.mediaDevices?.getUserMedia){navigator.mediaDevices.getUserMedia=()=>{window.__cameraRequests++;return Promise.reject(new DOMException('Generated QA camera denied','NotAllowedError'));};}");page=c.new_page();page.goto(origin+'/social/');page.locator('#autoCapture').check();page.goto(origin+'/')
  try:
   page.locator("#pixTile" if model=="pix" else f'.device[data-model="{model}"]').click();expect(page.locator('#pearl-detail-primary')).to_be_visible();page.locator('#pearl-detail-primary').click();expect(page.locator('#workspace')).to_be_visible(timeout=20000);name='generated-'+model+'.bin';fw=image(model);digest=hashlib.sha256(fw).hexdigest();page.locator('#romFile').set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':fw});expect(page.locator('#activeRom')).to_contain_text(name,timeout=20000);start=time.monotonic();page.locator('#launch').click();expect(page.locator('#pause')).to_be_visible(timeout=45000);page.wait_for_timeout(14000);elapsed=(time.monotonic()-start)*1000;expect(page.locator('#pause')).to_be_visible();page.locator('#pause').click();expect(page.locator('#play')).to_be_visible();page.wait_for_timeout(800)
   first=stats(page,model);assert first['rows'] and first['cap'],(model,first);assert 3000<first['ms']<=elapsed+1000,(model,first['ms'],elapsed);assert all(x['slot']==model+':'+digest and x['edition']=='Unspecified edition' for x in first['rows']),first;assert first['cap']=={'width':128,'height':128,'slot':name},first['cap'];page.wait_for_timeout(1200);assert stats(page,model)['ms']==first['ms'];assert page.evaluate('window.__cameraRequests===0');
   same=page.evaluate("""async model=>{const s=await import('/social/profile-media.mjs'),entry=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model),current=document.querySelector('#screen'),source=current.getContext('2d').getImageData(0,0,128,128).data,bitmap=await createImageBitmap(entry.media.blob),copy=document.createElement('canvas');copy.width=128;copy.height=128;const ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const received=ctx.getImageData(0,0,128,128).data;return source.every((v,i)=>v===received[i]);}""",model);assert same,model
   if model in ('pix','pixparty'):
    assert page.locator('#pixUseCamera').get_attribute('data-state')=='off';assert page.locator('#pixUseCamera').is_disabled();page.locator('#play').click();expect(page.locator('#pause')).to_be_visible();assert page.locator('#pixUseCamera').is_disabled()==(model=='pixparty');assert page.evaluate('window.__cameraRequests===0');page.locator('#pause').click()
   page.close();page=c.new_page();page.goto(origin+'/social/');expect(page.locator('#topPlayed article')).to_have_count(1);expect(page.locator('#topPlayed article img')).to_have_count(1);print(LABEL+' actual '+model+' generated route active '+str(round(first['ms']))+'ms, paused total, exact pixels, no camera requests, cold screenshot; no stock.',flush=True)
  except Exception as ex:
   try:status=page.locator('#status').inner_text(timeout=1000);toast=page.locator('#toast').inner_text(timeout=1000)
   except Exception:status='unavailable';toast='unavailable'
   failures.append((model,str(ex),status,toast));print('FAILED '+model+' '+str(ex)+' '+status+' '+toast,flush=True)
  finally:c.close()
 browser.close();assert not failures,failures
