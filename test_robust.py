# Crash resistance: graph ticks that can't run away, size limits, Ctrl+G in graph boxes, autosave/recovery,
# a graph or a calculation paused after a crash.   python3 test_robust.py
import asyncio, os, re, sys, json, time
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import test_typeset as T

bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '   got: ' + repr(got)))
    if not ok: bad += 1

async def context(p, keep=True, splash_wait=False):
    b = await p.chromium.launch()
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
    init = "try { localStorage.setItem('calcgineer:termsAccepted', '1'); const pr = JSON.parse(localStorage.getItem('calcgineer:prefs') || '{}'); pr.askKept = false;" + ("" if keep else " pr.keepDocs = false;") + " localStorage.setItem('calcgineer:prefs', JSON.stringify(pr)); } catch (e) {}"
    if not splash_wait: await ctx.add_init_script('window.__cgSplashMin = 0;')
    await ctx.add_init_script(init)
    deps = os.path.join(HERE, '.deps', 'node_modules')
    async def from_npm(route):
        m = re.search(r'/npm/([^@/]+)@[^/]+/(.+)$', route.request.url)
        path = m and os.path.join(deps, m.group(1), m.group(2))
        if path and os.path.isfile(path): await route.fulfill(path=path)
        else: await route.fulfill(status=200, body='')
    await ctx.route('https://cdn.jsdelivr.net/**', from_npm)
    await ctx.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
    await ctx.route('https://fonts.gstatic.com/**', lambda r: r.fulfill(status=200, body=''))
    return b, ctx

async def page(ctx, errs, pre=None):
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if pre: await pg.add_init_script(pre)
    await pg.goto(T.PAGE)
    await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
    await pg.wait_for_timeout(300)
    return pg

async def add_graph(pg):
    await pg.mouse.click(700, 700)
    await pg.evaluate("document.getElementById('btnGraph').click()"); await pg.wait_for_timeout(600)

async def main():
    global bad
    async with async_playwright() as p:
        errs = []
        b, ctx = await context(p)
        pg = await page(ctx, errs)
        # ---- ticks: a nearly flat curve (float noise) and a log axis with a limit of 0 used to loop for ever
        await T.sheet(pg, '@40,40 E_r := 210000\n@40,80 e_r := 0.1 to 1 step 0.1\n@40,120 s_r := E_r*e_r')
        await add_graph(pg)
        t = time.time()
        await pg.evaluate("(() => { const i = document.querySelector('#inBody .gx-curve input.hl-input'); i._setRaw('E_r + e_r*1e-11'); i.dispatchEvent(new Event('input')); })()")
        await asyncio.wait_for(pg.wait_for_timeout(600), 15)
        n = await asyncio.wait_for(pg.evaluate("document.querySelectorAll('.region.graph .plot-tick').length"), 15)
        check(time.time() - t < 10 and 0 < n < 100, 'graph: a flat curve with float noise draws (no runaway ticks)', [time.time() - t, n])
        await pg.click('#inBody .seg button:has-text("Advanced")') if await pg.query_selector('#inBody .seg button:has-text("Advanced")') else None
        await pg.wait_for_timeout(300)
        ok = await pg.evaluate("""(() => {
          const sels = [...document.querySelectorAll('#inBody select')].filter(s => [...s.options].some(o => o.value === 'log'));
          sels.forEach(s => { s.value = 'log'; s.dispatchEvent(new Event('change')); });
          const lim = [...document.querySelectorAll('#inBody input')].filter(i => /^(min|max)$/.test(i.dataset.k || '') || /limit|min/i.test(i.placeholder || ''));
          lim.forEach(i => { i.value = '0'; i.dispatchEvent(new Event('input')); });
          return [sels.length, lim.length];
        })()""")
        t = time.time()
        await asyncio.wait_for(pg.wait_for_timeout(800), 15)
        n2 = await asyncio.wait_for(pg.evaluate("document.querySelectorAll('.region.graph .plot-tick').length"), 15)
        check(time.time() - t < 10 and n2 < 200, 'graph: log axes with limits of 0 draw (no runaway ticks)', [ok, time.time() - t, n2])
        # ---- the old style choices are gone from More options; the drawing never takes the sheet down
        # ---- size limits: errors in a moment instead of using up all memory
        for line, what in [('Z_r := zeros(100000, 100000) =', 'zeros(1e5, 1e5)'), ('I_r := identity(50000) =', 'identity(50000)'),
                           ('M_r[100000, 100000] := 1', 'M[1e5, 1e5] := 1'), ('B_r := ones(1000, 1000)*ones(1000, 1000)', 'a 1000×1000 product')]:
            t = time.time()
            await T.sheet(pg, '@40,40 ' + line)
            msg = await asyncio.wait_for(pg.evaluate("(document.querySelector('.region.error') || {}).title || (document.querySelector('.region.error') ? 'error' : '')"), 15)
            check(time.time() - t < 8 and msg, 'limit: ' + what + ' is an error, quickly', [time.time() - t, msg])
        await T.sheet(pg, '@40,40 S_r := ones(3, 3)*ones(3, 3) =\n@40,120 U_r := identity(3) =')
        txt = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, '')).join('|')")
        check('333' in txt and '100010001' in txt and not await pg.query_selector('.region.error'), 'small matrices still work', txt[:120])
        # ---- Ctrl+G in a graph's typeset curve box and in its title
        await b.close(); b, ctx = await context(p); pg = await page(ctx, errs)
        await T.set_editor(pg, 'typeset')
        await T.sheet(pg, '@40,40 sigma := 3 to 5\n@40,80 q_r := 1')
        await add_graph(pg)
        await pg.wait_for_selector('#inBody .gx-curve math-field'); await pg.wait_for_timeout(400)
        await pg.evaluate("(() => { const m = document.querySelector('#inBody .gx-curve math-field'); m.setValue(''); m.focus(); })()"); await pg.wait_for_timeout(200)
        await pg.keyboard.type('s', delay=40); await pg.keyboard.press('Control+g'); await pg.wait_for_timeout(300)
        v = await pg.evaluate("document.querySelector('#inBody .gx-curve input.hl-input').value")
        check(v.strip() == 'sigma', 'Ctrl+G in a graph curve box: s becomes σ', v)
        ti = await pg.query_selector('#inBody .gx-title-sec input')
        await ti.click(); await pg.keyboard.type('Stress s', delay=30); await pg.keyboard.press('Control+g'); await pg.wait_for_timeout(200)
        tv = await pg.evaluate("document.querySelector('#inBody .gx-title-sec input').value")
        check(tv == 'Stress σ', 'Ctrl+G in the graph title: s becomes σ', tv)
        await pg.keyboard.press('Control+g'); await pg.wait_for_timeout(150)
        check(await pg.evaluate("document.querySelector('#inBody .gx-title-sec input').value") == 'Stress s', 'Ctrl+G again: σ back to s')
        # Ctrl+Shift+G: the list of Greek letters, in the title and in a typeset curve box
        await pg.keyboard.press('End'); await pg.keyboard.type(' ', delay=30)
        await pg.keyboard.press('Control+Shift+g'); await pg.wait_for_timeout(200)
        await pg.keyboard.type('rh', delay=40); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        tv2 = await pg.evaluate("document.querySelector('#inBody .gx-title-sec input').value")
        check(tv2 == 'Stress s ρ', 'Ctrl+Shift+G in the graph title: the Greek list inserts ρ', tv2)
        await pg.evaluate("(() => { const m = document.querySelector('#inBody .gx-curve math-field'); m.setValue(''); m.focus(); })()"); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Control+Shift+g'); await pg.wait_for_timeout(200)
        await pg.keyboard.type('rh', delay=40); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        v2 = await pg.evaluate("document.querySelector('#inBody .gx-curve input.hl-input').value")
        check(v2.strip() == 'rho', 'Ctrl+Shift+G in a graph curve box: the Greek list inserts ρ', v2)
        await b.close()

        # ---- backups and restore (documents not kept, as in the desktop program)
        b, ctx = await context(p, keep=False)
        pg = await page(ctx, errs)
        await T.sheet(pg, '@40,40 s_v := 3 m\n@40,80 t_v := s_v*2 =')
        await add_graph(pg)
        await pg.wait_for_timeout(600)
        await pg.evaluate("window.__cgBackupNow()")
        await pg.wait_for_timeout(100)
        await T.sheet(pg, '@40,40 s_v := 4 m\n@40,80 t_v := s_v*2 =\n@40,120 u_v := 1')
        await pg.wait_for_timeout(300)
        await pg.evaluate("window.__cgBackupNow()")
        st = await pg.evaluate("(async () => { const m = JSON.parse(localStorage.getItem('calcgineer:runs:v1') || '{}'); const v = Object.values(m); return [v.length, (await window.__cgBackupList()).length, v.some(x => x.graph || x.calc)]; })()")
        check(st == [1, 2, False], 'backups: one per change set, kept while running, no marks left after drawing', st)
        # Settings → Restore a backup…: the list, newest first; restoring opens a new tab and leaves the open sheet alone
        await pg.evaluate("window.__cgBackups()"); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("[...document.querySelectorAll('#recList li')].map(li => li.querySelector('.bk-d').textContent)")
        check(len(rows) == 2 and '3 regions' in rows[0], 'the backups are listed, newest first', rows)
        await pg.click('#recList li:nth-child(2) button'); await pg.wait_for_timeout(800)
        tabs = await pg.evaluate("docsTabs = [...document.querySelectorAll('.tab')].map(t => t.querySelector('.tab-name').textContent)")
        cur = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, '')).join('|')")
        check(len(tabs) == 2 and 'backup' in tabs[1] and 'v≔3m' in cur, 'restore: the older backup opens in a new tab, the open sheet stays', [tabs, cur[:80]])
        g = await pg.evaluate("(async () => { const all = await window.__cgBackupList(); const r = all[0].list[0].data.regions.find(r => r.plot); return { x: r.x, y: r.y }; })()")
        await pg.wait_for_timeout(3000)   # (see below: storage reaches the disk in batches)
        await pg.close(run_before_unload=False)
        # a crash: the next start offers the backups, the graph that was being drawn comes back paused
        pre = "(([g]) => { if (!sessionStorage.getItem('once')) { sessionStorage.setItem('once', '1'); localStorage.setItem('calcgineer:runs:v1', JSON.stringify({ dead: { beat: 1, graph: g } })); } })(" + json.dumps([g]) + ")"
        pg = await page(ctx, errs, pre)
        try: await pg.wait_for_function("document.getElementById('dlgRecover').open", timeout=6000)
        except Exception: pass
        await pg.wait_for_timeout(200)
        d = await pg.evaluate("[document.getElementById('dlgRecover').open, document.getElementById('recHead').textContent, document.querySelectorAll('#recList li').length, !document.getElementById('recGraph').hidden]")
        check(d[0] and 'didn’t close' in d[1] and d[2] >= 2 and d[3], 'after a crash: the backups are offered, with a note on the graph', d)
        await pg.click('#recList li:last-child button'); await pg.wait_for_timeout(1000)
        a = await pg.evaluate("[document.querySelectorAll('.region').length, !!document.querySelector('.gx-paused'), document.querySelector('.tab-name').textContent]")
        check(a[0] == 3 and a[1] and 'backup' in a[2], 'restored in a tab, that graph paused', a)
        await pg.click('[data-redraw]'); await pg.wait_for_timeout(700)
        r = await pg.evaluate("[!!document.querySelector('.gx-paused'), document.querySelectorAll('.region.graph svg path').length]")
        check(not r[0] and r[1] >= 1, 'Draw it: the graph is drawn again', r)
        # a normal start (no crash) doesn't ask
        pg2 = await page(ctx, errs)
        await pg2.wait_for_timeout(700)
        check(not await pg2.evaluate("document.getElementById('dlgRecover').open"), 'a normal start doesn’t offer backups')
        await b.close()

        # ---- a crash during a calculation: the kept sheet opens with calculation paused
        b, ctx = await context(p)
        pg = await page(ctx, errs)
        await T.sheet(pg, '@40,40 a_w := 2\n@40,80 b_w := a_w*3 =')
        await pg.wait_for_timeout(3000)   # (the browser writes storage to disk in batches: a page killed sooner can lose the change)
        await pg.close(run_before_unload=False)
        pre = "(() => { if (!sessionStorage.getItem('once')) { sessionStorage.setItem('once', '1'); localStorage.setItem('calcgineer:runs:v1', JSON.stringify({ dead: { beat: 1, calc: true } })); } })()"
        pg = await page(ctx, errs, pre)
        c = await pg.evaluate("[!!document.getElementById('calcPausedBar'), [...document.querySelectorAll('.region')].map(r => r.innerText.trim()).join('|')]")
        check(c[0] and 'b_w := a_w*3 =' in c[1], 'after a crash while calculating: calculation paused, formulas shown as typed', c)
        await pg.click('#calcResume'); await pg.wait_for_timeout(500)
        c2 = await pg.evaluate("[!!document.getElementById('calcPausedBar'), [...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, '')).join('|')]")
        check(not c2[0] and '=6' in c2[1], 'Calculate: the sheet is worked out again', c2)
        await b.close()
        if errs: print('FAIL script errors:', errs[:3]); bad += 1
        print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
        sys.exit(1 if bad else 0)
if __name__ == "__main__": asyncio.run(main())
