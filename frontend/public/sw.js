/* HostelHub's offline cache contains only intentionally public files. Never
 * precache the main SPA/login HTML, user data, API replies or session data.
 * Navigation is always network-only, falling back to a public offline notice.
 */
const CACHE_PREFIX='hostelhub-public-';
const CACHE_NAME=CACHE_PREFIX+'v3.5.0';
const OFFLINE_PATH='/offline.html';
const PUBLIC_ASSETS=new Map([
  [OFFLINE_PATH,'text/html'],
  ['/icons/hostelhub-mark.svg','image/svg+xml'],
  ['/icons/hostelhub-192.png','image/png'],
  ['/icons/hostelhub-512.png','image/png'],
  ['/icons/hostelhub-maskable-512.png','image/png'],
  ['/icons/apple-touch-icon.png','image/png'],
  ['/favicon.svg','image/svg+xml'],
  ['/manifest.webmanifest','manifest']
]);

async function fetchPublicAsset(path,expectedType){
  // Explicitly omit credentials and reject redirects. Do not cache a fallback
  // auth document if the source asset is missing or misconfigured.
  const result=await fetch(new Request(new URL(path,self.location.origin),{credentials:'omit',cache:'reload',redirect:'error'}));
  const type=(result.headers.get('Content-Type')||'').toLowerCase();
  const correctType=expectedType==='manifest'?type.includes('json'):type.startsWith(expectedType);
  if(!result.ok||!correctType)throw new Error('Public asset unavailable: '+path);
  if(path===OFFLINE_PATH&&!(await result.clone().text()).includes('data-hostelhub-offline="v3.5.0"'))throw new Error('Public offline document unavailable');
  return result;
}

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await Promise.all([...PUBLIC_ASSETS.entries()].map(async([path,type])=>{
      const response=await fetchPublicAsset(path,type);
      await cache.put(path,response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const existing=await caches.keys();
    await Promise.all(existing.filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});

const unavailable=()=>new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="UTF-8"><title>HostelHub offline</title><main><h1>You’re offline.</h1><p>Reconnect to use HostelHub.</p><a href="/">Try again</a></main>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});

self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  // No interception for any writes, cross-origin requests, API routes,
  // authenticated fetches or other dynamic app resources.
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname==='/api'||url.pathname.startsWith('/api/')||request.headers.has('Authorization'))return;
  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      try{return await fetch(request,{cache:'no-store'});}
      catch{
        const cache=await caches.open(CACHE_NAME);
        return await cache.match(OFFLINE_PATH)||unavailable();
      }
    })());
    return;
  }
  // Cache reads are restricted to the exact preinstalled public paths. No
  // runtime writes, cache growth, background sync, or API caching.
  if(!url.search&&PUBLIC_ASSETS.has(url.pathname)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      return await cache.match(url.pathname)||fetch(request,{cache:'no-store'});
    })());
  }
});
