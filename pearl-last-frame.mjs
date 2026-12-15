// Optional browser-local art only. Never a save, never stored in a Kids or ROM database.
const PREFIX='tama-all:pearl-last-frame:v1:';
const models=new Set(['paradise','mylab','idl','fouru','on','ps','id','fouruplus','pluscolor','p1','p2','tamago','friends','smart','pix','pixparty']);
const isPng=s=>typeof s==='string'&&s.length<150000&&/^data:image\/png;base64,[a-z0-9+/]+={0,2}$/i.test(s);
export const FRAME_EVENT='pearl:last-frame';
const signal=model=>window.dispatchEvent(new CustomEvent(FRAME_EVENT,{detail:{model}}));
export function readFrame(model){
 if(!models.has(model))return null;
 try{const data=localStorage.getItem(PREFIX+model);return isPng(data)?data:null;}catch{return null;}
}
export function clearFrames(){
 for(const key of models)try{localStorage.removeItem(PREFIX+key);}catch{}
 signal(null);
}
export function createFramePreview(enabled){
 if(!enabled)return {mark(){},leave(){},forget(){}};
 let live=null,canvas=null,last=0,failedUntil=0,needsWrite=false;
 function flush(){
  if(!needsWrite||!live||performance.now()<failedUntil)return;
  last=performance.now();
  const {model,source}=live;
  try{
   if(!source.width||!source.height||source.width>1024||source.height>1024)return;
   const sc=Math.min(160/source.width,160/source.height,1);
   canvas??=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(source.width*sc));canvas.height=Math.max(1,Math.round(source.height*sc));
   const ctx=canvas.getContext('2d',{alpha:false});
   ctx.imageSmoothingEnabled=false;ctx.drawImage(source,0,0,canvas.width,canvas.height);
   const image=canvas.toDataURL('image/png');
   if(!isPng(image))return;
   if(localStorage.getItem(PREFIX+model)!==image){
    localStorage.setItem(PREFIX+model,image);signal(model);
   }
   needsWrite=false;
  }catch{failedUntil=last+8000;/* A blocked preview must not block saving or closing. */}
 }
 function leave(){flush();live=null;needsWrite=false;}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();},true);
 window.addEventListener('pagehide',flush,true);
 return {mark(model,source){
  if(!models.has(model)||!source||document.hidden)return;
  if(live&&(live.model!==model||live.source!==source))leave();
  if(!live)live={model,source};
  needsWrite=true;
  // Periodic recovery for iOS/browser process eviction, where lifecycle events may not fire.
  if(performance.now()-last>=8000)flush();
 },leave,forget(model){if(live?.model===model){live=null;needsWrite=false;}}};
}
export function clearFrame(model){
 if(!models.has(model))return;
 try{localStorage.removeItem(PREFIX+model);}catch{}
 signal(model);
}
