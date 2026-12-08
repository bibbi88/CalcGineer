# Modules: loading a module file (Settings → Modules), the Beam module's region (Add → Beam), its results on the sheet
# (reactions, M_max, V(x), M(x)) for textbook beams, an error for a beam that isn't held, a file with a beam opened,
# the module kept in the browser (after a reload), and a note when the module isn't loaded.
# Run: python3 build.py && python3 test_modules.py
import asyncio, json, os, sys, tempfile
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
MOD = os.path.join(HERE, 'dist', 'calcgineer-beam.cgmod')
TEXTS = "[...document.querySelectorAll('.region:not(.mod-r)')].map(r => r.innerText.replace(/\\s+/g, ''))"

def beam(L, sup, loads, suf=''):
    return {"L": L, "sup": sup, "loads": loads, "side": "tension", "unit": "kN", "res": True, "suf": suf, "fV": "V", "fM": "M"}
SS = [{"t": "pin", "x": "0", "n": "A"}, {"t": "roller", "x": "L_b", "n": "B"}]
B0 = beam('L_b', SS, [{"t": "P", "x": "2 m", "v": "10 kN", "n": "F"}, {"t": "q", "x": "0", "x2": "L_b", "v": "2 kN/m", "v2": ""}])
B1 = beam('3 m', [{"t": "fixed", "x": "0", "n": "A"}], [{"t": "P", "x": "3 m", "v": "5 kN"}, {"t": "C", "x": "1.5 m", "v": "2 kNm"}], '1')
B2 = beam('8 m', [{"t": "pin", "x": "0", "n": "A"}, {"t": "roller", "x": "4 m", "n": "B"}, {"t": "roller", "x": "8 m", "n": "C"}], [{"t": "q", "x": "0", "x2": "8 m", "v": "10 kN/m", "v2": ""}], '2')
B3 = beam('6 m', [{"t": "pin", "x": "0", "n": "A"}, {"t": "roller", "x": "6 m", "n": "B"}], [{"t": "q", "x": "0", "x2": "6 m", "v": "0", "v2": "3 kN/m"}], '3')
B4 = beam('4 m', [{"t": "roller", "x": "0", "n": "A"}], [{"t": "P", "x": "2 m", "v": "1 kN"}], '4')
SHEET = ['@40,40 L_b := 6 m', '@40,90 !module beam 600 ' + json.dumps(B0),
         '@40,640 R_A = kN', '@40,680 R_B = kN', '@40,720 M_max = kN*m', '@40,760 x_Mmax =', '@40,800 M(1 m) = kN*m', '@40,840 V(4 m) = kN',
         '@40,900 !module beam 600 ' + json.dumps(B1), '@40,1420 R_A1 = kN', '@40,1460 M_A1 = kN*m',
         '@40,1520 !module beam 600 ' + json.dumps(B2), '@40,2040 R_A2 = kN', '@40,2080 R_B2 = kN', '@40,2120 M_max2 = kN*m',
         '@40,2180 !module beam 600 ' + json.dumps(B3), '@40,2700 R_A3 = kN', '@40,2740 M_max3 = kN*m', '@40,2780 x_Mmax3 =',
         '@40,2840 !module beam 600 ' + json.dumps(B4)]
WANT = ['R_A=12.667kN', 'R_B=9.333kN', 'M_max=21.333kN⋅m', 'x_Mmax=2m', 'M(1m)=11.667kN⋅m', 'V(4m)=−5.333kN',
        'R_A1=5kN', 'M_A1=−17kN⋅m', 'R_A2=15kN', 'R_B2=50kN', 'M_max2=−20kN⋅m', 'R_A3=3kN', 'M_max3=6.928kN⋅m', 'x_Mmax3=3.464m']
bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
plain = lambda s: s.replace('⠿', '').replace('𝑅', 'R').replace('𝑀', 'M').replace('𝑥', 'x').replace('𝑉', 'V').replace('𝐿', 'L').replace('𝑏', 'b')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1440, 'height': 1000})
        pg = await ctx.new_page()
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(PAGE); await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        # load the module
        async with pg.expect_file_chooser() as fc:
            await pg.evaluate("document.getElementById('setModLoad').click()")
        await (await fc.value).set_files(MOD); await pg.wait_for_function("document.getElementById('dlgModTrust').open"); await pg.click('#mtOk'); await pg.wait_for_timeout(600)
        check('Beam diagrams' in await pg.evaluate("document.getElementById('setModList').innerText"), 'Settings → Modules lists Beam diagrams')
        check('beam' in await pg.evaluate("window.__cgModKinds()"), 'the module adds the Beam region type')
        # Add → Beam
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        await pg.mouse.click(1000, 900); await pg.wait_for_timeout(300)
        check('Beam' in await pg.evaluate("[...document.querySelectorAll('.add-btn b')].map(x => x.textContent)"), 'the inspector’s Add list has Beam')
        await pg.evaluate("[...document.querySelectorAll('.add-btn')].find(b => b.textContent.includes('Beam')).click()"); await pg.wait_for_timeout(900)
        check(await pg.evaluate("!!document.querySelector('.region.mod-r .bm-svg') && document.getElementById('inTitle').textContent === 'Beam'"), 'Add → Beam: a beam with its diagrams, its inspector open')
        # editing in the inspector changes the beam
        inp = pg.locator('.mod-insp .bm-in').first
        await inp.fill('8 m'); await pg.wait_for_timeout(900)
        check('L = 8' in await pg.evaluate("document.querySelector('.region.mod-r').innerText"), 'changing the length in the inspector redraws the beam')
        # textbook beams and their results
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', '\n'.join(SHEET)); await pg.click('#srcApply'); await pg.wait_for_timeout(1500)
        got = [plain(t) for t in await pg.evaluate(TEXTS)]
        for w in WANT: check(any(w.replace('_', '') in g for g in got), 'result ' + w, got)
        b4 = await pg.evaluate("document.querySelectorAll('.region.mod-r')[4].innerText")
        check('isn’t held in place' in b4 and b4.count('isn’t held') == 1, 'a beam that isn’t held: one clear message', b4)
        # the module stays in the browser: after a reload the beams are drawn again
        await pg.wait_for_timeout(800)
        await pg.reload(); await pg.wait_for_function("window.__cgStarted === true", timeout=20000); await pg.wait_for_timeout(1500)
        check(await pg.evaluate("document.querySelectorAll('.region.mod-r .bm-svg').length") == 4, 'after a reload the module is loaded again and the beams drawn')
        got = [plain(t) for t in await pg.evaluate(TEXTS)]
        check(any('RA=12.667kN' in g for g in got), 'and the results are there', got[:3])
        # a file with a beam opens
        doc = {"app": "CalcGineer", "version": 1, "regions": [{"text": "L_b := 5 m", "x": 40, "y": 40}, {"mod": "beam", "modName": "Beam", "data": beam('L_b', SS, [{"t": "P", "x": "2.5 m", "v": "10 kN"}]), "w": 560, "x": 40, "y": 90}, {"text": "R_B = kN", "x": 40, "y": 640}]}
        fn = os.path.join(tempfile.gettempdir(), 'beam-test.cgcl'); open(fn, 'w').write(json.dumps(doc))
        await pg.set_input_files('#openFile', fn); await pg.wait_for_timeout(1500)
        got = [plain(t) for t in await pg.evaluate(TEXTS)]
        check(any('RB=5kN' in g for g in got), 'a .cgcl file with a beam opens and works', got)
        # the module turned off: a note says which module the region needs
        await pg.evaluate("document.querySelector('[data-mod-on=\"beam\"]').click()"); await pg.wait_for_timeout(800)
        note = await pg.evaluate("document.querySelector('.region.mod-r').innerText")
        check('needs the module' in note, 'without the module: the region says which module it needs', note)
        await pg.evaluate("document.querySelector('[data-mod-on=\"beam\"]').click()"); await pg.wait_for_timeout(800)
        check(await pg.evaluate("!!document.querySelector('.region.mod-r .bm-svg')"), 'turned on again: drawn again')
        check(not errs, 'no script errors', errs[:3])
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
