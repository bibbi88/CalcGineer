# The error message under a formula ("p isn't defined yet") pops up on hover. The pointer must be able to move from
# the formula onto the message and click "Define p above" without the message disappearing on the way, and the
# message must still go away shortly after the pointer leaves both.
# Run: python3 build.py && python3 test_hover.py
import asyncio, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
SHEET = '@40,40 F := p * A_minus =\n@40,300 q := 1'

async def main():
    bad = 0
    def check(ok, what, extra=''):
        nonlocal bad; bad += not ok; print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(PAGE)
        await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        await pg.evaluate("document.getElementById('btnText').click()")
        await pg.fill('#srcArea', SHEET); await pg.click('#srcApply'); await pg.wait_for_timeout(600)
        await pg.mouse.click(1300, 850); await pg.wait_for_timeout(200)   # nothing selected
        reg = pg.locator('.region.error').first
        msg = reg.locator('.err-msg')
        vis = lambda: msg.evaluate("e => getComputedStyle(e).visibility")
        check(await vis() == 'hidden', 'message hidden at first')
        rb = await reg.bounding_box()
        await pg.mouse.move(rb['x'] + 20, rb['y'] + rb['height'] / 2); await pg.wait_for_timeout(250)
        check(await vis() == 'visible', 'message shown on hover')
        bb = await reg.locator('.err-def').bounding_box()
        # slowly, in small steps, from the formula to the button (through the gap under the formula)
        await pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=40)
        await pg.wait_for_timeout(100)
        check(await vis() == 'visible', 'message still shown after moving onto it')
        await pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
        added = await pg.evaluate("[...document.querySelectorAll('.region')].some(r => r.classList.contains('editing'))")
        check(added, 'clicking "Define p above" starts a new line to type')
        await pg.keyboard.press('Escape'); await pg.mouse.click(700, 820); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)   # nothing selected (a selected line shows its own message)
        # a straight jump across the gap: the message waits a moment, then goes once the pointer is elsewhere
        # the line added above (its own message would cover the first one's at tight line spacing)
        reg2 = pg.locator('.region.error').last; msg = reg2.locator('.err-msg'); vis = lambda: msg.evaluate("e => getComputedStyle(e).visibility")
        if await reg2.count():
            rb = await reg2.bounding_box()
            await pg.mouse.move(rb['x'] + 20, rb['y'] + rb['height'] / 2); await pg.wait_for_timeout(250)
            await pg.mouse.move(1300, 700); await pg.wait_for_timeout(150)
            check(await vis() == 'visible', 'message lingers briefly after the pointer leaves')
            await pg.wait_for_timeout(500)
            check(await vis() == 'hidden', 'message hidden again shortly after')
        check(not errs, 'no script errors', str(errs[:3]))
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
