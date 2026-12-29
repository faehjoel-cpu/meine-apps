// Immer zuerst die neueste Version, ohne Internet oder bei einem Ausfall der Seite die gespeicherte
const N = 'portfolio-1', F = ['./', 'index.html', 'lokal.js', 'manifest.webmanifest', 'symbol-180.png', 'symbol-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(N).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('portfolio-') && x !== N).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; const alt = () => caches.open(N).then(c => c.match(e.request, { ignoreSearch: true }));
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(N).then(c => c.put(e.request, k)); return r; } return alt().then(m => m || r); }).catch(() => alt().then(m => m || Response.error()))); });
