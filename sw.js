const C='partitario-14',F=['./','index.html','manifest.json','logo.png','favicon.png','maskable-512.png','bi.js','ric.js','fore.js','sync.js','imp.js','ui.js','fb.js','icon-192.png','icon-512.png','apple-touch-icon.png','grafici.js','stile.css'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F))));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request)))});
