"""Generated PNG -> original Pix RGB565 bridge in Chromium, never optical proof."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=ROOT)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    engine=os.getenv('TAMA_TEST_ENGINE','chromium');browser=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_RUN','/tmp/chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    origin=f'http://127.0.0.1:{server.server_port}'
    page.route(f'{origin}/generated-png-lab',lambda r:r.fulfill(content_type='text/html',body='<html></html>'))
    page.goto(f'{origin}/generated-png-lab')
    result=page.evaluate("""async()=>{
      const {presentOriginalPixCode}=await import('/dev-harness/pix-native-optical-lab.mjs');
      const dmaWasm=new Uint8Array(await (await fetch('/dev-harness/pix-dma-generated-fixture.wasm')).arrayBuffer());
      const canvas=new OffscreenCanvas(24,24),ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,24,24);ctx.fillStyle='#000';ctx.fillRect(4,4,16,16);
      const pngBytes=new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
      const codeSha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pngBytes)),x=>x.toString(16).padStart(2,'0')).join('');
      const identity={model:'pix',modelId:14,firmwareSha256:'1'.repeat(64)},fixture={...identity,codeSha256};
      const scanner={...identity,nativeMode:'tama-code-camera',independentlyObserved:true};
      const calls=[];const camera={setFrame(frame){calls.push(frame===null?null:[frame.length,frame[0],frame[72*192+96]]);}};
      const positive=await presentOriginalPixCode({camera,identity,fixture,pngBytes,dmaWasm,scanner,owns:()=>true,observeScan:()=>{}});
      let rejected=false;
      try{await presentOriginalPixCode({camera,identity,fixture,pngBytes,dmaWasm,scanner,owns:()=>true,observeScan:()=>{throw Error('generated abort');}});}
      catch{rejected=true;}
      // Suspend the exact hash result after it has captured the original PNG.
      // Caller changes its view and camera method while digest is pending.
      class Aliased extends Uint8Array {slice(){return this.subarray();}}
      const mutable=new Aliased(pngBytes),ownedCalls=[],receiver={setFrame(frame){ownedCalls.push(frame===null?null:[frame.length,frame[72*192+96]]);}};
      const original=crypto,desc=Object.getOwnPropertyDescriptor(globalThis,'crypto');let mark,resume;
      const blocked=new Promise(r=>resume=r),reached=new Promise(r=>mark=r);let wrongCalls=0,race;
      Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{async digest(name,bytes){
        const h=await original.subtle.digest(name,bytes);if(bytes.byteLength===pngBytes.byteLength){mark();await blocked;}return h;
      }}}});
      try{
       const work=presentOriginalPixCode({camera:receiver,identity,fixture,pngBytes:mutable,dmaWasm,scanner,owns:()=>true,observeScan:()=>{}});
       await Promise.race([reached,work.then(()=>{throw Error('No deferred image hash');})]);mutable.fill(0);receiver.setFrame=()=>{wrongCalls++;};resume();race=await work;
      }finally{resume();Object.defineProperty(globalThis,'crypto',desc);}
      return {positive,calls,rejected,race,ownedCalls,wrongCalls};
    }""")
    assert result['calls']==[[192*144,65535,0],None,[192*144,65535,0],None],result
    assert result['positive']['cameraFramePresented'] and not result['positive']['opticalScanStateConfirmed'] and result['rejected'],result
    assert result['race']['cameraFramePresented'] and not result['race']['unlocks'] and result['ownedCalls']==[[192*144,0],None] and not result['wrongCalls'],result
    print(engine+' (cloud desktop) generated PNG -> RGB565 original Pix frame, retained quiet zone, native DMA fixture, cleanup on callback failure, post-hash caller mutation cannot change PNG or camera method; no optical pass.')
