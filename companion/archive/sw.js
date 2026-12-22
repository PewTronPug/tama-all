// Cache only the public static archive shell. Never cache sessions or responses
// from the emulator, Friends APIs, or the relay.
const prefix='tama-companion-archive-'
const cacheName=prefix+'v6'
const shell=new URL('./',self.registration.scope).href
const files=[shell,...['archive.css','archive.mjs','../../device-icons/p1.svg'].map(path=>new URL(path,shell).href)]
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
  if(event.request.method!=='GET'||!files.includes(url.href))return
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(url.href))||fetch(event.request)))
})
