# Text regions with " in both editors, the Text name, the editing colour, and suggestions that open by themselves.
import re
# python3 test_text.py
import asyncio, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import test_typeset as T
import test_robust as R
OUT = os.path.join(HERE, 'test-out'); os.makedirs(OUT, exist_ok=True)
bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '   got: ' + repr(got)))
    if not ok: bad += 1

CASES = ['This is a "TEXT" field, ok', '"Quoted" at the start', 'Ends with a quote "', 'a := 5 is "not" math']
LIST = "(() => { const u = [...document.querySelectorAll('.usug')].find(x => !x.hidden); return u ? u.innerText.replace(/\\n/g, ' | ') : ''; })()"

async def fresh(pg, text=''):
    await T.sheet(pg, text or '@40,40 "x')
    if not text: await pg.evaluate("document.getElementById('btnNew').click()")
    await pg.wait_for_timeout(300)

async def main():
    async with async_playwright() as p:
        errs = []
        b, ctx = await R.context(p)
        # the startup screen: there at the first paint, with the version; gone once the sheet is ready
        b2, c2 = await R.context(p, splash_wait=True)
        sp = await c2.new_page()
        import time; t0 = time.time()
        await sp.goto(T.PAGE, wait_until='domcontentloaded')
        first = await sp.evaluate("(() => { const s = document.getElementById('cgSplash'); return s ? s.innerText.replace(/\\n/g, ' ') : null; })()")
        check(first and re.search(r'Version \d+\.\d+\.\d+', first) and 'CalcGineer' in first.replace('\n', ''), 'startup screen shows the logo and version at once', first)
        await sp.wait_for_function("window.__cgStarted === true", timeout=30000)
        await sp.wait_for_function("!document.getElementById('cgSplash')", timeout=10000)
        check(time.time() - t0 >= 1.9, 'startup screen stays at least 2 s, then goes', round(time.time() - t0, 2))
        await b2.close()
        pg = await R.page(ctx, errs)
        for kind in ['typeset', 'text']:
            await T.set_editor(pg, kind)
            for i, txt in enumerate(CASES):
                await T.sheet(pg, '@40,40 a_q := 1')
                await T.type_at(pg, 60, 200, ['"', txt])
                if i == 0:
                    tag = await pg.evaluate("(() => { const r = document.querySelector('.region.editing.note-r'); if (!r) return null; const cs = getComputedStyle(r); return [cs.backgroundColor, getComputedStyle(r, '::after').content]; })()")
                    check(tag and tag[1] == '"Text"', kind + ': the text box being typed is tinted and tagged Text', tag)
                    bb = await pg.locator('.region.editing').bounding_box()
                    await pg.screenshot(path=os.path.join(OUT, 'text-' + kind + '.png'), clip={'x': bb['x'] - 40, 'y': bb['y'] - 60, 'width': 600, 'height': bb['height'] + 120})
                shown = await pg.evaluate("(() => { const t = document.querySelector('.region.editing textarea.note-ed'); return t ? t._raw() : null; })()")
                check(shown == txt, kind + ': typing box shows the text without the leading " — ' + txt, shown)
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
                got = await T.texts(pg)
                check(('"' + txt) in got, kind + ': saved as typed — ' + txt, got)
            # the toolbar Text button
            await T.sheet(pg, '@40,40 a_q := 1')
            await pg.mouse.click(400, 500); await pg.wait_for_timeout(200)
            # (since 1.6.55 the Text button places by click: a click on the sheet puts the text there)
            await pg.evaluate("document.getElementById('btnNote').click()"); await pg.wait_for_timeout(200)
            await pg.mouse.click(400, 500); await pg.wait_for_timeout(300)
            await pg.keyboard.type('Say "hi"', delay=30); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            check('"Say "hi"' in await T.texts(pg), kind + ': the Text button starts text, quotes kept', await T.texts(pg))
            # suggestions open by themselves for names on the sheet; Tab takes the first, Enter finishes
            await T.sheet(pg, '@40,40 sigma_max := 5 MPa\n@40,80 sigma_0 := 2 MPa')
            KS = (lambda n, rest: [n, '{ArrowRight}', ':', rest]) if kind == 'typeset' else (lambda n, rest: [n + ' := ' + rest])
            await T.type_at(pg, 60, 200, KS('F_s', '2*sig'))
            lst = await pg.evaluate(LIST)
            check('Variables' in lst and '𝜎' in lst and 'Create' not in lst, kind + ': list shows the sheet’s sigma names by itself', lst)
            await pg.keyboard.press('Tab'); await pg.wait_for_timeout(250)
            await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
            got = await T.texts(pg)
            check(any(l.replace(' ', '').startswith('F_s:=2*sigma_') for l in got), kind + ': Tab takes the first name', got)
            await T.sheet(pg, '@40,40 sigma_max := 5 MPa')
            await T.type_at(pg, 60, 200, KS('G_s', '3*sig') + ['{Enter}'])
            got = await T.texts(pg)
            check(any(l.replace(' ', '') == 'G_s:=3*sig' for l in got), kind + ': Enter alone finishes the line without picking', got)
            await T.sheet(pg, '@40,40 sigma_max := 5 MPa')
            await T.type_at(pg, 60, 200, KS('H_s', '3*qq'))
            lst = await pg.evaluate(LIST)
            check('Create' in lst, kind + ': a new name still offers Create parameter', lst)
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # the word Note is gone from what the user sees
        await T.sheet(pg, '@40,40 "Heading')
        await pg.evaluate("document.querySelector('.region.note-r').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 300, clientY: 200 }))")
        await pg.wait_for_timeout(300)
        menu = await pg.evaluate("[...document.querySelectorAll('.ctx-i, .ctx-h, [role=menu]')].map(m => m.textContent).join(' ')")
        check('Note' not in menu, 'right-click menu says Text, not Note', menu[:200])
        await pg.keyboard.press('Escape')
        # Settings in boxed parts; Margins, header and footer… opens Page setup with only those
        await pg.evaluate("document.getElementById('btnSettings').click()"); await pg.wait_for_timeout(300)
        secs = await pg.evaluate("[...document.querySelectorAll('#dlgSettings .set-sec')].map(s => s.dataset.sec)")
        check(len(secs) >= 9 and 'page' in secs and 'backups' in secs, 'Settings has its parts in boxes', secs)
        # the list at the left goes to a part; a part folds by its heading, which is remembered
        nav = await pg.evaluate("[...document.querySelectorAll('.set-nav [data-go]')].filter(b => b.offsetHeight).map(b => b.dataset.go)")
        seen = await pg.evaluate("[...document.querySelectorAll('#dlgSettings .set-sec')].filter(s => s.offsetHeight).map(s => s.dataset.sec)")
        check(nav == seen, 'the list at the left has the parts there are', (nav, seen))
        MOD = "(() => { const s = document.querySelector('.set-sec[data-sec=modules]'), b = document.querySelector('#dlgSettings .dlg-body'); return { h: Math.round(s.offsetHeight), top: Math.round(s.getBoundingClientRect().top - b.getBoundingClientRect().top), on: document.querySelector('.set-nav .on').dataset.go, shut: s.classList.contains('shut') }; })()"
        await pg.click('.set-nav [data-go="modules"]'); await pg.wait_for_timeout(200); m = await pg.evaluate(MOD)
        check(0 <= m['top'] <= 20 and m['on'] == 'modules', 'choosing Modules in the list goes to it and marks it', m)
        await pg.click('.set-sec[data-sec="modules"] .set-tog'); await pg.wait_for_timeout(100); m2 = await pg.evaluate(MOD)
        check(m2['shut'] and m2['h'] < 60 < m['h'], 'its heading folds it', (m, m2))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1500); await pg.reload(); await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        await pg.evaluate("document.getElementById('btnSettings').click()"); await pg.wait_for_timeout(300)
        check((await pg.evaluate(MOD))['shut'], 'still folded after a restart')
        await pg.click('.set-nav [data-go="modules"]'); await pg.wait_for_timeout(150); check(not (await pg.evaluate(MOD))['shut'], 'choosing it in the list unfolds it')
        await pg.click('.set-nav .set-all'); await pg.wait_for_timeout(100); a = await pg.evaluate("document.querySelectorAll('#dlgSettings .set-sec:not(.shut)').length - [...document.querySelectorAll('#dlgSettings .set-sec')].filter(s => s.closest('[hidden]')).length")
        check(a == 0, 'Fold all folds every part', a)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.getElementById('btnView').click()"); await pg.wait_for_timeout(150)
        await pg.evaluate("document.getElementById('pgMore').click()"); await pg.wait_for_timeout(300)
        ps = await pg.evaluate("[document.querySelector('#dlgSettings h3').textContent, [...document.querySelectorAll('#dlgSettings .set-sec')].filter(s => s.offsetHeight > 0).map(s => s.dataset.sec)]")
        check(ps == ['Page setup', ['page', 'header-and-footer']], 'Margins, header and footer… opens Page setup with only those', ps)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        check(not errs, 'no page errors', errs)
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)
asyncio.run(main())
