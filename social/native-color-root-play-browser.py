"""Actual 6-family Color root shelf and profile, generated S1C33 programs only.
No stock time, companion transfer, or actual RTC claim."""
import struct,time,hashlib
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
families=[('id',12),('idl',13),('ps',14),('fouru',15),('fouruplus',16),('pluscolor',17)]
def image(model):
 plus=model=='pluscolor';b=bytearray(0x400000 if plus else 0x800000);struct.pack_into('<I',b,0 if plus else 0x400000,0xc00400 if plus else 0x02000400);struct.pack_into('<H',b,0x400,0x1e00)
 if not plus:struct.pack_into('<H',b,0x400400,0x1e00)
 return bytes(b)
def stats(page,model):
 return page.evaluate("""async model=>{const m=await import('/social/play-observer.mjs'),s=await import('/social/profile-media.mjs'),rows=(await m.readPlay()).filter(x=>x.model===model),cap=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model);return {ms:rows.reduce((a,x)=>a+x.ms,0),rows,cap:cap?{width:cap.media.width,height:cap.media.height,slot:cap.media.slot}:null};}""",model)
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port);browser=launch_test_browser(p);c=browser.new_context(service_workers='block',viewport={'width':390,'height':844});c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')");page=c.new_page();page.goto(origin+'/social/');page.locator('#autoCapture').check();page.close();out=[]
 for model,seconds in families:
  page=c.new_page();page.goto(origin+'/');page.locator(f'.device[data-model="{model}"]').click();expect(page.locator('#pearl-detail-primary')).to_be_visible();page.locator('#pearl-detail-primary').click();expect(page.locator('#workspace')).to_be_visible()
  fw=image(model);digest=hashlib.sha256(fw).hexdigest();name=f'generated-{model}.bin';page.locator('#romFile').set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':fw});expect(page.locator('#activeRom')).to_contain_text(name,timeout=20000);start=time.monotonic();page.locator('#launch').click();expect(page.locator('#pause')).to_be_visible(timeout=30000);page.wait_for_timeout(seconds*1000);elapsed=(time.monotonic()-start)*1000;expect(page.locator('#pause')).to_be_visible();page.locator('#pause').click();expect(page.locator('#play')).to_be_visible();page.wait_for_timeout(500)
  first=stats(page,model);assert first['rows'] and first['cap'],(model,first);assert 3000<first['ms']<=elapsed+1500,(model,first['ms'],elapsed);assert all(x['slot']==model+':'+digest and x['edition']=='Unspecified edition' for x in first['rows']),(model,first);assert first['cap']=={'width':128,'height':128,'slot':name},(model,first['cap']);page.wait_for_timeout(1000);assert stats(page,model)['ms']==first['ms'],model
  same=page.evaluate("""async model=>{const s=await import('/social/profile-media.mjs'),entry=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model),current=document.querySelector('#screen'),source=current.getContext('2d').getImageData(0,0,128,128).data,bitmap=await createImageBitmap(entry.media.blob),copy=document.createElement('canvas');copy.width=128;copy.height=128;const ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const received=ctx.getImageData(0,0,128,128).data;return source.every((v,i)=>v===received[i]);}""",model);assert same,model
  # Generated test ROM does not set its native RTC, so do not discard a
  # protected game through the app's save gate. Close disposable context tab.
  out.append((model,round(first['ms'])));page.close();print(LABEL+' generated '+model+' active '+str(round(first['ms']))+'ms, pause and exact slot/pixel capture',flush=True)
 page=c.new_page();page.goto(origin+'/social/');expect(page.locator('#topPlayed article')).to_have_count(3);expect(page.locator('#topPlayed article img')).to_have_count(3);labels=page.locator('#topPlayed article p:first-child').all_inner_texts();expected=sorted(out,key=lambda x:x[1],reverse=True)[:3];actual=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');return m.topPlayed(await m.readPlay()).map(x=>x.model);}""");assert actual==[x[0] for x in expected],(actual,expected,labels);display={'pluscolor':'Plus Color','fouruplus':'4U+','fouru':'4U','ps':"P’s",'idl':'iD L','id':'iD'};assert all(labels[i].startswith(display[x[0]]+' ·') for i,x in enumerate(expected)),(labels,expected);print(LABEL+' actual six shipped native generated Color root routes, cold Top3 '+repr(expected)+'; no stock/RTC acceptance.',flush=True);browser.close()
