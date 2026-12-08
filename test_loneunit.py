# A unit name standing alone in a formula (F/A with no variable A) is marked, with Keep the unit ($A, for good) and
# Define A above; units after a number, $A, variables and integral variables are not marked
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
        async def src(t=None):
            await pg.evaluate("document.getElementById('btnText').click()")
            if t is not None: await pg.fill('#srcArea', t)
            v = await pg.evaluate("document.getElementById('srcArea').value"); await pg.click('#srcApply'); await pg.wait_for_timeout(500); return v
        tags = "[...document.querySelectorAll('.region')].map(r => r.querySelector('.lone-tag') ? r.querySelector('.lone-tag').textContent : '')"
        await src('@100,40 F := 98 N\n@100,80 sigma := F/A ?=\n@100,120 x := 5*kg\n@100,160 y := 50/s\n@100,200 w := 9.807 m/s^2\n@100,240 k := 1 h 20 min\n@100,280 v := integral(t^2, t, 0, 1)\n@100,320 q := F/(2 m*A)')
        t = await pg.evaluate(tags)
        check(t[1] == 'A = unit?', 'σ := F/A with no A: marked', t)
        check(not any(t[2:]), 'units after a number, h 20 min, integral(…, t, …): not marked', t)
        check(await pg.evaluate("/ampere/.test(document.querySelectorAll('.region')[1].querySelector('.lone-hint').textContent)"), 'the hint names the unit: ampere')
        await pg.evaluate("document.querySelectorAll('.region')[1].querySelector('.lone-hint .err-fix').click()"); await pg.wait_for_timeout(500)
        s = await src(); check('sigma := F/$A ?=' in s, 'Keep the unit writes $A', s)
        check(not (await pg.evaluate(tags))[1], 'then it is no longer marked')
        await src(s.replace('@105,40 F := 98 N', '@105,40 F := 98 N\n@105,60 A := 10 mm^2'))
        t = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ' '))")
        check(any('98 N / A' in x.replace('𝑁', 'N').replace('𝐴', 'A') or 'N/A' in x.replace(' ', '').replace('𝑁', 'N').replace('𝐴', 'A') for x in t), 'a kept unit stays the unit when A := 10 mm² comes above', t)
        await src('@100,40 F := 98 N\n@100,80 sigma := F/A ?=')
        await pg.evaluate("document.querySelectorAll('.region')[1].querySelector('.lone-hint .err-def:not(.err-fix)').click()"); await pg.wait_for_timeout(500)
        s = await src(); check('A := ' in s, 'Define A above adds A := above', s)
        check(not errs, 'no script errors', errs)
        await b.close()
    print('ALL PASSED' if not fails else 'FAILED: %d' % len(fails))
asyncio.run(main())
