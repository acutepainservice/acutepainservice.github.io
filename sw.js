const SHELL_CACHE='aps-rounds-shell-v3.4.13-template-instructions';
const RUNTIME_CACHE='aps-rounds-runtime-v3.4.13-template-instructions';
const SHELL=['./','./index.html','./app.css?v=3.4.5-dermatomes','./optimistic-sync.js?v=3.4.5-dermatomes','./app.js?v=3.4.9-procedure-save','./ra.js?v=3.4.5-dermatomes','./ra.css?v=3.4.5-dermatomes','./ra-tools33.js?v=3.4.5-dermatomes','./info33.js?v=3.4.5-dermatomes',"./assets/ra-anatomy/dermatomes.png","./assets/ra-anatomy/upper-limb.png","./assets/ra-anatomy/lower-limb.png","./assets/ra-anatomy/nysora-anterior.jpg","./assets/ra-anatomy/nysora-posterior.jpg",'./procedure.css?v=3.4.13-template-instructions','./procedure-config.js?v=3.4.13-template-instructions','./procedure-register.js?v=3.4.13-template-instructions','./procedure-export.js?v=3.4.13-template-instructions','./procedure.js?v=3.4.13-template-instructions','./procedure-logo.jpg','./procedure-form-1.png','./procedure-form-2.png','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-192.png','./icon-maskable-512.png','./apple-touch-icon.png'];
const staticPaths=new Set(SHELL.map(p=>new URL(p,self.registration.scope).pathname));
const navPaths=new Set(['./','./index.html'].map(p=>new URL(p,self.registration.scope).pathname));
self.addEventListener('install',e=>e.waitUntil(caches.open(SHELL_CACHE).then(c=>c.addAll(SHELL.map(path=>new Request(path,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('aps-rounds-')&&k!==SHELL_CACHE&&k!==RUNTIME_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function store(cacheName,key,res){if(!res.ok||res.type==='opaque')return;try{const copy=res.clone();const cache=await caches.open(cacheName);await cache.put(key,copy);}catch(e){/* Network response remains usable; cache is best effort. */}}
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const url=new URL(req.url);if(url.origin!==self.location.origin)return;
  if(req.mode==='navigate'&&navPaths.has(url.pathname)){e.respondWith((async()=>{const cache=await caches.open(SHELL_CACHE);return (await cache.match('./index.html'))||Response.error();})());return;}
  const meds=url.pathname===new URL('./medications.json',self.registration.scope).pathname;
  if(!meds&&!staticPaths.has(url.pathname))return;
  e.respondWith((async()=>{const cacheName=meds?RUNTIME_CACHE:SHELL_CACHE;const cache=await caches.open(cacheName).catch(()=>null);const hit=cache&&await cache.match(req).catch(()=>null);if(hit)return hit;const res=await fetch(req);await store(cacheName,req,res);return res;})());
});
