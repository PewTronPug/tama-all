"""Actual shipped Classic/T7 native WASM + browser observer; generated ROMs only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from browser_test_engine import launch_test_browser,LABEL
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
 Thread(target=server.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(server.server_port)
 b=launch_test_browser(p,args=['--no-sandbox']);c=b.new_context(service_workers='block');page=c.new_page();page.goto(origin+'/social/')
 page.locator('#autoCapture').check()
 result=page.evaluate("""async()=>{
  const {createPlayObserver,readPlay,topPlayed}=await import('/social/play-observer.mjs');
  const {readShowcaseCaptures}=await import('/social/profile-media.mjs');
  const {default:init,BrowserCore}=await import('/pkg/pocketpet_wasm.js');await init();
  const {createNormalT7Core}=await import('/t7-normal-core.mjs');
  const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
  const wait=async test=>{for(let i=0;i<300;i++){if(await test())return;await new Promise(r=>setTimeout(r,10));}throw Error('capture timeout');};
  let t=0;const observer=createPlayObserver({clock:()=>t,wall:()=>100000+t,interval:1e9});
  const paint=document.createElement('canvas'),ctx=paint.getContext('2d');
  const outcomes=[];
  for(const [model,amount] of [['p1',12000],['p2',14000],['tamago',16000],['friends',18000]]){
   let native;
   if(model==='p1'||model==='p2'){native=new BrowserCore();native.load(model==='p1'?9:10,new Uint8Array(12288),0,false);}
   else{
    const firmware=new Uint8Array(model==='tamago'?655360:786432).fill(0xea);
    const reset=model==='tamago'?0x3ffc:0x7ffc;const view=new DataView(firmware.buffer);if(model==='friends')view.setUint16(0x3ffc,0,true);view.setUint16(reset,0xc000,true);
    const codeStart=model==='tamago'?0:0x4000;firmware.set([0x4c,0x00,0xc0],codeStart);
    native=await createNormalT7Core({model,hash:await sha(firmware)},firmware,null);
   }
   try{
    paint.width=native.width();paint.height=native.height();const args={session:native,model,slot:'generated-'+model,edition:'Generated native runtime only',slotLabel:model+' test',active:true,canvas:paint};
    const draw=()=>{native.tick(1000);const rgba=native.frame();if(rgba.length!==paint.width*paint.height*4)throw Error('Native RGBA length differs for '+model);ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba),paint.width,paint.height),0,0);observer.step(args);};
    let expectedData;draw();for(let i=0;i<amount;i+=500){t+=500;draw();if(i+500===10000)expectedData=ctx.getImageData(0,0,paint.width,paint.height).data;}
    await wait(async()=> (await readShowcaseCaptures()).captures.some(x=>x.media.model===model));
    const capture=(await readShowcaseCaptures()).captures.find(x=>x.media.model===model).media;
    const copy=document.createElement('canvas');copy.width=paint.width;copy.height=paint.height;const bitmap=await createImageBitmap(capture.blob);if(bitmap.width!==paint.width||bitmap.height!==paint.height)throw Error('Native capture geometry differs '+model);copy.getContext('2d').drawImage(bitmap,0,0);bitmap.close?.();const actualData=copy.getContext('2d').getImageData(0,0,copy.width,copy.height).data;
    if(actualData.length!==expectedData.length||!actualData.every((v,i)=>v===expectedData[i]))throw Error('Actual native LCD capture differs '+model);
    observer.reset();await observer.flush();t+=50000;
    outcomes.push({model,width:paint.width,height:paint.height,captured:true});
   }finally{native.free();}
  }
  return {outcomes,top:topPlayed(await readPlay()).map(x=>[x.model,x.ms])};
 }""")
 assert result['top']==[['friends',18000],['tamago',16000],['p2',14000]],result
 assert len(result['outcomes'])==4,result
 page.reload();expect(page.locator('#topPlayed article')).to_have_count(3);assert page.locator('#topPlayed article img').count()==3
 print(LABEL+' actual shipped four native cores (generated images), exact LCD screenshots, active-sample Top3 and cold profile reload; not retail gameplay or root-route proof.',flush=True);b.close()
