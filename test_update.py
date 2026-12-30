# The web version with its offline worker: a newer version is announced, Reload uses it; and a message over an open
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
        await pg.goto(U); await pg.wait_for_function('window.__cgStarted === true'); await pg.wait_for_function('!!navigator.serviceWorker.controller')
        check('newer version' not in await pg.inner_text('#banner'), 'the first visit says nothing about a new version')
        # a newer build is put on the web
        p1 = os.path.join(site, 'index.html'); s = open(p1, encoding='utf-8').read(); open(p1, 'w', encoding='utf-8').write(s.replace('</head>', '<meta name="newer" content="1"></head>', 1))
        p2 = os.path.join(site, 'sw.js'); s = open(p2, encoding='utf-8').read(); i = s.index("VERSION = '") + 11; open(p2, 'w', encoding='utf-8').write(s[:i] + 'N' + s[i:])
        await pg.reload(); await pg.wait_for_function('window.__cgStarted === true')
        check(not await pg.evaluate("!!document.querySelector('meta[name=newer]')"), 'the kept version is shown first')
        await pg.wait_for_selector('#banner .banner-act'); check('newer version' in await pg.inner_text('#banner'), 'a newer version is announced', await pg.inner_text('#banner'))
        await pg.click('#banner .banner-act'); await pg.wait_for_selector('meta[name=newer]', state='attached'); await pg.wait_for_function('window.__cgStarted === true')
        check(True, 'Reload shows the newer version, also when the browser kept the old page')
        # a module that doesn't start: the message is on top of Settings, and on the card
        await pg.evaluate("document.getElementById('btnSettings').click()"); await pg.wait_for_selector('#setModList [data-st-get="future"]'); await pg.click('.set-nav [data-go="modules"]'); await pg.click('#setModList [data-st-get="future"]'); await pg.wait_for_selector('.ms-err')
        check('needs a newer version' in await pg.inner_text('.ms-err') and 'Reload' in await pg.inner_text('.ms-err'), 'the card says why the module didn’t start', await pg.inner_text('.ms-err'))
        top = await pg.evaluate("(() => { const e = document.querySelector('#banner .banner'); if (!e) return 'no message'; e.style.pointerEvents = 'auto'; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e.contains(t) || t === e ? 'on top' : t.className; })()")
        check(top == 'on top', 'the message is on top of the open dialog', top)
        if len(sys.argv) > 1: await pg.screenshot(path=os.path.join(sys.argv[1], 'moderr.png'))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); check(not await pg.evaluate("!!document.getElementById('banner').closest('dialog')"), 'and it leaves the dialog when that closes')
        check(not errs, 'no script errors', errs[:3]); await b.close()
    srv.shutdown(); shutil.rmtree(d)
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad); sys.exit(1 if bad else 0)
asyncio.run(main())
