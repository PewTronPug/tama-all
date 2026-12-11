// A transaction runs on a different Wasm instance. No autosave hooks, exports,
// or browser storage. Only the separate source-only replay receipt can leave the worker. Closing it kills work immediately and does not touch play.
export class StudioCopy {
  constructor(notify) {
    this.notify=notify;this.worker=null;this.phase='closed';this.serial=0;this.pending=0;
  }
  open(rom,save,receipt) {
    if(this.worker)throw Error('Close the existing copy first');
    if(!(rom instanceof Uint8Array)||rom.length!==8388608||!(save instanceof Uint8Array)||save.length<8388608||save.length>41943040)throw Error('A supported ROM and matching snapshot are required.');
    const w=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
    this.worker=w;this.phase='opening';
    w.onmessageerror=()=>{if(this.worker===w){this.close();this.notify({type:'error',message:'Studio copy stopped. Your main game was not changed.'});}};
    w.onmessage=({data:m})=>{
      if(this.worker!==w)return;
      if(m.type==='state'||m.type==='error'||m.type==='receipt'||m.type==='baby'){
        if(m.id&&m.id!==this.pending)return;
        this.pending=0;this.phase=m.phase;
      }
      if(m.type==='frame'){
        try { this.notify(m); } finally {if(this.worker===w)w.postMessage({type:'frameConsumed',id:m.id});}
      } else this.notify(m);
    };
    w.onerror=()=>{if(this.worker===w){this.close();this.notify({type:'error',message:'Studio copy stopped. Your main game was not changed.'});}};
    // Transfer copies, not the original main emulator buffers.
    const r=rom.slice(),s=save.slice();
    const q=receipt?.slice();
    this.post('open',{rom:r,save:s,receipt:q},q?[r.buffer,s.buffer,q.buffer]:[r.buffer,s.buffer]);
  }
  post(type,params={},transfers=[]) {
    if(!this.worker||this.pending||!['open','input','arm','visit','return','direct-star','confirmOut','receipt','keep-baby'].includes(type))throw Error('Studio copy is not ready');
    this.pending=++this.serial;
    this.worker.postMessage({type,...params,id:this.pending},transfers);
  }
  setActive(active){this.worker?.postMessage({type:'tabActive',active:Boolean(active)});}
  close(){
    const w=this.worker;this.worker=null;this.pending=0;this.phase='closed';
    w?.terminate();
  }
}
