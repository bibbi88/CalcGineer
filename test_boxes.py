# Empty boxes survive leaving the editor and coming back (they are kept as □ in the text); range words are never
# offered as new names; the step/with words show a menu arrow
import asyncio
from playwright.async_api import async_playwright
fails = []
def check(ok, what, got=''):
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '  → ' + str(got))); (None if ok else fails.append(what))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        await pg.goto('file:///home/claude/proj/kit/dist/calcgineer.html'); await pg.wait_for_function("window.__cgStarted === true")
        MV = "(() => { const mf = document.querySelector('.region.editing math-field'); return mf ? mf.value : '' })()"
        async def keys(ks):
            for k in ks:
                await (pg.keyboard.press(k) if len(k) > 1 else pg.keyboard.type(k)); await pg.wait_for_timeout(90)
            await pg.wait_for_timeout(300)
        async def src():
            await pg.evaluate("document.getElementById('btnText').click()"); s = await pg.evaluate("document.getElementById('srcArea').value")
            await pg.click('#srcApply'); await pg.wait_for_timeout(400); return s
        cases = [('y:range', ['5', 'Tab', '1', '0', 'Tab'], 'y := 5 to 10 step □', '\\cgstep\\placeholder{}'),
                 ('y:range', ['5', 'Tab', '1', '0', 'Control+ArrowDown', 'ArrowDown', 'Enter'], 'y := 5 to 10 in □', '\\cgwith\\placeholder{}\\cgvalues'),
                 ('z:3/', [], 'z := 3/□', '\\frac{3}{\\placeholder{}}'),
                 ('w:2^', [], 'w := 2^(□)', '^{\\placeholder{}}')]
        for first, more, want, tex in cases:
            await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
            await pg.mouse.click(700, 300); await pg.wait_for_timeout(300)
            await keys(list(first) + more)
            if first == 'y:range' and not more[-1] == 'Enter':
                check(await pg.evaluate("document.querySelector('.usug').hidden"), 'no name suggestion right after the step word')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
            s = await src()
            check(want in s, 'empty box kept in the text: ' + want, s)
            bb = await pg.locator('.region').first.bounding_box(); await pg.mouse.click(bb['x'] + 20, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(700)
            v = await pg.evaluate(MV)
            check(tex in v, 'back in the editor with its box: ' + tex, v)
            msg = await pg.evaluate("(document.querySelector('.region .err-msg') || {}).textContent || ''")
            check('Fill in' in msg, 'the line says to fill in the box', msg)
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        arrow = await pg.evaluate("(() => { const mf = document.createElement('math-field'); return /blacktriangledown/.test(CGTex.macros.cgstep.def) && /blacktriangledown/.test(CGTex.macros.cgwith.def) && !/blacktriangledown/.test(CGTex.katexWords('\\\\cgstep 1')) })()")
        check(arrow, 'step and with show a menu arrow in the editor only')
        check(not errs, 'no script errors', errs)
        await b.close()
    print('ALL PASSED' if not fails else 'FAILED: %d' % len(fails))
asyncio.run(main())
