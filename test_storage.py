# Kept documents, pictures and backups in IndexedDB: moving over from localStorage, a sheet larger than
# localStorage holds kept across a reload, backups there, and localStorage alone when IndexedDB can't be used.
#                                                                                       python3 test_storage.py
import asyncio, json, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import test_typeset as T
import test_robust as R
bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '   got: ' + repr(got)))
    if not ok: bad += 1

IDB_GET = """k => new Promise(res => { const r = indexedDB.open('calcgineer-data', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => { const t = r.result.transaction('kv', 'readonly').objectStore('kv').get(k); t.onsuccess = () => { res(t.result == null ? null : t.result); r.result.close(); }; t.onerror = () => res('ERR'); };
  r.onerror = () => res('ERR'); })"""
PIX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

async def regions(pg):
    return await pg.evaluate("[...document.querySelectorAll('.region')].length")

async def main():
    async with async_playwright() as p:
        errs = []
        # 1. kept by an older version in localStorage: read, and moved over to IndexedDB
        now = 1767225600000
        doc = lambda n, txt: {'header': {'project': n, 'subject': '', 'by': '', 'date': '2026-01-01'}, 'regions': [{'id': 'q' + str(i), 'text': t, 'x': 40, 'y': 40 + 40 * i} for i, t in enumerate(txt)]}
        docs = {'active': 'd2', 'savedAt': now, 'list': [
            {'id': 'd1', 'name': 'Old one', 'named': True, 'data': doc('Old one', ['a := 1', 'b := a + 1 ='])},
            {'id': 'd2', 'name': 'Second', 'named': True, 'data': dict(doc('Second', ['c := 5', 'd := c*2 =']), regions=[{'id': 'q0', 'text': 'c := 5', 'x': 40, 'y': 40}, {'id': 'q1', 'text': 'd := c*2 =', 'x': 40, 'y': 80}, {'id': 'im', 'img': 'img1', 'text': '', 'x': 40, 'y': 140, 'w': 40, 'h': 40}])}]}
        bks = [{'at': 4102444800000 - 864e5 * 400, 'list': []}]   # (too old: dropped)
        pre = ("if (!sessionStorage.getItem('once')) { sessionStorage.setItem('once', '1');"
               " localStorage.setItem('calcgineer:docs:v1', " + json.dumps(json.dumps(docs)) + ");"
               " localStorage.setItem('formulapad:images', " + json.dumps(json.dumps({'img1': PIX})) + ");"
               " localStorage.setItem('calcgineer:backups:v1', JSON.stringify([{ at: Date.now() - 6e4, app: 'x', list: [{ name: 'B', data: { regions: [{ id: 'z', text: 'z := 1', x: 40, y: 40 }] } }], images: {} }])); }")
        b, ctx = await R.context(p)
        pg = await R.page(ctx, errs, pre)
        await pg.wait_for_timeout(800)
        tabs = await pg.evaluate("[...document.querySelectorAll('.tab .tab-name')].map(t => t.textContent)")
        txt = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, '')).join('|').normalize('NFKC')")
        check(tabs == ['Old one', 'Second'] and 'c≔5' in txt, 'from localStorage: both documents are back, the second one open', [tabs, txt])
        check(await pg.evaluate("!!document.querySelector('.region img[src^=\"data:image\"]')"), 'its picture is back')
        check(await pg.evaluate("window.__cgDataWorks()") is True, 'IndexedDB is used')
        d = await pg.evaluate(IDB_GET, 'docs'); im = await pg.evaluate(IDB_GET, 'images'); bk = await pg.evaluate(IDB_GET, 'backups')
        check(isinstance(d, str) and 'Old one' in d and isinstance(im, str) and 'img1' in im, 'documents and pictures moved over to IndexedDB', [str(d)[:60], str(im)[:60]])
        check(isinstance(bk, str) and 'z := 1' in bk and not await pg.evaluate("localStorage.getItem('calcgineer:backups:v1')"), 'backups moved over, localStorage’s copy gone', str(bk)[:80])
        # an edit is kept in both (small)
        await T.sheet(pg, '@40,40 c := 6\n@40,80 d := c*2 =')
        await pg.wait_for_timeout(900)
        d = await pg.evaluate(IDB_GET, 'docs')
        check('c := 6' in d and 'c := 6' in (await pg.evaluate("localStorage.getItem('calcgineer:docs:v1')") or ''), 'an edit: kept in IndexedDB, and (small) in localStorage too')
        await pg.close()

        # 2. a sheet larger than localStorage holds: kept across a reload, with no warning
        pg = await R.page(ctx, errs)
        big = '\n'.join('@40,%d "%s' % (40 + 40 * i, ('Text %d ' % i) + 'x' * 120000) for i in range(60))
        await T.sheet(pg, big)
        await pg.wait_for_timeout(1500)
        warned = await pg.evaluate("document.getElementById('banner').textContent")
        check('too large' not in warned, 'a 7 MB sheet: no “too large” warning', warned)
        check(await pg.evaluate("localStorage.getItem('calcgineer:docs:v1')") is None, 'too large for localStorage: only in IndexedDB')
        await pg.reload(); await pg.wait_for_function("window.__cgStarted === true", timeout=30000); await pg.wait_for_timeout(500)
        n = await regions(pg)
        ln = await pg.evaluate("[...document.querySelectorAll('.region')].reduce((s, r) => s + r.innerText.length, 0)")
        check(n == 60 and ln > 7e6, 'after a reload the whole large sheet is back', [n, ln])
        # a backup of it goes to IndexedDB too
        await pg.evaluate("window.__cgBackupNow()")
        lst = await pg.evaluate("window.__cgBackupList().then(l => l.length)")
        bk = await pg.evaluate(IDB_GET, 'backups')
        check(lst >= 1 and isinstance(bk, str) and len(bk) > 7e6, 'its backup is kept in IndexedDB', [lst, len(bk or '')])
        # Settings → Delete the backups
        await pg.evaluate("document.getElementById('setBackupsErase').click(); document.getElementById('setBackupsErase').click()")
        await pg.wait_for_timeout(300)
        check(await pg.evaluate(IDB_GET, 'backups') is None, 'Delete the backups: gone from IndexedDB')
        await pg.close()
        await b.close()

        # 3. IndexedDB can't be used (blocked): localStorage as before.
        # (In a fresh test browser with IndexedDB blocked, a page's localStorage is now and then not connected to the
        # browser's at all: what it writes doesn't arrive, or it doesn't see what is there (seen from a second page). Such a browser is set aside and this part run again in a new one, up to 3 times.)
        for attempt in range(3):
            b, ctx = await R.context(p)
            await ctx.add_init_script("indexedDB.open = function () { throw new Error('no IndexedDB here'); };")
            pg = await R.page(ctx, errs)
            await T.sheet(pg, '@40,40 k := 42\n@40,80 m := k + 1 =')
            await pg.wait_for_timeout(1500)
            works = await pg.evaluate("window.__cgDataWorks()")
            await pg.reload(); await pg.wait_for_function("window.__cgStarted === true", timeout=30000); await pg.wait_for_timeout(400)
            txt = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, '')).join('|').normalize('NFKC')")
            await pg.evaluate("window.__cgBackupNow()"); await pg.wait_for_timeout(300)
            bk = await pg.evaluate("localStorage.getItem('calcgineer:backups:v1')") or ''
            ok = 'k≔42' in txt and '43' in txt and 'k := 42' in bk
            await b.close()
            if ok or attempt == 2: break   # (a real fault fails all three times)
            print('     (this test browser lost its localStorage: again in a new one)')
        check(works is False, 'blocked: noticed')
        check('k≔42' in txt and '43' in txt, 'blocked: the sheet is kept in localStorage and back after a reload', txt[:60])
        check('k := 42' in bk, 'blocked: backups in localStorage')
        # 4. only one CalcGineer at a time in a browser: a second tab saves nothing and says so; "Use it here instead"
        #    has the first one save and stop, and the second starts with what was saved
        b, ctx = await R.context(p)
        p1 = await R.page(ctx, errs)
        await T.sheet(p1, '@40,40 one := 1')
        await p1.wait_for_timeout(700)
        p2 = await R.page(ctx, errs)
        await p2.wait_for_timeout(300)
        st2 = await p2.evaluate("[window.__cgTabPassive(), document.getElementById('dlgTwice').open]")
        st1 = await p1.evaluate("[window.__cgTabPassive(), document.getElementById('dlgTwice').open]")
        check(st2 == [True, True] and st1 == [False, False], 'a second tab: it says CalcGineer is already open and saves nothing; the first goes on', [st1, st2])
        # the first tab changes something (not saved yet), then the second takes over
        await p1.evaluate("document.getElementById('dlgTwice').open") 
        await T.sheet(p1, '@40,40 one := 1\n@40,80 two := 2')
        await p2.click('#twHere')
        await p2.wait_for_function("window.__cgStarted === true && !document.getElementById('dlgTwice').open", timeout=15000); await p2.wait_for_timeout(500)
        txt = await T.texts(p2)
        st1 = await p1.evaluate("[window.__cgTabPassive(), document.getElementById('dlgTwice').open, document.getElementById('twHead').textContent]")
        check(txt == ['one := 1', 'two := 2'] and st1[:2] == [True, True] and 'another tab' in st1[2], '"Use it here instead": the first tab saves and stops, the second opens with its latest work', [txt, st1])
        # the stopped tab saves nothing more
        n0 = await p2.evaluate("localStorage.getItem('calcgineer:docs:v1')")
        await p1.evaluate("window.__cgBackupNow && window.__cgBackupNow()")
        await p1.wait_for_timeout(600)
        check(await p2.evaluate("localStorage.getItem('calcgineer:docs:v1')") == n0, 'the stopped tab saves nothing more')
        # the second tab closed: the first can be used again
        await p2.close()
        await p1.click('#twHere')
        await p1.wait_for_function("window.__cgStarted === true && !document.getElementById('dlgTwice').open && window.__cgTabPassive() === false", timeout=15000)
        check(await T.texts(p1) == ['one := 1', 'two := 2'], 'once the other tab is closed, “Use it here instead” works again in the first')
        await b.close()
        check(not errs, 'no page errors', errs[:3])
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
