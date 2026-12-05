// This only schedules the existing 5 ms hardware slices. It does not change
// CPU cycles per slice, guest speed, camera interrupts, or saved state.
export function createPixPacer({active, speed, advance, batch=3, budget=18}) {
  const channel = new MessageChannel();
  const sliceUs = 5000, catchupUs = 50000;
  let epoch=0, alive=false, due=0, last=0, timer=null;
  const queue=()=>channel.port2.postMessage(epoch);
  function stop() {
    alive=false; epoch++; due=0;
    if(timer!==null){clearTimeout(timer);timer=null;}
  }
  function start() {
    if(alive||!active())return;
    alive=true;last=performance.now();queue();
  }
  channel.port1.onmessage=({data})=>{
    if(!alive||data!==epoch)return;
    if(!active())return stop();
    const now=performance.now(), factor=speed();
    due = Math.min(catchupUs, due + Math.max(0, now-last)*1000*factor);
    last=now;
    if(due>=sliceUs) {
      let deadline=performance.now()+budget, slices=0;
      do {
        due-=sliceUs;advance(sliceUs);slices++;
      } while(alive && data===epoch && active() && due>=sliceUs && slices<batch && performance.now()<deadline);
      if(alive&&data===epoch)queue();
    }else{
      timer=setTimeout(()=>{timer=null;if(alive&&data===epoch)queue();}, Math.max(0,(sliceUs-due)/1000/factor));
    }
  };
  return {start,stop};
}
