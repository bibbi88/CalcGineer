# The Gears module: loading it, Add → Gear pair, its dimensions, forces and warnings against hand calculations.
# Run: python3 build.py && python3 test_gears.py
import asyncio, os, json, math, unicodedata
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
MOD = os.path.join(HERE, 'dist', 'calcgineer-gears.cgmod')
bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
G0 = {'m': '3 mm', 'z1': '20', 'z2': '50', 'alpha': '20 deg', 'b': '30 mm', 'x1': '0', 'x2': '0', 'n1': '1450 rpm', 'P': 'P_in', 'T1': '', 'eta': '0.98', 'res': True, 'suf': ''}
G1 = {'m': '2', 'z1': '12', 'z2': '30', 'alpha': '20', 'x1': '0.5', 'x2': '0', 'T1': '20', 'res': True, 'suf': 'B'}
G2 = {'m': '2', 'z1': '12', 'z2': '30', 'alpha': '20', 'x1': '0', 'x2': '0', 'res': False}
SHEET = ['@40,40 P_in := 5 kW', '@40,90 !module gears 620 ' + json.dumps(G0)] + ['@40,%d %s' % (700 + 40 * k, t) for k, t in enumerate(
    ['i_12 =', 'd_1 = mm', 'd_a2 = mm', 'd_f1 = mm', 'd_b2 = mm', 'a_w = mm', 'epsilon_alpha =', 'n_2 = rpm', 'T_2 = N*m', 'F_t = N', 'F_r = N'])] + \
    ['@40,1200 !module gears 620 ' + json.dumps(G1), '@40,1800 a_wB = mm', '@40,1840 alpha_wB = deg', '@40,1880 F_tB = N', '@40,1960 !module gears 620 ' + json.dumps(G2)]
# hand calculation of the shifted pair
inv = lambda a: math.tan(a) - a
al = math.radians(20); t = inv(al) + 2 * math.tan(al) * 0.5 / 42; aw = al
for _ in range(60): aw -= (inv(aw) - t) / math.tan(aw) ** 2
awB = 2 * 42 / 2 * math.cos(al) / math.cos(aw); dw1 = 2 * awB * 12 / 42
WANT = ['i_12=2.5', 'd_1=60mm', 'd_a2=156mm', 'd_f1=52.5mm', 'd_b2=140.954mm', 'a_w=105mm', 'ε_α=1.656', 'n_2=580rpm', 'T_2=80.675N⋅m', 'F_t=1097.62N', 'F_r=399.501N',
        'a_wB=%.3fmm' % awB, 'α_wB=%.3f∘' % math.degrees(aw), 'F_tB=%.3fN' % (2 * 20 / (dw1 / 1000))]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 1000})
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(PAGE); await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        async with pg.expect_file_chooser() as fc: await pg.evaluate("document.getElementById('setModLoad').click()")
        await (await fc.value).set_files(MOD); await pg.wait_for_function("document.getElementById('dlgModTrust').open"); await pg.click('#mtOk'); await pg.wait_for_timeout(600)
        check('Gears' in await pg.evaluate("document.getElementById('setModList').innerText"), 'Settings → Modules lists Gears')
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        await pg.mouse.click(1000, 900); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('.add-btn')].find(b => b.textContent.includes('Gear pair')).click()"); await pg.wait_for_timeout(900)
        check(await pg.evaluate("!!document.querySelector('.region.mod-r .gr-svg .gr-g1') && document.getElementById('inTitle').textContent === 'Gear pair'"), 'Add → Gear pair: two gears drawn, the inspector open')
        await pg.locator('.mod-insp .gr-in').nth(2).fill('60'); await pg.wait_for_timeout(900)
        check('i = 3' in await pg.evaluate("document.querySelector('.region.mod-r').innerText"), 'z₂ changed in the inspector: the ratio follows (i = 3)')
        await pg.mouse.click(700, 870); await pg.wait_for_timeout(300)
        check(await pg.evaluate("document.getElementById('inTitle').textContent") != 'Gear pair' and not await pg.evaluate("!!document.querySelector('#inBody .mod-insp')"), 'a click on empty sheet: the inspector leaves the gear pair')
        await pg.locator('.region.mod-r').first.click(); await pg.wait_for_timeout(300)
        check(await pg.evaluate("!!document.querySelector('#inBody .mod-insp')"), 'selecting the gear pair shows its inspector again')
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', '\n'.join(SHEET)); await pg.click('#srcApply'); await pg.wait_for_timeout(2500)
        txt = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText)"))).replace(' ', '').replace('\n', '').replace(' ', '')
        for w in WANT: check(w.replace('_', '') in txt, 'result ' + w, txt[txt.find(w.replace('_', '')[:3]):][:40])
        warn = await pg.evaluate("[...document.querySelectorAll('.gr-warn')].map(w => w.innerText)")
        check(len(warn) == 1 and 'undercut' in warn[0], 'z = 12 without profile shift warns of undercut; with x = 0.5 it doesn’t', warn)
        check(await pg.evaluate("document.querySelectorAll('.gr-svg path.gr-g2').length") == 3, 'each pair is drawn')
        check(not errs, 'no script errors', errs[:3])
        await pg.screenshot(path='/tmp/gears.png', clip={'x': 240, 'y': 60, 'width': 760, 'height': 700})
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
asyncio.run(main())
