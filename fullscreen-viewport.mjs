// Keep the existing live workspace intact; mount it in a top-level dialog
// so Safari cannot constrain a fixed player to a transformed/scrolled shelf.
export function createFullscreenViewport(workspace,onExit,onFit){
  const host=document.createElement('dialog');
  host.className='tama-fullscreen-viewport';host.setAttribute('aria-label','Fullscreen game');
  const marker=document.createComment('original game workspace');
  let active=false,modal=false,frame=0;
  function fit(){
    if(!active)return;
    const vv=window.visualViewport,zoomed=Boolean(vv&&vv.scale>1.01);
    host.classList.toggle('viewport-zoomed',zoomed);
    if(zoomed)for(const [k,v] of Object.entries({x:vv.offsetLeft,y:vv.offsetTop,w:vv.width,h:vv.height}))host.style.setProperty('--stage-'+k,Math.max(0,v)+'px');
    onFit?.();
  }
  function schedule(){if(!active)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);fit();}
  host.addEventListener('cancel',event=>{event.preventDefault();onExit?.();});
  host.addEventListener('close',()=>{if(active)onExit?.();});
  function open(){
    if(active)return host;
    active=true;workspace.before(marker);document.body.append(host);host.append(workspace);
    document.documentElement.classList.add('fullscreen-portal');
    try{host.showModal();modal=true;}catch{host.setAttribute('open','');modal=false;}
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
    schedule();return host;
  }
  function close(){
    if(!active)return;active=false;cancelAnimationFrame(frame);
    window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('scroll',schedule);
    document.documentElement.classList.remove('fullscreen-portal');
    if(marker.isConnected)marker.replaceWith(workspace);
    if(modal&&host.open)host.close();else host.removeAttribute('open');
    host.remove();host.classList.remove('viewport-zoomed');for(const k of ['x','y','w','h'])host.style.removeProperty('--stage-'+k);modal=false;
  }
  return {host,open,close,fit};
}
