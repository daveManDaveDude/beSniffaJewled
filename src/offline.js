// The site build prepends its content revision and the exact list of game
// resources. The standalone HTML has no worker or network dependencies.
const scope=self.registration.scope;
const prefix='beSinffaJewled:'+scope+':';
const storageKey=prefix+REVISION;
const url=path=>new URL(path,scope).href;
const gameFiles=new Set(ASSETS.map(url));
const entry=url('./'), personal=url('pipsniff/');
const pages=new Map([
  [entry,entry],[url('index.html'),entry],
  [personal,personal],[url('pipsniff'),personal],[url('pipsniff/index.html'),personal]
]);

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(storageKey);
    const items=[entry,personal,...gameFiles].map(u=>new Request(u,{
      cache:gameFiles.has(u)?'default':'reload',credentials:'same-origin'
    }));
    await cache.addAll(items);
    // A home-screen app can stay open indefinitely. Switch only after the
    // entire new game is available, without waiting for old tabs to close.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()) {
      if(name.startsWith(prefix) && name!==storageKey) await caches.delete(name);
    }
    await self.clients.claim();
    for(const client of await self.clients.matchAll({type:'window'})) {
      if(pages.has(client.url.split(/[?#]/)[0])) {
        client.postMessage({type:'jewels-ready',revision:REVISION});
      }
    }
  })());
});

async function home(request,page) {
  try {
    const response=await fetch(request,{cache:'no-store'});
    if(response.ok || response.status<500) return response;
  } catch { /* Airplane mode. Use the last complete release. */ }
  const cache=await caches.open(storageKey);
  return await cache.match(page) || Response.error();
}
async function resource(request) {
  const cache=await caches.open(storageKey);
  const saved=await cache.match(request.url);
  if(!saved) return fetch(request);
  // Browsers can seek by requesting a byte range even for local playback.
  const wanted=request.headers.get('range');
  if(!wanted || !saved.headers.get('content-type')?.startsWith('audio/')) return saved;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(wanted);
  if(!match || !(match[1] || match[2])) return saved;
  const blob=await saved.blob();
  const n=blob.size;
  const start=match[1]?Number(match[1]):Math.max(0,n-Number(match[2]));
  const end=match[1] && match[2]?Math.min(n-1,Number(match[2])):n-1;
  if(start>end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
  return new Response(blob.slice(start,end+1),{status:206,headers:{
    'Content-Type':blob.type,'Accept-Ranges':'bytes','Content-Length':String(end-start+1),
    'Content-Range':'bytes '+start+'-'+end+'/'+n
  }});
}
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET') return;
  if(gameFiles.has(r.url)) event.respondWith(resource(r));
  else if(r.mode==='navigate') {
    const page=pages.get(r.url.split(/[?#]/)[0]);
    if(page) event.respondWith(home(r,page));
  }
});
