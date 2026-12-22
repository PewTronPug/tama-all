// Standalone Playroom assets only. Never cache Friends, emulator, or save responses.
const prefix='tama-companion-playroom-'
const cacheName=prefix+'v3'
const base=new URL('./',self.registration.scope)
const models=['paradise','on','ps','id','idl','fouru','fouruplus','pluscolor','smart','pix','pixparty','tamago','friends','p1','p2']
const files=[
  './','index.html','playroom.mjs','panel.css','exchange-modal.css','catalog.mjs',
  'play.mjs','imports.mjs','save.mjs','runner.mjs','qrcode-generator.mjs','jsqr.mjs',
  'devices/paradise.mjs','adapters/paradise-uart.mjs','../meets-content.mjs',
  'archive/','archive/archive.css','archive/archive.mjs','archive/sw.js',
  ...models.flatMap(model=>['../assets/companion/'+model+'/manifest.json','../device-icons/'+model+'.svg'])
].map(path=>new URL(path,base).href)
const allowed=new Set(files)
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  url.search=''
  if(event.request.method!=='GET'||!allowed.has(url.href))return
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(url.href))||fetch(event.request)))
})
