// CalcGineer offline worker: keeps the app (libraries built in), so that it starts without internet, and the versions
// used before it, to go back to.
// A new build is fetched beside the version in use, and is used only when the page asks for it (Update now); the page
// that is in use is never changed by itself. Kept: the version in use, the newest one, and the three newest ones used,
// which is the one in use and two to go back to. The newest worker serves every version, so it has to go on
// understanding the messages older pages send: cg-versions and cg-use.
const VERSION = '__BUILD__', APP = '__APPVER__';
// (calcgineer-dev- for CalcGineer Dev on …/dev/: each clears only its own old caches)
const KIND = 'calcgineer-';
const CACHE = KIND + VERSION, META = KIND + 'versions';
const mine = k => k.startsWith(KIND) && (KIND !== 'calcgineer-' || !k.startsWith('calcgineer-dev-'));
// CalcGineer Dev at …/dev/ has a worker of its own: this one leaves those pages alone
const DEV = /\/dev(\/|$)/;
const inDev = url => { try { const sc = new URL(self.registration.scope).pathname, p = new URL(url).pathname; return KIND === 'calcgineer-' && p.startsWith(sc) && DEV.test('/' + p.slice(sc.length)); } catch (e) { return false; } };
const MORE = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png'];   // (the libraries and fonts are built into index.html)
const at = f => new URL(f, self.registration.scope).href;

// What is kept: { current: version, versions: [{ v, app, used }] }, v being the time of the build
async function read() {
  try { const r = await (await caches.open(META)).match(at('__versions')); const s = r && await r.json(); if (s && Array.isArray(s.versions)) return s; } catch (e) { /* none yet */ }
  return { current: null, versions: [] };
}
const write = async s => (await caches.open(META)).put(at('__versions'), new Response(JSON.stringify(s)));
const locked = f => self.navigator && navigator.locks ? navigator.locks.request(META, f) : f();
async function prune(s) {
  const l = s.versions.slice().sort((a, b) => a.v < b.v ? 1 : -1), keep = new Set([s.current, l[0] && l[0].v].concat(l.filter(x => x.used).slice(0, 3).map(x => x.v)));
  s.versions = l.filter(x => keep.has(x.v));
}
async function clean() {
  const s = await read(), ok = new Set([META, CACHE].concat(s.versions.map(x => KIND + x.v)));
  await Promise.all((await caches.keys()).filter(k => mine(k) && !ok.has(k)).map(k => caches.delete(k)));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // (reload: not a copy the browser kept; and it has to be the page of this build, or the worker isn't taken)
    const r = await fetch(new Request(at('index.html'), { cache: 'reload' }));
    if (!r.ok || !(await r.clone().text()).includes('name="cg-build" content="' + VERSION + '"')) throw new Error('not the page of build ' + VERSION);
    const c = await caches.open(CACHE);
    await c.put(at('index.html'), r);
    await Promise.all(MORE.map(u => c.add(new Request(at(u), { cache: 'reload' })).catch(() => {})));
    await locked(async () => {
      const s = await read(), cur = s.versions.find(x => x.v === s.current), have = cur && await caches.has(KIND + cur.v);
      // the same version built once more takes the place of the one there, without asking; so does the first one kept
      const same = s.versions.find(x => x.app === APP), now = !have || cur.app === APP;
      s.versions = s.versions.filter(x => x.app !== APP && x.v !== VERSION).concat({ v: VERSION, app: APP, used: now || !!(same && same.used) });
      if (now) s.current = VERSION;
      await prune(s); await write(s);
    });
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => e.waitUntil(locked(clean).then(() => self.clients.claim())));

self.addEventListener('message', e => {
  const m = e.data || {}, port = e.ports && e.ports[0]; if (!port || !/^cg-/.test(m.type || '')) return;
  e.waitUntil(locked(async () => {
    const s = await read(); let ok = true;
    if (m.type === 'cg-use') {
      const x = s.versions.find(y => y.v === m.v); ok = !!x && await caches.has(KIND + x.v);
      if (ok) { x.used = true; s.current = x.v; await prune(s); await write(s); await clean(); }
    }
    port.postMessage({ ok, current: s.current, versions: s.versions });
  }).catch(() => port.postMessage({ ok: false, versions: [] })));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), page = req.mode === 'navigate';
  // the module store (modules/…) is always asked afresh: a kept copy would show an old list; installed modules are kept by the app itself
  if (req.method !== 'GET' || inDev(req.url) || /\/modules\//.test(url.pathname)) return;
  const home = new URL(self.registration.scope).pathname, isApp = page && url.origin === self.location.origin && (url.pathname === home || url.pathname === home + 'index.html');
  if (page && !isApp) return;
  e.respondWith((async () => {
    const s = await read(), name = KIND + (s.current || VERSION), c = await caches.has(name) ? await caches.open(name) : null;
    const hit = c && await c.match(isApp ? at('index.html') : req);
    if (hit) return hit;
    try { const r = await fetch(req); if (c && !isApp && r && r.ok && url.origin === self.location.origin) e.waitUntil(c.put(req, r.clone()).catch(() => {})); return r; }
    catch (er) { const any = isApp && await caches.match(at('index.html')); return any || new Response('Offline', { status: 503 }); }
  })());
});
