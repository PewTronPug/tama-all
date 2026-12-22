"""Actual root T18 generated CPU/control path, local profile and unsupported-edition guard."""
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
# Generated native ARM loop only; not Fairy, Magic or Wonder Garden firmware.
image=bytearray(0x800000);struct.pack_into('<7I',image,0x48,0xe59f000c,0xe59f100c,0xe5902000,0xe5812000,0xeafffffc,0xd0000064,0xc0090010)
async_snapshot="""async()=>{const db=await new Promise((r,j)=>{const q=indexedDB.open('pocketpet-browser-v1');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);});try{const read=table=>new Promise((r,j)=>{const q=db.transaction(table).objectStore(table).getAll();q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);});const saves=(await read('saves')).filter(x=>x.model==='on'&&x.state instanceof ArrayBuffer);const rows=[];for(const x of saves)rows.push({id:x.id,revision:x.storageRevision??null,digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x.state))).join(',')});return {rows,meta:(await read('meta')).map(x=>x.id).sort()};}finally{db.close();}}"""
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p);c=b.new_context(service_workers='block',viewport={'width':390,'height':844});c.add_init_script("localStorage.setItem('tama-all-tour-v1','seen')")
 page=c.new_page();page.goto(origin+'/social/');page.locator('#autoCapture').check();page.goto(origin+'/')
 page.locator('.device[data-model="on"]').click();expect(page.locator('#pearl-detail-primary')).to_be_visible();page.locator('#pearl-detail-primary').click();expect(page.locator('#workspace')).to_be_visible();expect(page.locator('#meetsStudio')).to_be_visible()
 page.locator('#romFile').set_input_files({'name':'generated-not-fairy.bin','mimeType':'application/octet-stream','buffer':bytes(image)});expect(page.locator('#activeRom')).to_contain_text('generated-not-fairy.bin',timeout=20000);start=time.monotonic();page.locator('#launch').click();expect(page.locator('#pause')).to_be_visible(timeout=30000);page.wait_for_timeout(12000);elapsed=(time.monotonic()-start)*1000
 page.locator('#pause').click();expect(page.locator('#play')).to_be_visible();page.wait_for_function("""async()=>{const d=await new Promise((r,j)=>{const q=indexedDB.open('pocketpet-browser-v1');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error);});try{return (await new Promise(r=>{const q=d.transaction('saves').objectStore('saves').getAll();q.onsuccess=()=>r(q.result);})).some(x=>x.model==='on'&&x.state instanceof ArrayBuffer);}finally{d.close();}}""",timeout=30000)
 page.wait_for_timeout(3500);before=page.evaluate(async_snapshot);assert before['rows'],before
 page.locator('#meetsPointsAmount').fill('25');page.locator('#meetsPointsForm button').click();expect(page.locator('#meetsPointsStatus')).to_contain_text('verified Fairy and Magic revisions only',timeout=10000);after=page.evaluate(async_snapshot);assert before==after,(before,after)
 data=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs'),s=await import('/social/profile-media.mjs'),rows=(await m.readPlay()).filter(x=>x.model==='on'),cap=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model==='on');return {rows,cap:cap?{width:cap.media.width,height:cap.media.height,slot:cap.media.slot}:null};}""");assert data['rows'] and data['cap'],data;total=sum(x['ms'] for x in data['rows']);assert 3000<total<=elapsed+1000,(total,elapsed);assert all(x['edition']=='Unspecified edition' for x in data['rows']);assert data['cap']=={'width':128,'height':128,'slot':'generated-not-fairy.bin'},data
 assert page.evaluate("async model=>{const s=await import('/social/profile-media.mjs'),entry=(await s.readShowcaseCaptures()).captures.find(x=>x.media.model===model),current=document.querySelector('#screen'),source=current.getContext('2d').getImageData(0,0,current.width,current.height).data,bitmap=await createImageBitmap(entry.media.blob),copy=document.createElement('canvas');copy.width=current.width;copy.height=current.height;const ctx=copy.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const received=ctx.getImageData(0,0,copy.width,copy.height).data;return source.every((v,i)=>v===received[i]);}",'on')
 page.wait_for_timeout(1200);observed=page.evaluate("""async()=>{const m=await import('/social/play-observer.mjs');return (await m.readPlay()).filter(x=>x.model==='on').reduce((s,x)=>s+x.ms,0);}""");assert observed==total
 page.locator('#backHome').click();expect(page.locator('#home')).to_be_visible(timeout=30000);page.close();page=c.new_page();page.goto(origin+'/social/');expect(page.locator('#topPlayed article')).to_have_count(1);expect(page.locator('#topPlayed article img')).to_have_count(1)
 print(LABEL+' actual generated Meets root CPU wall-ms '+str(round(total))+', pause and cold profile screenshot; native unsupported-edition +25 points rejected with exact save digest/revision and metadata unchanged. No stock acceptance.',flush=True);b.close()
