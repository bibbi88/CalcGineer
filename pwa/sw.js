// CalcGineer offline worker: keeps the app (libraries built in) and the CoolProp module so it starts without internet.
// The version changes with every build, so a new CalcGineer replaces the old one on the next start.
const VERSION = '__BUILD__';
const CACHE = 'calcgineer-' + VERSION;
// (the libraries and fonts are built into index.html)
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { mode: u.startsWith('http') ? 'cors' : 'same-origin' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('calcgineer-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cached first for speed and offline use; refreshed in the background
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: req.mode === 'navigate' });
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const r = await net;
    if (r) return r;
    if (req.mode === 'navigate') { const idx = await c.match('index.html'); if (idx) return idx; }
    return new Response('Offline', { status: 503 });
  }));
});
