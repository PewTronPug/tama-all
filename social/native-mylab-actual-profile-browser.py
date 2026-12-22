"""Actual private My Lab native worker + normal profile UI, fixed generated only.

No worker replacement, patched key path, original ROM, user save or stock claim.
The fixture's synthetic AES/key0 and header exist only to exercise the original
local loader; user-visible stock/game or physical acceptance is never inferred.
"""
import hashlib,json,os,pathlib,runpy,struct,sys,time
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parent
fixture=runpy.run_path(str(HERE/'native-mylab-generated-fixture.py'))
image,page_data,terminal=fixture['generated_rom']();sha=hashlib.sha256(image).hexdigest()
assert sha=='aa617f1648fdfac943c907654270ea0eb78e64a3e25d15a26638c5144a51a039'
expected_save=b'MLAPP001'+bytes.fromhex(sha)+b'\x01\x00'+page_data
save_sha=hashlib.sha256(expected_save).hexdigest()
# Native rotated physical 160x128 raster: colored pixels at (0,0) and (0,1).
def rgba(continued):
 p=bytearray(b'\x00\x00\x00\xff'*(160*128));p[:4]=b'\x00\x00\xff\xff' if continued else b'\xff\x00\x00\xff';p[640:644]=b'\xff\x00\x00\xff' if continued else b'\x00\xff\x00\xff';return bytes(p)
frame_sha=[hashlib.sha256(rgba(i)).hexdigest() for i in (0,1)]
class Quiet(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/private-generated-only.bin':
   self.send_response(200);self.send_header('Content-Type','application/octet-stream');self.send_header('Content-Length',str(len(image)));self.end_headers();self.wfile.write(image);return
  return super().do_GET()
 def log_message(self,*args):pass
DIGEST="""async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')"""
PLAY="""async()=>{const m=await import('/social/play-observer.mjs');return (await m.readPlay()).filter(x=>x.model==='mylab');}"""
STORAGE="""async id=>{const m=await import('/my-lab/native/mylab-appdata-storage.mjs');const s=await m.openLabStorage(id);try{const r=await s.read();if(!r)return null;return {serial:r.serial,len:r.bytes.length,sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',r.bytes)),x=>x.toString(16).padStart(2,'0')).join('')};}finally{s.close();}}"""
CANVAS="""async()=>{const c=document.querySelector('canvas'),b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');}"""
CAPTURE="""async()=>{const s=await import('/social/profile-media.mjs'),r=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model==='mylab');if(!r)return null;const bitmap=await createImageBitmap(r.media.blob),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const b=ctx.getImageData(0,0,c.width,c.height).data;return {width:c.width,height:c.height,model:r.media.model,slot:r.media.slot,edition:r.media.edition,sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')};}"""
def wait_value(page,expr,predicate,timeout=40):
 end=time.monotonic()+timeout
 while time.monotonic()<end:
  v=page.evaluate(expr)
  if predicate(v):return v
  page.wait_for_timeout(250)
 raise AssertionError(('timed out',expr,v,page.locator('#status').inner_text() if page.locator('#status').count() else ''))
def assert_capture(cap,stage):
 assert cap==dict(width=160,height=128,model='mylab',slot='My Lab local workspace',edition='My Lab 1.0.00',sha=frame_sha[stage]),cap
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block',viewport={'width':390,'height':844})
 # Separate native direct witness; no persisted app state or key scan bypass
 # in actual UI. Synthetic key0 is supplied only to this direct native
 # reference invocation of the actual compiled core.
 direct=c.new_page();direct.goto(origin+'/my-lab/native/')
 actual=direct.evaluate("""async()=>{const m=await import('./pocketpet_wasm.js');await m.default();const bytes=new Uint8Array(await(await fetch('/private-generated-only.bin')).arrayBuffer()),g=new m.BrowserCore(),r=new m.BrowserCore(),bad=new m.BrowserCore();const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),v=>v.toString(16).padStart(2,'0')).join('');try{
 g.load_mylab_native(bytes,0);g.tick(16000);const f=g.frame(),save=g.mylab_appdata_save(),before={pc:g.program_counter(),cycles:String(g.execution_cycles()),frame:await hash(f),save:await hash(save),len:save.length};
 r.load_mylab_native(bytes,0);const restored=r.mylab_appdata_restore(save);r.tick(16000);const continued={pc:r.program_counter(),cycles:String(r.execution_cycles()),frame:await hash(r.frame()),save:await hash(r.mylab_appdata_save())};
 const corrupted=save.slice();corrupted[42+0x90]^=1;bad.load_mylab_native(bytes,0);const refused=!bad.mylab_appdata_restore(corrupted);bad.tick(16000);return {before,continued,restored,refused,badFrame:await hash(bad.frame())};
 }finally{g.free();r.free();bad.free();bytes.fill(0);}}""")
 assert actual['before']==dict(pc=terminal,cycles='1536000',frame=frame_sha[0],save=save_sha,len=4138),actual
 assert actual['continued']==dict(pc=terminal,cycles='1536001',frame=frame_sha[1],save=save_sha) and actual['restored'] and actual['refused'] and actual['badFrame']==frame_sha[0],actual
 direct.close()
 page=c.new_page();page.goto(origin+'/social/');page.locator('#autoCapture').check()
 page.goto(origin+'/my-lab/native/')
 # Actual page file upload, worker, synthetic local key preparation and
 # durable native APPDATA path. No request interception or init script.
 def launch(stage):
  page.locator('#file').set_input_files({'name':'SYNTHETIC-ONLY-generated-mylab.bin','mimeType':'application/octet-stream','buffer':image})
  expect(page.locator('#status')).to_contain_text('Native My Lab running',timeout=60000)
  # Rendering starts after native generated LCD writes, not a mock frame.
  wait_value(page,CANVAS,lambda x:x==frame_sha[stage])
  expect(page.locator('#save-status')).to_contain_text('saved' if stage==0 else 'progress found',timeout=20000)
  record=page.evaluate(STORAGE,sha);assert record==dict(serial=1,len=4138,sha=save_sha),record
  return record
 began=time.monotonic();launch(0)
 initial=wait_value(page,PLAY,lambda rows:sum(r['ms'] for r in rows)>3000)
 cap=wait_value(page,CAPTURE,lambda r:r is not None and r['sha']==frame_sha[0]);assert_capture(cap,0)
 live=page.evaluate(PLAY);assert all(r['slot']=='mylab-workspace' and r['edition']=='My Lab 1.0.00' for r in live)
 first=sum(r['ms'] for r in live);assert first<=1000*(time.monotonic()-began)+2000 and first>3000
 # Close actual native guest through durable UI, then cold profile.
 page.locator('#stop').click();expect(page.locator('#status')).to_contain_text('Game closed',timeout=30000)
 first_closed=sum(r['ms'] for r in page.evaluate(PLAY));page.wait_for_timeout(1500);assert sum(r['ms'] for r in page.evaluate(PLAY))==first_closed
 page.close();page=c.new_page();page.goto(origin+'/social/')
 expect(page.locator('#topPlayed')).to_contain_text('My Lab');expect(page.locator('#topPlayed article img')).to_have_count(1)
 assert_capture(page.evaluate(CAPTURE),0)
 # Reopen through same normal UI using same generated ROM; actual restored
 # native APPDATA marker selects a different native painted screen.
 page.goto(origin+'/my-lab/native/');began=time.monotonic();launch(1)
 second_rows=wait_value(page,PLAY,lambda rows:len(rows)>=2 and sum(r['ms'] for r in rows)>first_closed+3000)
 cap2=wait_value(page,CAPTURE,lambda r:r is not None and r['sha']==frame_sha[1]);assert_capture(cap2,1)
 second=sum(r['ms'] for r in page.evaluate(PLAY));assert 3000<second-first_closed<=1000*(time.monotonic()-began)+2000
 # Active same-tab lock must suppress profile writes even with real native worker.
 page.evaluate("localStorage.setItem('tama-all:kids-lock:v1',JSON.stringify({active:true,profile:'111111111111111111111111'}))")
 page.wait_for_timeout(6000)
 after_lock=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');return {allowed:m.adultPlayAllowed(),time:(await m.readPlay()).filter(x=>x.model==='mylab').reduce((n,r)=>n+r.ms,0)};}""")
 assert not after_lock['allowed'] and after_lock['time']==second,after_lock
 page.evaluate("localStorage.removeItem('tama-all:kids-lock:v1')")
 page.locator('#stop').click();expect(page.locator('#status')).to_contain_text('Game closed',timeout=30000)
 assert page.evaluate(STORAGE,sha)==dict(serial=1,len=4138,sha=save_sha)
 page.close();page=c.new_page();page.goto(origin+'/social/');expect(page.locator('#topPlayed article img')).to_have_count(1);assert_capture(page.evaluate(CAPTURE),1)
 print(LABEL+' SYNTHETIC TEST ONLY actual original My Lab normal worker/loader, native APPDATA DMA/restore and two native 160x128 frame digests, real active time '+str(round(first_closed))+' + '+str(round(second-first_closed))+'ms, cold profile capture, Kids gate, durable close, no stock claim.',actual,flush=True)
 if os.getenv('TAMA_MYLAB_TOP3_MATRIX')=='1':
  # Actual generated My Lab is now one of four measured native workspaces
  # in the same disposable profile, rather than an injected playtime row.
  page.evaluate("localStorage.setItem('tama-all-tour-v1','seen')")
  page.goto(origin+'/')
  labels={'mylab':'My Lab','p1':'Original P1','tamago':'Tama-Go','friends':'Friends'}
  expected_frames={'mylab':frame_sha[1]}
  for model,seconds in [('p1',12),('tamago',14),('friends',16)]:
   if model=='p1':raw=bytes(12288)
   else:
    raw=bytearray(b'\xea'*(655360 if model=='tamago' else 786432))
    reset=0x3ffc if model=='tamago' else 0x7ffc
    if model=='friends':raw[0x3ffc:0x3ffe]=b'\0\0'
    raw[reset:reset+2]=b'\0\xc0';at=0 if model=='tamago' else 0x4000;raw[at:at+3]=bytes([0x4c,0,0xc0]);raw=bytes(raw)
   page.locator(f'.device[data-model="{model}"]').click();expect(page.locator('#pearl-detail-primary')).to_be_visible();page.locator('#pearl-detail-primary').click();expect(page.locator('#workspace')).to_be_visible()
   name='SYNTHETIC-ONLY-'+model+'.bin';page.locator('#romFile').set_input_files({'name':name,'mimeType':'application/octet-stream','buffer':raw})
   expect(page.locator('#activeRom')).to_contain_text(name,timeout=20000);page.locator('#launch').click();expect(page.locator('#pause')).to_be_visible(timeout=30000)
   page.wait_for_timeout(seconds*1000);page.locator('#pause').click();expect(page.locator('#play')).to_be_visible()
   page.wait_for_function("""async model=>{const m=await import('/social/play-observer.mjs'),s=await import('/social/profile-media.mjs');return (await m.readPlay()).some(x=>x.model===model&&x.ms>3000)&&(await s.readShowcaseCaptures()).captures.some(x=>x.media.model===model);}""",arg=model,timeout=15000)
   result=page.evaluate("""async model=>{const s=await import('/social/profile-media.mjs'),m=await import('/social/play-observer.mjs'),row=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model),source=document.querySelector('#screen'),pixels=source.getContext('2d').getImageData(0,0,source.width,source.height).data,bitmap=await createImageBitmap(row.media.blob),copy=document.createElement('canvas');copy.width=bitmap.width;copy.height=bitmap.height;const ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const got=ctx.getImageData(0,0,copy.width,copy.height).data;return {exact:pixels.length===got.length&&pixels.every((x,i)=>x===got[i]),sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),x=>x.toString(16).padStart(2,'0')).join(''),time:(await m.readPlay()).filter(x=>x.model===model).reduce((n,x)=>n+x.ms,0),slot:row.media.slot};}""",model)
   assert result['exact'] and result['slot']==name and 3000<result['time']<=seconds*1000+2000,result
   expected_frames[model]=result['sha'];page.wait_for_timeout(1300)
   assert page.evaluate("""async model=>{const m=await import('/social/play-observer.mjs');return (await m.readPlay()).filter(x=>x.model===model).reduce((n,x)=>n+x.ms,0);}""",model)==result['time']
   page.locator('#backHome').click();expect(page.locator('#home')).to_be_visible(timeout=20000)
  raw_times=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs'),rows=await m.readPlay(),totals={};for(const x of rows)totals[x.model]=(totals[x.model]||0)+x.ms;return totals;}""")
  assert set(raw_times)==set(labels) and raw_times['mylab']>max(raw_times[x] for x in labels if x!='mylab'),raw_times
  expected=sorted(raw_times,key=raw_times.get,reverse=True)[:3];assert expected[0]=='mylab' and len(expected)==3
  page.close();page=c.new_page();page.goto(origin+'/social/');expect(page.locator('#topPlayed article img')).to_have_count(3,timeout=15000)
  rendered=page.evaluate("""async()=>{const out=[];for(const a of document.querySelectorAll('#topPlayed article')){const img=a.querySelector('img');await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const b=ctx.getImageData(0,0,c.width,c.height).data;out.push({name:a.querySelector('p').textContent.split(' · ')[0],sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')});}return out;}""")
  assert rendered==[dict(name=labels[x],sha=expected_frames[x]) for x in expected],(rendered,expected,expected_frames)
  page.locator('#username').fill('GeneratedOwner');page.locator('#tag').fill('1234');page.locator('#profile button').click();expect(page.locator('#identity')).to_contain_text('GeneratedOwner#1234')
  page.locator('#shareTop').check();page.locator('#shareShowcase').check();page.locator('#exportCard').click();page.wait_for_function("document.getElementById('cardOut').value.length>0")
  card=json.loads(page.locator('#cardOut').input_value());assert card['version']==4 and [x['model'] for x in card['top']]==expected and {x['model'] for x in card['showcase']}==set(expected) and all('slot' not in x for x in card['top']+card['showcase']),card
  assert 'SYNTHETIC-ONLY-' not in json.dumps(card) and 'mylab-workspace' not in json.dumps(card)
  assert_capture(page.evaluate(CAPTURE),1)
  print(LABEL+' actual native My Lab+P1+Tama-Go+Friends same-profile Top3 ranking '+repr(raw_times)+'→'+repr(expected)+', actual displayed exact frame hashes, opt-in local card includes exactly Top3 thumbnails without slot/ROM labels. No external friend contacted.',flush=True)

 b.close()
