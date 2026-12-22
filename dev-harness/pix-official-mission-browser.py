"""Offline local Pix Mission raster intake, no code, scanner or stock proof."""
import base64
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
poster=os.getenv('PIX_MISSION_POSTER')
local=None
if poster:
    assert os.getenv('PIX_MISSION_LOCAL_REVIEW')=='1', 'Confirm rights for local fixture inspection only.'
    path=Path(poster)
    assert 33<=path.stat().st_size<=4*1024*1024
    with path.open('rb') as f:
        image=f.read(4*1024*1024+1)
    assert len(image)<=4*1024*1024
    local={'base64':base64.b64encode(image).decode(),
           'sha':os.environ['PIX_MISSION_IMAGE_SHA256'],
           'crop':json.loads(os.environ['PIX_MISSION_CROP']),
           'reference':os.environ['PIX_MISSION_REFERENCE']}
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    webkit=os.getenv('WEBKIT_RUN')
    engine='Linux WebKit' if webkit else 'Chromium'
    browser=p.webkit.launch(**({'executable_path':webkit} if webkit!='default' else {})) if webkit else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    try:
        page=browser.new_page(service_workers='block')
        url=origin+'/mission-raster'
        external=[]
        page.route('**/*',lambda r: r.continue_() if r.request.url.startswith(origin+'/') else (external.append(r.request.url),r.abort()))
        page.route(url,lambda r:r.fulfill(content_type='text/html',body='<!doctype html><title>Local optical raster only</title>'))
        page.goto(url)
        result=page.evaluate("""async local=>{
          const {prepareOriginalPixMissionRaster:prepare,PIX_OFFICIAL_MISSION_REFERENCES:refs}
            =await import('/dev-harness/pix-official-mission-intake.mjs');
          const options={model:'pix',action:'optical-reward',sourceReference:refs[0],localReviewAccepted:true,owns:()=>true};
          if(local){
            const r=await prepare({...options,sourceReference:local.reference,crop:local.crop,expectedImageSha256:local.sha,
              pngBytes:Uint8Array.from(atob(local.base64),c=>c.charCodeAt(0))});
            return {pixels:r.frame.length,receipt:r.receipt};
          }
          // Plain generated artwork, not a QR or an official code.
          const c=new OffscreenCanvas(144,100),ctx=c.getContext('2d');
          ctx.fillStyle='#246';ctx.fillRect(0,0,144,100);
          ctx.fillStyle='#fff';ctx.fillRect(60,12,64,64);
          ctx.fillStyle='#000';ctx.fillRect(72,24,40,40);
          const bytes=new Uint8Array(await(await c.convertToBlob({type:'image/png'})).arrayBuffer());
          const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
          const owned={...options,crop:{left:60,top:12,side:64,margin:8},expectedImageSha256:sha,pngBytes:bytes};
          const r=await prepare(owned);
          const refused=[];
          const reject=async (alt,label)=> {
            try{await prepare({...owned,...alt});throw Error('accepted '+label);}catch(e){
              if(e.message==='accepted '+label)throw e;refused.push(label);
            }
          };
          await reject({model:'pixparty'},'Party');
          await reject({action:'party-playdate'},'live sender');
          await reject({sourceReference:'https://tamagotchi-official.com/other/'},'unreviewed source');
          await reject({expectedImageSha256:'0'.repeat(64)},'wrong image');
          await reject({crop:{left:91,top:12,side:64,margin:8}},'outside bounds');
          await reject({crop:{left:56,top:12,side:64,margin:8}},'damaged margin');
          await reject({signal:AbortSignal.abort()},'cancel');
          return {pixels:r.frame.length,edge:r.frame[0],center:r.frame[72*192+96],receipt:r.receipt,refused};
        }""",local)
        assert not external,external
        r=result['receipt']
        assert result['pixels']==192*144 and r['stamp']=='LOCAL OPTICAL RASTER ONLY',result
        assert not any(r[key] for key in ('payloadParsed','sourceAuthenticityVerified','opticalScanStateConfirmed','guestVerified','unlocks')),result
        if not local:
            assert (result['edge'],result['center'])==(65535,0) and len(result['refused'])==7,result
        print(engine+': '+('authorized local raster' if local else 'generated nonsymbol poster and 7 rejection cases')+'; no QR payload, scan or game verification.')
    finally:
        browser.close()
