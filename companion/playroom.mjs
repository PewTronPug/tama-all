import {devices} from './catalog.mjs'
import {installPlay} from './play.mjs'

const field=document.querySelector('#device')
const root=document.querySelector('#playroom')
const locked=()=>{
  try{
    const value=localStorage.getItem('tama-all:kids-lock:v1')
    return value!==null&&JSON.parse(value)?.active!==false
  }catch{return true}
}
for(const [model,[title]] of Object.entries(devices)){
  const option=document.createElement('option')
  option.value=model
  option.textContent=title
  field.append(option)
}
function render(){
  root.replaceChildren()
  field.disabled=locked()
  if(locked()){root.textContent='Companion Playroom is unavailable in Kids Mode';return}
  const model=field.value
  const art=document.createElement('p')
  art.textContent='Asset Needed'
  root.append(art)
  fetch('../assets/companion/'+model+'/manifest.json').then(r=>r.json()).then(manifest=>{
    if(!art.isConnected||locked()||manifest.device!==model||manifest.bundled[0]!=='device-icons/'+model+'.svg')return
    const image=document.createElement('img')
    image.src='../'+manifest.bundled[0]
    image.alt=devices[model][0]
    image.width=image.height=48
    art.prepend(image)
  }).catch(()=>{})
  if(['p1','p2'].includes(field.value)){
    const archive=document.createElement('a')
    archive.href='./archive/?device='+field.value
    archive.textContent='Open Classic Archive'
    root.append(archive)
  }else installPlay(root,field.value,locked)
}
field.onchange=render
addEventListener('storage',event=>{if(event.key==='tama-all:kids-lock:v1')render()})
render()

// Only the standalone, static Playroom registers this narrowly scoped worker.
if(!locked()&&'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(()=>{})
