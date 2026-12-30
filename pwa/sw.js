// CalcGineer offline worker: keeps the app (libraries built in) and the CoolProp module so it starts without internet.
// The version changes with every build, so a new CalcGineer replaces the old one on the next start.
const VERSION = '__BUILD__';
// (calcgineer-dev- for CalcGineer Dev on …/dev/: each clears only its own old caches)
const KIND = 'calcgineer-';
const CACHE = KIND + VERSION;
// CalcGineer Dev at …/dev/ has a worker of its own: this one leaves those pages alone
const DEV = /\/dev(\/|$)/;
const inDev = url => { try { const sc = new URL(self.registration.scope).pathname, p = new URL(url).pathname; return KIND === 'calcgineer-' && p.startsWith(sc) && DEV.test('/' + p.slice(sc.length)); } catch (e) { return false; } };
// (the libraries and fonts are built into index.html)
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload', mode: u.startsWith('http') ? 'cors' : 'same-origin' })   /* (reload: not a copy the browser kept from the version before) */).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(KIND) && (KIND !== 'calcgineer-' || !k.startsWith('calcgineer-dev-')) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cached first for speed and offline use; refreshed in the background
self.addEventListener('fetch', e => {
  const req = e.request;
  // the module store (modules/…) is always asked afresh: a kept copy would show an old list; installed modules are kept by the app itself
  if (req.method !== 'GET' || inDev(req.url) || /\/modules\//.test(new URL(req.url).pathname)) return;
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
