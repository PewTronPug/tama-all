"""SYNTHETIC TEST ONLY. Real shipped WASM, native boot identity under caller mutation."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
root=Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root)) as server,sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/dev-harness/'
    if os.environ.get('WEBKIT_RUN'):
        browser=p.webkit.launch(executable_path=os.environ['WEBKIT_RUN']);platform='Linux WPE WebKit'
    else:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_RUN','/usr/bin/chromium'),args=['--no-sandbox']);platform='Chromium (cloud desktop)'
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    page.goto(url)
    result=page.evaluate("""async()=>{
      const {createNormalColorCore}=await import('/color-normal-runtime.mjs');
      const {createFouruClockCore}=await import('/fouru-clock-core.mjs');
      const {createNormalT7Core}=await import('/t7-normal-core.mjs');
      const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
      const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
      const eq=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
      const check=(v,label)=>{if(!v)throw Error(label);};
      const stamp=(b,p,n)=>new DataView(b.buffer).setUint32(p,n,true);
      const original=WebAssembly.instantiate;let native,results=[];
      WebAssembly.instantiate=async(...args)=>{const result=await original(...args);native=(result.instance??result).exports;return result;};
      try{
        for(const model of ['ps','pluscolor']){
          const b=new Uint8Array(0x800000).fill(255);
          if(model==='ps')stamp(b,0x400000,0x02000200);
          else{stamp(b,0,0x00c00200);b.set(b.subarray(0,0x400000),0x400000);}
          const hash=await sha(b),pending=createNormalColorCore(model,b);
          b[12345]=42;stamp(b,model==='ps'?0x400000:0,model==='ps'?0x02000400:0x00c00400);
          const c=await pending;
          try{const mem=new Uint8Array(native.memory.buffer);
            check(mem[native.color_rom()+12345]===255&&eq(mem.slice(native.color_digest(),native.color_digest()+32),hash),'Color native identity');
            check(c.program_counter()===(model==='ps'?0x02000200:0x00c00200)&&c.execution_cycles()===0,'Color native PC');results.push(model);
          }finally{c.free();}
        }
        const b=new Uint8Array(0x800000).fill(255);stamp(b,0x400000,0x02000200);
        const hash=await sha(b),pending=createFouruClockCore(b);b[12345]=42;
        const c=await pending;
        try{const mem=new Uint8Array(native.memory.buffer);check(mem[native.fouru_rom_input()+12345]===255&&eq(mem.slice(native.fouru_sha_input(),native.fouru_sha_input()+32),hash)&&c.execution_cycles()===0,'4U immutable identity');results.push('fouru');}
        finally{c.free();}
        for(const [model,size,reset] of [['tamago',655360,0x3ffc],['friends',786432,0x7ffc]]){
          const original=new Uint8Array(size);original[reset+1]=0x40;
          const digest=await sha(original),rom={model,hash:hex(digest)},b=new Uint8Array(original);
          const pending=createNormalT7Core(rom,b,null);b[12345]=42;rom.hash='0'.repeat(64);rom.model='invalid';
          const c=await pending;let state;
          try{state=await c.save();check(eq(state.subarray(36+4098+12,36+4098+44),digest),'T7 original firmware digest');}
          finally{c.free();}
          const restoreBytes=new Uint8Array(original),restoreState=new Uint8Array(state);
          const ready=createNormalT7Core({model,hash:hex(digest)},restoreBytes,restoreState);
          restoreBytes[12345]=42;restoreState.fill(0);
          const r=await ready;
          try{check(eq(await r.save(),state),'T7 exact restored snapshot');results.push(model);}
          finally{r.free();}
        }
      }finally{WebAssembly.instantiate=original;}
      return results;
    }""")
    assert result==['ps','pluscolor','fouru','tamago','friends']
    browser.close()
    print(f'PASS {platform}: 5 generated native immutable firmware/restore cases; no guest ticks, stock or unlock proof.')
