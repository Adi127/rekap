// Simpan berkas aplikasi supaya tetap terbuka saat sinyal hilang. Data cuaca selalu diambil langsung.
const C='teduh-v1',A=['./','gaya.css','gambar.js','app.js','peta.js','bintang.js','memori.js','manifest.json','icon-192.png','lib/leaflet.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('teduh-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  const besar=/\/(data|lib)\//.test(e.request.url),net=()=>fetch(e.request).then(r=>{if(r.ok){const q=r.clone();caches.open(C).then(c=>c.put(e.request,q))}return r});
  e.respondWith(besar?caches.match(e.request).then(r=>r||net()):net().catch(()=>caches.match(e.request)))});
