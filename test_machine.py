# The Machine elements module: the trust question when a module is loaded, Add → Standard table, and its tables read
# by name in formulas (threads, bolts, keys, bearings, materials, gear modules).
# Run: python3 build.py && python3 test_machine.py
import asyncio, os, json, unicodedata
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
MOD = os.path.join(HERE, 'dist', 'calcgineer-machine.cgmod')
bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
T = lambda k, y, **kw: '@40,%d !module mtable 560 %s' % (y, json.dumps(dict({'table': k, 'name': '', 'show': 'few'}, **kw)))
LINES = ['A_s := threads["M10", "As"]', 'A_s =', 'threads["M12", "d3"] =', 'F := bolts["8.8", "Re"] * A_s', 'F = kN', 'lookup(keys, "d_max", 32 mm, "b") =', 'lookup(keys, "d_max", 32 mm, "t1") =',
         'bearings["6205", "C"] =', 'lookup(bearings, "C", 20 kN, "type", ">=", "d", 30 mm) =', 'mat["S355J2", "Re"] =', 'mat["EN-GJL-250", "Re"] =', 'lookup(gear_m, "m", 2.3 mm, "m") =', 'threads["M11", "As"] =']
SHEET = [T('threads', 40), T('bolts', 330), T('keys', 620), T('bearings', 910), T('materials', 1200, name='mat'), T('gear_m', 1500)] + ['@40,%d %s' % (1800 + 40 * i, l) for i, l in enumerate(LINES)]
WANT = ['As=58mm2', '=9.853mm', 'F=37.12kN', '=10mm', '=5mm', '=14.8kN', '=6206', '=355MPa', '=2.5mm']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 1000})
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(PAGE); await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        # the question first; Don't load leaves it out
        async with pg.expect_file_chooser() as fc: await pg.evaluate("document.getElementById('setModLoad').click()")
        await (await fc.value).set_files(MOD); await pg.wait_for_function("document.getElementById('dlgModTrust').open")
        t = await pg.evaluate("document.getElementById('dlgModTrust').innerText")
        check('Machine elements' in t and 'someone you trust' in t, 'loading a module asks first, and says what a module can do', t[:200])
        await pg.evaluate("document.getElementById('dlgModTrust').close()"); await pg.wait_for_timeout(300)
        check('mtable' not in await pg.evaluate("window.__cgModKinds()"), 'Don’t load: the module isn’t loaded')
        async with pg.expect_file_chooser() as fc: await pg.evaluate("document.getElementById('setModLoad').click()")
        await (await fc.value).set_files(MOD); await pg.wait_for_function("document.getElementById('dlgModTrust').open"); await pg.click('#mtOk'); await pg.wait_for_timeout(600)
        check('mtable' in await pg.evaluate("window.__cgModKinds()"), 'Load the module: Standard table is a region type')
        await pg.mouse.click(700, 500); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('.add-btn')].find(b => b.textContent.includes('Standard table')).click()"); await pg.wait_for_timeout(800)
        box = await pg.evaluate("document.querySelector('.region.mod-r .mt-box') ? document.querySelector('.region.mod-r .mt-box').innerText : ''")
        check('threads' in box and 'M10' in box and await pg.evaluate("document.getElementById('inTitle').textContent") == 'Standard table', 'Add → Standard table: the thread table, its inspector open', box[:120])
        await pg.select_option('.mod-insp select', 'bearings'); await pg.wait_for_timeout(800)
        box = await pg.evaluate("document.querySelector('.region.mod-r .mt-box').innerText")
        check('bearings' in box and '6205' in box, 'another table chosen in the inspector', box[:120])
        # the tables in formulas
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', '\n'.join(SHEET)); await pg.click('#srcApply'); await pg.wait_for_timeout(2000)
        txt = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate("[...document.querySelectorAll('.region:not(.mod-r)')].map(r => r.innerText)"))).replace(' ', '').replace('\n', '').replace(' ', '').replace('_', '')
        for w in WANT: check(w in txt, 'result ' + w, txt[:700] if w == WANT[0] else '')
        html = (await pg.evaluate("document.body.innerHTML")).replace('&nbsp;', ' ')
        check('That cell of the table is empty' in html, 'an empty cell (grey cast iron has no yield point) says so')
        check('No row of the table starts with “M11”' in html, 'a size that isn’t in the table says so')
        check(not errs, 'no script errors', errs[:3])
        await pg.screenshot(path='/tmp/machine.png', clip={'x': 240, 'y': 60, 'width': 700, 'height': 640})
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
asyncio.run(main())
