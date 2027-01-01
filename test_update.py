# The web version with its offline worker: a newer version is used only when asked to, and one can go back two
# versions, also offline; and a message over an open
# dialog can be seen (a module that needs a newer CalcGineer says so on its card).
# Run: python3 build.py && python3 test_update.py
import asyncio, os, json, hashlib, shutil, sys, tempfile, threading, http.server, functools
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
bad = 0
def check(ok, what, got=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else got)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'max-age=600'); super().end_headers()   # as GitHub Pages
async def main():
    d = tempfile.mkdtemp(); site = os.path.join(d, 'site'); shutil.copytree(os.path.join(HERE, 'dist', 'pwa'), site)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=site)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    U = 'http://127.0.0.1:%d/' % srv.server_address[1]
    code = "throw new Error('Future needs a newer version of CalcGineer.')"
    m = json.dumps({'app': 'CalcGineer', 'module': 'future', 'name': 'Future', 'version': '1', 'api': 1, 'about': 'x', 'code': code}).encode()
    idx = json.dumps({'modules': [{'id': 'future', 'name': 'Future', 'version': '1', 'about': 'x', 'api': 1, 'file': 'f.cgmod', 'size': len(m), 'sha256': hashlib.sha256(m).hexdigest(), 'content': hashlib.sha256((code + '\n').encode()).hexdigest()}]})
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
        await ctx.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '2') } catch (e) {}")
        async def store(r): await r.fulfill(status=200, headers={'access-control-allow-origin': '*'}, body=idx if r.request.url.split('?')[0].endswith('.json') else m)
        await ctx.route('https://bibbi88.github.io/**', store)
        pg = await ctx.new_page(); pg.set_default_timeout(15000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        bar = lambda: pg.evaluate("(() => { const b = document.querySelector('.upd-bar'); return b && !b.hidden ? b.innerText : ''; })()")
        ver = lambda: pg.evaluate("(document.querySelector('meta[name=newer]') || { content: 'first' }).content")
        src, sw0 = open(os.path.join(site, 'index.html'), encoding='utf-8').read(), open(os.path.join(site, 'sw.js'), encoding='utf-8').read()
        app = json.load(open(os.path.join(HERE, 'electron', 'package.json')))['version']; st = sw0.split("VERSION = '")[1].split("'")[0]
        def publish(name, stamp, page=True):   # a newer build on the web
            if page: open(os.path.join(site, 'index.html'), 'w', encoding='utf-8').write(src.replace(st, stamp).replace("ME = '" + app + "'", "ME = '" + name + "'").replace('</head>', '<meta name="newer" content="' + name + '"></head>', 1))
            open(os.path.join(site, 'sw.js'), 'w', encoding='utf-8').write(sw0.replace(st, stamp).replace("APP = '" + app + "'", "APP = '" + name + "'"))
        async def start():
            await pg.reload(); await pg.wait_for_function('window.__cgStarted === true')
        async def offered(n):
            try: await pg.wait_for_function("n => { const b = document.querySelector('.upd-bar'); return b && !b.hidden && b.innerText.includes(n); }", arg=n, timeout=12000); return True
            except Exception: return False
        kept = lambda: pg.evaluate("caches.keys().then(k => k.filter(x => x !== 'calcgineer-versions').length)")
        async def versions():
            await pg.evaluate("document.getElementById('btnSettings').click()"); await pg.wait_for_selector('#setVerList .ms-card'); await pg.wait_for_timeout(200)
            return await pg.evaluate("[...document.querySelectorAll('#setVerList .ms-card')].map(c => c.innerText.replace(/\\s+/g, ' '))")
        # the page kept by the worker used before this one (no list of versions): the new build is used without asking
        await pg.goto(U); await pg.wait_for_function('window.__cgStarted === true'); await pg.wait_for_function('!!navigator.serviceWorker.controller'); await pg.wait_for_timeout(1800)
        check(await bar() == '', 'the first visit asks nothing')
        publish(app, '970101000000'); await start()
        for _ in range(50):
            if sorted(await pg.evaluate("caches.keys()")) == ['calcgineer-970101000000', 'calcgineer-versions']: break
            await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(1000)
        check(await bar() == '' and await kept() == 1, 'the same version built once more is taken without asking', (await bar(), await kept())); await start(); check(await ver() == app, 'and is used at the next start', await ver())
        publish('9.0.0', '970201000000'); await start(); check(await offered('9.0.0') and await ver() == app, 'a newer version is offered, and the one in use stays', (await bar(), await ver()))
        if len(sys.argv) > 1: await pg.screenshot(path=os.path.join(sys.argv[1], 'upd.png'))
        await pg.click('.upd-bar [data-u=later]'); await start(); check(await ver() == app and await offered('9.0.0'), 'Not now: still the same version at the next start, and asked again')
        await pg.click('.upd-bar [data-u=now]'); await pg.wait_for_selector('meta[name=newer][content="9.0.0"]', state='attached'); await pg.wait_for_function('window.__cgStarted === true'); await pg.wait_for_timeout(1800)
        check(await bar() == '', 'Update now: the newer version, which asks nothing')
        for n, t in (('9.1.0', '970301000000'), ('9.2.0', '970401000000')):
            publish(n, t); await start(); ok = await offered(n); await pg.click('.upd-bar [data-u=now]'); await pg.wait_for_selector('meta[name=newer][content="%s"]' % n, state='attached'); await pg.wait_for_function('window.__cgStarted === true')
        v = await versions(); check([x[:5] for x in v] == ['9.2.0', '9.1.0', '9.0.0'] and 'In use' in v[0] and await kept() == 3, 'the version in use and the two before it are kept', (v, await kept()))
        if len(sys.argv) > 1: await pg.click('.set-nav [data-go="versions"]'); await pg.screenshot(path=os.path.join(sys.argv[1], 'versions.png'))
        srv.shutdown(); srv.server_close()
        await pg.click('#setVerList .ms-card:nth-child(3) [data-ver]'); await pg.wait_for_selector('meta[name=newer][content="9.0.0"]', state='attached'); await pg.wait_for_function('window.__cgStarted === true')
        check(True, 'two versions back, with no internet'); await start(); await pg.wait_for_timeout(2000)
        check(await ver() == '9.0.0' and await bar() == '', 'it stays, and the version left is not offered by itself', (await ver(), await bar()))
        v = await versions(); check('In use' in v[2] and len(v) == 3, 'the newer ones are still there to go to', v)
        await pg.click('[data-ver-look]'); await pg.wait_for_function("/internet/.test(document.getElementById('setVerList').innerText) && !/Looking/.test(document.getElementById('setVerList').innerText)"); check(True, 'Check for a newer version without internet says so'); await pg.keyboard.press('Escape')
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', srv.server_address[1]), functools.partial(H, directory=site)); threading.Thread(target=srv.serve_forever, daemon=True).start()
        publish('9.3.0', '970501000000', page=False); await start(); await pg.wait_for_timeout(2500); check(await bar() == '', 'a worker put up before its page is not taken', await bar())
        publish('9.3.0', '970501000000'); await versions(); await pg.click('[data-ver-look]'); await pg.wait_for_function("/9.3.0 is ready/.test(document.getElementById('setVerList').innerText)"); await pg.keyboard.press('Escape')
        check(await offered('9.3.0'), 'Check for a newer version finds the next one, which is offered'); await pg.click('.upd-bar [data-u=skip]'); await start(); await pg.wait_for_timeout(2500); check(await bar() == '' and await ver() == '9.0.0', 'Skip this version: not asked again')
        # a module that doesn't start: the message is on top of Settings, and on the card
        await pg.evaluate("document.getElementById('btnSettings').click()"); await pg.wait_for_selector('#setModList [data-st-get="future"]'); await pg.click('.set-nav [data-go="modules"]'); await pg.click('#setModList [data-st-get="future"]'); await pg.wait_for_selector('.ms-err')
        check('needs a newer version' in await pg.inner_text('.ms-err') and 'Settings → Versions' in await pg.inner_text('.ms-err'), 'the card says why the module didn’t start', await pg.inner_text('.ms-err'))
        top = await pg.evaluate("(() => { const e = document.querySelector('#banner .banner'); if (!e) return 'no message'; e.style.pointerEvents = 'auto'; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e.contains(t) || t === e ? 'on top' : t.className; })()")
        check(top == 'on top', 'the message is on top of the open dialog', top)
        if len(sys.argv) > 1: await pg.screenshot(path=os.path.join(sys.argv[1], 'moderr.png'))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); check(not await pg.evaluate("!!document.getElementById('banner').closest('dialog')"), 'and it leaves the dialog when that closes')
        check(not errs, 'no script errors', errs[:3]); await b.close()
    srv.shutdown(); shutil.rmtree(d)
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad); sys.exit(1 if bad else 0)
asyncio.run(main())
