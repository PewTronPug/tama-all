export async function createPixWorkerCore(rom,{fatal,warn,frameReady=()=>{},startupTimeoutMs=7000}) {
  const worker=new Worker(new URL('./pix-worker-engine.mjs?v=pix-care-double-litter-v57',import.meta.url),{type:'module'});
  let serial=0, size, cycles=0n, pc=0, frame=new Uint8Array(), signals='', source='test', wakes=0;
  let stopping=false, terminated=false, commandActive=null, commandSpeed=null;
  const pending=new Map();
  const audio=[];
  function maybeTerminate() {
    if(stopping&&!pending.size&&!terminated){terminated=true;worker.terminate();}
  }
  function fail(error) {
    for(const {reject} of pending.values())reject(error);
    pending.clear();maybeTerminate();
    if(!stopping)fatal(error);
  }
  worker.addEventListener('error',e=>fail(new Error(e.message||'Pix worker could not load')));
  worker.addEventListener('messageerror',()=>fail(new Error('Pix worker reply could not be decoded')));
  worker.addEventListener('message',({data})=>{
    if(data.kind==='frame'){
      if(stopping)return;
      pc=data.pc;cycles=data.cycles;frame=data.frame;signals=data.signals;source=data.source;
      if(wakes!==data.wakes){wakes=data.wakes;audio.length=0;}
      audio.push(...data.audio);
      frameReady();
    } else if(data.kind==='fatal')fail(new Error(data.message));
    else if(data.kind==='warning')warn(data.message);
    else if(data.kind==='reply'){
      const pair=pending.get(data.id); if(!pair)return;
      pending.delete(data.id);
      if(data.error)pair.reject(new Error(data.error));else pair.resolve(data.out);
      maybeTerminate();
    }
  });
  function send(message){if(!stopping)worker.postMessage(message);}
  function request(kind, fields={}) {
    return new Promise((resolve,reject)=>{
      if(stopping)return reject(new Error('Pix session closed'));
      const id=++serial;pending.set(id,{resolve,reject});
      try{send({kind,id,...fields});}
      catch(error){pending.delete(id);reject(error);}
    });
  }
  function free(){if(stopping)return;send({kind:'state',active:false,speed:1});stopping=true;maybeTerminate();}
  let startupTimer;
  try{
    size=await Promise.race([request('init',{rom}),new Promise((_,reject)=>{
      startupTimer=setTimeout(()=>reject(new Error('Pix worker did not start in time')),startupTimeoutMs);
    })]);
  }catch(error){
    stopping=true;
    for(const waiting of pending.values())waiting.reject(error);
    pending.clear();maybeTerminate();
    throw error;
  }finally{clearTimeout(startupTimer);}
  return {
    isPixWorker:true, photoAlbumAvailable: Boolean(size.photoAlbumAvailable), width:()=>size.width,height:()=>size.height,program_counter:()=>pc,execution_cycles:()=>cycles,
    frame:()=>frame,care_signals:()=>signals, takeAudio:()=>audio.splice(0),wakes:()=>wakes,
    input:(buttons,wheel,touchMask=0)=>send({kind:'input',buttons,wheel,touchMask}),
    setActive(active,speed){if(commandActive===active&&commandSpeed===speed)return;commandActive=active;commandSpeed=speed;send({kind:'state',active,speed});},
    save:()=>request('save'),restore:state=>request('restore',{state}),
    recover:state=>request('recover',{state}),free,
    camera:{
      get source(){return source;},
      setFrame:frame=>send({kind:'camera',frame}),
      shutter:down=>send({kind:'shutter',down}),
      close(){}
    }
  };
}
