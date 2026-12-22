import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const workerUrl=new URL('../tests/pix/pix-worker-engine.mjs',import.meta.url);
const engine=readFileSync(workerUrl,'utf8');
const moduleUri=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const core=moduleUri(`
export default async ()=>{};
export function pixCameraExports(){return {};}
export class BrowserCore {
 load(id){this.id=id;} width(){return 128;} height(){return 128;} free(){}
 frame(){return new Uint8Array([this.id]);}
 program_counter(){return 0;} execution_cycles(){return 0n;} input(){} tick(){}
}`);
const actualDiagnostic=new URL('./pix-virtual-camera.mjs',workerUrl).href;
const camera=moduleUri(`
export {readPixOpticalDiagnostics} from ${JSON.stringify(actualDiagnostic)};
export function createPixVirtualCamera(){
 self.postMessage({kind:'camera-created'});
 return {source:'test',photoAvailable:true,setFrame(f){self.postMessage({kind:'frame-routed',length:f.length});},
 shutter(d){self.postMessage({kind:'shutter-routed',down:d});},captureDiagnostics(){return null;},close(){}};
}`);
const patched=engine.replace(/from '(\.\/[^']+)'/g,(_,specifier)=>{
 const url=specifier.includes('/pkg/pocketpet_wasm')?core:specifier.includes('./pix-virtual-camera')?camera:new URL(specifier,workerUrl).href;
 return 'from '+JSON.stringify(url);
});
test('actual Pix worker entry routes generated camera input only for original Pix',async()=>{
 const previous=globalThis.self,Channel=globalThis.MessageChannel,channels=[];
 globalThis.MessageChannel=class extends Channel{constructor(){super();channels.push(this);}};
 try{
  for(const modelId of [14,15]){
   const messages=[];globalThis.self={postMessage:m=>messages.push(m)};
   // init uses a WASM URL as an argument supplied to our fixture. Make the
   // unchanged relative location parse under the test's data-URL setup.
   await import(moduleUri(patched.replace(/import\.meta\.url/g,JSON.stringify(workerUrl.href))+`\n// model ${modelId}`));
   const invoke=(kind,p={})=>self.onmessage({data:{kind,...p}});
   await invoke('init',{id:1,modelId,rom:new Uint8Array([0])});
   const boot=messages.find(m=>m.id===1);
   assert(boot?.out,JSON.stringify(boot));
   await invoke('camera',{frame:new Uint16Array(192*144)});
   await invoke('shutter',{down:true});
   await invoke('opticalDiagnostics',{id:2});
   const d=messages.find(m=>m.id===2)?.out;
   assert.equal(d?.opticalScanStateConfirmed,false);
   const observations=messages.filter(m=>['camera-created','frame-routed','shutter-routed'].includes(m.kind));
   if(modelId===14){
    assert.deepEqual(observations.map(m=>m.kind),['camera-created','frame-routed','shutter-routed']);
    assert.equal(observations[1].length,192*144);
   }else{
    assert.deepEqual(observations,[]);
    assert.equal(d.capture,null);
    assert.equal(boot.out.photoAlbumAvailable,false);
   }
  }
 }finally{
  globalThis.MessageChannel=Channel;for(const channel of channels){channel.port1.close();channel.port2.close();}
  if(previous===undefined)delete globalThis.self;else globalThis.self=previous;
 }
});
