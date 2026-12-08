# The workspace doesn't jump sideways while a formula is typed near the right edge (zoomed in); the user's own
# scrolling (wheel, shift+wheel, scrollbar drag, zoom) still works while editing; a growing formula is followed
import asyncio
from playwright.async_api import async_playwright
fails = []
def check(ok, what, got=''):
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '  → ' + str(got))); (None if ok else fails.append(what))
SL = "document.getElementById('main').scrollLeft"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        await pg.goto('file:///home/claude/proj/kit/dist/calcgineer.html'); await pg.wait_for_function("window.__cgStarted === true")
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', '@40,40 a := 1'); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        for _ in range(8):
            if (await pg.evaluate("document.getElementById('zoomLbl').textContent")).startswith('200'): break
            await pg.evaluate("document.getElementById('izIn').click()"); await pg.wait_for_timeout(100)
        z = await pg.evaluate("document.getElementById('zoomLbl').textContent"); check(z.startswith('200'), 'zoomed to 200 %', z)
        for typeset in (True, False):
            if not typeset:
                from test_typeset import set_editor
                await set_editor(pg, 'text')
            await pg.evaluate("(() => { const m = document.getElementById('main'); m.scrollLeft = m.scrollWidth; m.scrollTop = 0; })()"); await pg.wait_for_timeout(300)
            mr = await pg.evaluate("(() => { const r = document.getElementById('main').getBoundingClientRect(), s = document.querySelector('.sheet').getBoundingClientRect(); return [r.left, Math.min(r.right, s.right), r.top] })()")
            sl0 = await pg.evaluate(SL)
            await pg.mouse.click(mr[1] - 250, mr[2] + 250 + (0 if typeset else 250)); await pg.wait_for_timeout(300)
            seq = list('h1:sqrtr') if typeset else list('h1 := sqrt(r)')
            seen = set()
            for k in seq:
                await pg.keyboard.type(k); await pg.wait_for_timeout(110); seen.add(await pg.evaluate(SL))
            await pg.wait_for_timeout(1200); seen.add(await pg.evaluate(SL))
            ed = 'typeset' if typeset else 'text'
            msg = await pg.evaluate("(document.querySelector('.region.editing .err-msg') || {}).textContent || ''")
            check('isn’t defined' in msg, ed + ': the error shows', msg[:60])
            check(seen == {sl0}, ed + ': no sideways jump while the error appears', (sl0, sorted(seen)))
            inview = await pg.evaluate("(() => { const e = document.querySelector('.region.editing'); const m = document.getElementById('main').getBoundingClientRect(); const r = e.getBoundingClientRect(); return r.left >= m.left && r.left < m.right - 40 })()")
            check(inview, ed + ': the formula stays in view')
            if typeset:
                await pg.keyboard.press('ArrowLeft'); await pg.keyboard.type('_1')
            else:
                await pg.keyboard.press('ArrowLeft'); await pg.keyboard.type('_1')
            await pg.wait_for_timeout(900)
            check(await pg.evaluate(SL) == sl0, ed + ': adding _1 doesn’t jump either', await pg.evaluate(SL))
            # the user's own scrolling while editing
            await pg.mouse.move(mr[0] + 60, mr[2] + 560)
            await pg.mouse.wheel(-300, 0); await pg.wait_for_timeout(500)
            s1 = await pg.evaluate(SL); check(s1 < sl0, ed + ': sideways wheel still scrolls while editing', (sl0, s1))
            await pg.keyboard.down('Shift'); await pg.mouse.wheel(0, 300); await pg.keyboard.up('Shift'); await pg.wait_for_timeout(500)
            s2 = await pg.evaluate(SL); check(s2 != s1, ed + ': shift+wheel still scrolls while editing', (s1, s2))
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # scrollbar drag (pointer held down on #main) and zoom while editing
        await pg.evaluate("(() => { const m = document.getElementById('main'); m.scrollLeft = 0; })()"); await pg.wait_for_timeout(200)
        await pg.mouse.click(700, 400); await pg.wait_for_timeout(200); await pg.keyboard.type('q := 1'); await pg.wait_for_timeout(300)
        mr = await pg.evaluate("(() => { const m = document.getElementById('main'); const r = m.getBoundingClientRect(); return [r.left, r.bottom, m.offsetHeight - m.clientHeight] })()")
        await pg.mouse.move(mr[0] + 30, mr[1] - max(2, mr[2] / 2)); await pg.mouse.down(); await pg.mouse.move(mr[0] + 330, mr[1] - max(2, mr[2] / 2), steps=6); await pg.mouse.up(); await pg.wait_for_timeout(300)
        check(await pg.evaluate(SL) > 0 or mr[2] == 0, 'scrollbar drag still scrolls while editing', (await pg.evaluate(SL), mr))
        before = await pg.evaluate("document.getElementById('zoomLbl').textContent")
        await pg.evaluate("document.getElementById('izOut').click()"); await pg.wait_for_timeout(300)
        check(await pg.evaluate("document.getElementById('zoomLbl').textContent") != before, 'the zoom buttons still work while editing')
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # a formula growing past the right edge is followed
        from test_typeset import set_editor
        await set_editor(pg, 'typeset')
        await pg.evaluate("(() => { const m = document.getElementById('main'); m.scrollLeft = 0; })()"); await pg.wait_for_timeout(200)
        mr = await pg.evaluate("(() => { const r = document.getElementById('main').getBoundingClientRect(); return [r.left, r.right, r.top] })()")
        await pg.mouse.click(mr[1] - 300, mr[2] + 120); await pg.wait_for_timeout(300)
        await pg.keyboard.type('L:' + '+'.join('1' * 40), delay=15); await pg.wait_for_timeout(600)
        caret = await pg.evaluate("(() => { const mf = document.querySelector('.region.editing math-field'); const c = mf.shadowRoot.querySelector('.ML__caret'); const m = document.getElementById('main').getBoundingClientRect(); const r = c.getBoundingClientRect(); return [r.left, m.left, m.right] })()")
        check(caret[1] <= caret[0] <= caret[2], 'a formula growing past the edge keeps the caret in view', caret)
        check(not errs, 'no script errors', errs)
        await b.close()
    print('ALL PASSED' if not fails else 'FAILED: %d' % len(fails))
asyncio.run(main())
