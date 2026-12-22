"""Normal root shelf, actual native generated Capybara Cortex-M execution.
No real firmware, stock playdate, key, or guest-link proof."""
import struct,time
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
# Raw Cortex-M test image, allowed by existing loader's distinct raw-image
# path. Real ARM Thumb self-branch, no proprietary or encrypted code.
image=bytearray(16*1024*1024);struct.pack_into('<IIH',image,0,0x20001000,9,0xe7fe)
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);c=b.new_context(service_workers='block',viewport={'width':390,'height':844});c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
 page=c.new_page();page.goto(origin+'/social/');page.locator('#autoCapture').check();page.goto(origin+'/')
 page.locator('.device[data-model="paradise"]').click();expect(page.locator('#pearl-detail-primary')).to_be_visible();page.locator('#pearl-detail-primary').click();expect(page.locator('#workspace')).to_be_visible();expect(page.locator('#friendsPlaydate')).to_be_hidden()
 page.locator('#romFile').set_input_files({'name':'generated-raw-cortex.bin','mimeType':'application/octet-stream','buffer':bytes(image)});expect(page.locator('#activeRom')).to_contain_text('generated-raw-cortex.bin',timeout=20000);expect(page.locator('#friendsPlaydate')).to_be_hidden();page.locator('#launch').click();expect(page.locator('#pause')).to_be_visible(timeout=30000);expect(page.locator('#friendsPlaydate')).to_be_visible(timeout=30000)
 start=time.monotonic();page.wait_for_timeout(12000);elapsed=round((time.monotonic()-start)*1000)
 page.wait_for_function("""async()=>{const m=await import('/social/play-observer.mjs');return (await m.readPlay()).some(x=>x.model==='paradise'&&x.ms>3000);}""",timeout=15000)
 with page.expect_popup() as popup:page.locator('#friendsPlaydate').click()
 child=popup.value;expect(child.locator('#loadedEdition')).to_contain_text('A running Paradise workspace was confirmed',timeout=10000);expect(child.locator('#loadedEdition')).to_contain_text('cannot verify the loaded edition');expect(child.locator('#planet')).to_have_value('');assert not child.locator('#sendInvite').is_enabled();child.close()
 page.bring_to_front();page.locator('#pause').click();expect(page.locator('#play')).to_be_visible();expect(page.locator('#friendsPlaydate')).to_be_hidden();page.wait_for_timeout(500)
 data=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs'),s=await import('/social/profile-media.mjs'),rows=(await m.readPlay()).filter(x=>x.model==='paradise'),cap=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model==='paradise');return {rows,cap:cap?{width:cap.media.width,height:cap.media.height,slot:cap.media.slot}:null};}""");assert data['rows'] and data['cap'],data
 assert all(x['slot'].startswith('paradise:') and x['edition']=='Unspecified edition' for x in data['rows']),data
 total=sum(x['ms'] for x in data['rows']);assert 3000<total<=elapsed+10000,total;assert data['cap']=={'width':128,'height':128,'slot':'generated-raw-cortex.bin'},data
 assert page.evaluate("async model=>{const s=await import('/social/profile-media.mjs'),entry=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model),current=document.querySelector('#screen'),source=current.getContext('2d').getImageData(0,0,current.width,current.height).data,bitmap=await createImageBitmap(entry.media.blob),copy=document.createElement('canvas');copy.width=current.width;copy.height=current.height;const ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const received=ctx.getImageData(0,0,copy.width,copy.height).data;return source.every((v,i)=>v===received[i]);}",'paradise')
 page.wait_for_timeout(1500);after=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');return (await m.readPlay()).filter(x=>x.model==='paradise').reduce((s,x)=>s+x.ms,0);}""");assert after==total,(total,after)
 page.locator('#backHome').click();expect(page.locator('#home')).to_be_visible(timeout=30000);page.close();page=c.new_page();page.goto(origin+'/social/');expect(page.locator('#topPlayed article')).to_have_count(1);expect(page.locator('#topPlayed article img')).to_have_count(1)
 print(LABEL+' actual generated Paradise normal root CPU boot, post-load picker confirmed, native active wall-ms '+str(round(total))+', paused unchanged, cold profile 128x128 capture; no stock edition or playdate proof.',flush=True);b.close()
