"""Actual root shelf routes + shipped native cores, generated firmware only.
Real visible wall sampling, actual local saves, capture and profile reload.
No retail, physical phone, or full stock acceptance.
"""
import os,time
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
 if model in ('p1','p2'):return bytes(12288)
 b=bytearray(b'\xea'*(655360 if model=='tamago' else 786432))
 reset=0x3ffc if model=='tamago' else 0x7ffc
 if model=='friends':b[0x3ffc:0x3ffe]=b'\0\0'
 b[reset:reset+2]=b'\0\xc0';start=0 if model=='tamago' else 0x4000
 b[start:start+3]=bytes([0x4c,0,0xc0]);return bytes(b)
def stats(page,model):
 return page.evaluate("""async model=>{const {readPlay}=await import('/social/play-observer.mjs'),{readShowcaseCaptures}=await import('/social/profile-media.mjs');const rows=(await readPlay()).filter(x=>x.model===model),cap=(await readShowcaseCaptures()).captures.find(x=>x.media.model===model);return {ms:rows.reduce((s,x)=>s+x.ms,0),slots:rows.map(x=>x.slot),capture:cap?{width:cap.media.width,height:cap.media.height,slot:cap.media.slot}:null};}""",model)
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block',viewport={'width':390,'height':844})
 c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
 page=c.new_page();page.goto(origin+'/social/');page.locator('#autoCapture').check();page.goto(origin+'/')
 all_stats=[]
 for model,seconds in [('p1',12),('p2',14),('tamago',16),('friends',18)]:
  # Root launch via actual visible device button (not direct observer injection).
  page.locator(f'.device[data-model="{model}"]').click();expect(page.locator('#pearl-detail-primary')).to_be_visible(timeout=10000);page.locator('#pearl-detail-primary').click();expect(page.locator('#workspace')).to_be_visible(timeout=15000)
  page.locator('#romFile').set_input_files({'name':f'generated-{model}.bin','mimeType':'application/octet-stream','buffer':image(model)})
  expect(page.locator('#activeRom')).to_contain_text(f'generated-{model}.bin',timeout=20000)
  expect(page.locator('#launch')).to_be_enabled();page.locator('#launch').click()
  expect(page.locator('#pause')).to_be_visible(timeout=20000)
  started=time.monotonic();page.wait_for_timeout(seconds*1000)
  expect(page.locator('#pause')).to_be_visible()
  page.locator('#pause').click();expect(page.locator('#play')).to_be_visible()
  elapsed=(time.monotonic()-started)*1000
  # Wait for the actual observer flush; paused time must not accrue.
  page.wait_for_function("""async model=>{const {readPlay}=await import('/social/play-observer.mjs');return (await readPlay()).some(x=>x.model===model&&x.ms>3000);}""",arg=model,timeout=12000)
  page.wait_for_timeout(400);first=stats(page,model);page.wait_for_timeout(1300);second=stats(page,model)
  assert first['ms']==second['ms'] and first['capture'],(model,first,second)
  assert 3000<first['ms']<=elapsed+800,(model,first,elapsed)
  assert all(x.startswith(model+':') for x in first['slots']) and first['capture']['slot']==f'generated-{model}.bin',(model,first)
  expected=page.locator('#screen').evaluate('(c)=>[c.width,c.height]')
  assert [first['capture']['width'],first['capture']['height']]==expected,(model,first,expected)
  assert page.evaluate("async model=>{const s=await import('/social/profile-media.mjs'),entry=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model),current=document.querySelector('#screen'),source=current.getContext('2d').getImageData(0,0,current.width,current.height).data,bitmap=await createImageBitmap(entry.media.blob),copy=document.createElement('canvas');copy.width=current.width;copy.height=current.height;const ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const received=ctx.getImageData(0,0,copy.width,copy.height).data;return source.every((v,i)=>v===received[i]);}",model),model
  all_stats.append([model,round(first['ms']),round(elapsed)])
  page.locator('#backHome').click();expect(page.locator('#home')).to_be_visible(timeout=20000)
 assert len(all_stats)==4 and len({x[0] for x in all_stats})==4,all_stats
 # Actual saved P1 cold reopen, after a measured closed interval, through shelf.
 p1_before=stats(page,'p1')['ms']
 page.close();page=c.new_page();page.goto(origin+'/')
 page.locator('.device[data-model="p1"]').click();expect(page.locator('#pearl-detail-primary')).to_be_visible();page.locator('#pearl-detail-primary').click();expect(page.locator('#pause')).to_be_visible(timeout=30000)
 replay=page.locator('#status').get_attribute('data-classic-replay-ms');assert replay is not None and int(replay)>10000,replay
 page.wait_for_timeout(2500);page.locator('#pause').click();expect(page.locator('#play')).to_be_visible();page.wait_for_timeout(500);p1_after=stats(page,'p1')['ms']
 assert 250<p1_after-p1_before<5000,(p1_before,p1_after,replay)
 print(LABEL+' actual generated P1 saved root cold replay '+replay+'ms excluded from social; new foreground '+str(round(p1_after-p1_before))+'ms.',flush=True)
 page.locator('#backHome').click();expect(page.locator('#home')).to_be_visible(timeout=20000)
 labels={'friends':'Friends','tamago':'Tama-Go','p2':'P2 / Gen 2','p1':'Original P1'}
 expected_top=sorted([(model,stats(page,model)['ms']) for model in labels],key=lambda x:x[1],reverse=True)[:3]
 page.close();page=c.new_page();page.goto(origin+'/social/');expect(page.locator('#topPlayed article')).to_have_count(3,timeout=15000);expect(page.locator('#topPlayed article img')).to_have_count(3)
 for i,(model,_) in enumerate(expected_top):assert page.locator('#topPlayed article').nth(i).inner_text().startswith(labels[model])
 print(LABEL+' root shelf native generated P1/P2/Tama-Go/Friends active wall-ms + pause/exact-pixel capture/cold profile: '+repr(all_stats)+'; no retail proof.',flush=True);b.close()
