/* FITNEX offline v4 â€” files cached for https://<user>.github.io/fitnex/ */
'use strict';
const CACHE_NAME='fitnex-app-shell-v41-portionfix';
const CACHE_PREFIX='fitnex-app-shell-';
const ROOT=self.registration.scope;
const ABS=path=>new URL(path,ROOT).href;
const INDEX=ABS('index.html');
const FILES=["./", "./index.html", "./manifest.webmanifest", "./fitnex-192.png", "./fitnex-512.png", "./apple-touch-icon.png", "./film.jpg", "./language.js","./food.css","./barcode.js","./zxing.min.js","./food.js","./usav.js","./food-queue.js","./catalog.js","./note-import.js","./note-import.css","./plus.js","./home.js", "./activity.js", "./meals.js", "./scanner.js", "./fitnex-extras.js", "./studio.css", "./activity.css", "./meals.css", "./scanner.css", "./fitnex-extras.css"].map(x=>ABS(/\.(js|css|png|webmanifest)$/.test(x)?x+'?v=41':x));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(FILES.map(x=>new Request(x,{cache:'reload'})));
    
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_NAME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||!url.href.startsWith(ROOT))return;
  if(url.href===ABS('film.mp4')){
    event.respondWith((async()=>{
      const file=await (await caches.open('fitnex-film-1206')).match(url.href);
      if(!file)return fetch(request);
      const range=request.headers.get('Range');
      if(!range)return file;
      const blob=await file.blob(), match=/^bytes=(\d+)-(\d*)$/.exec(range);
      if(!match)return file;
      const start=Number(match[1]),end=Math.min(blob.size-1,Number(match[2]||blob.size-1));
      if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
      return new Response(blob.slice(start,end+1),{status:206,headers:{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+blob.size}});
    })());return;
  }
  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      try{
        if(!navigator.onLine && !url.pathname.endsWith('/aggiorna.html'))return await cache.match(INDEX);
        const response=await fetch(request);
        if(!response.ok)return await cache.match(INDEX);
        return response;
      }catch(err){
        const offline=await cache.match(INDEX)||await cache.match(ABS('./'));
        return offline||new Response('FITNEX non Ã¨ ancora disponibile offline. Apri prima la pagina con Internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    const cached=await cache.match(request);
    if(cached)return cached;
    try{
      const response=await fetch(request);
      if(response.ok)event.waitUntil(cache.put(request,response.clone()));
      return response;
    }catch{return Response.error()}
  })());
});


