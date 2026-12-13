// Smart's four capacitive zones. Use the live display rectangle every event so
// layout, zoom, flipping to landscape and expanding the player don't shift hits.
export function smartTouchZone(rect,x,y){
 if(!rect||!Number.isFinite(x)||!Number.isFinite(y)||!(rect.width>0&&rect.height>0))return 0;
 const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height;
 if(u<0||u>1||v<0||v>1)return 0;
 return v<.5?(u<.5?4:2):(u<.5?8:1);
}
export function wireSmartScreen(canvas,{pointer,input,enabled}){
 function move(e){
  if(!pointer.has(e.pointerId))return;
  e.preventDefault();
  const rect=canvas.getBoundingClientRect();
  const next=enabled()?smartTouchZone(rect,e.clientX,e.clientY):0;
  if(pointer.get(e.pointerId)!==next){pointer.set(e.pointerId,next);input();}
 }
 function stop(e){if(pointer.delete(e.pointerId))input();}
 canvas.addEventListener('pointerdown',e=>{
  if(!enabled()||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);pointer.set(e.pointerId,0);move(e);
 });
 canvas.addEventListener('pointermove',move);
 for(const kind of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(kind,stop);
}
