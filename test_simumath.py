# The SimuMath module in the page: Add → SimuMath, results on the sheet (functions, vectors, table) with units against
# exact solutions, errors, and the editor (adding, connecting, moving, undo). The solvers: node test_simumath_engine.js
# Run: python3 build.py && python3 test_simumath.py [folder for screenshots]
import asyncio, os, json, math, sys, unicodedata
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
MOD = os.path.join(HERE, 'dist', 'calcgineer-simumath.cgmod')
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
B = lambda id, t, x, y, **p: {'id': id, 't': t, 'x': x, 'y': y, 'p': p}
def W(s): return [{'a': a, 'b': b.split('.')[0], 'i': int((b.split('.') + ['0'])[1])} for a, b in (w.split('>') for w in s.split())]
def msd(names, **o):
    bl = [B('b1', 'const', 20, 60, v='F_0'), B('b2', 'sum', 130, 49, s='+--'), B('b3', 'gain', 230, 60, k='1/m_1'), B('b4', 'int', 380, 60), B('b5', 'int', 480, 60),
          B('b6', 'gain', 330, 140, k='c_1'), B('b7', 'gain', 450, 200, k='k_1'), B('b8', 'out', 600, 66, v=names[0]), B('b9', 'out', 600, 120, v=names[1]), B('b10', 'out', 600, 160, v=names[2], w='max')]
    return dict({'title': 'T', 'T': 'T_s', 'solver': 'rk45', 'out': 'fun', 'blocks': bl, 'wires': W('b1>b2 b2>b3 b3>b4 b4>b5 b4>b6 b5>b7 b6>b2.1 b7>b2.2 b5>b8 b4>b9 b5>b10')}, **o)
mod = lambda d: '!module simumath 680 ' + json.dumps(d)
fu = {'title': 'u', 'T': '30 s', 'out': 'fun', 'solver': 'rk45', 'blocks': [B('b1', 'const', 0, 0, v='80 kg * g_1'), B('b2', 'sum', 100, 0, s='+-'), B('b3', 'gain', 200, 0, k='1/(80 kg)'), B('b4', 'int', 300, 0), B('b5', 'fu', 300, 90, f='k_d * u^2'), B('b6', 'out', 400, 0, v='v_f'), B('b7', 'ft', 0, 200, f='3 m/s^2 * t'), B('b8', 'out', 200, 200, v='w_f')],
      'wires': W('b1>b2 b2>b3 b3>b4 b4>b5 b5>b2.1 b4>b6 b7>b8')}
plain = {'title': 'p', 'T': '5', 'out': 'tab', 'tab': 'res', 'N': '100', 'solver': 'rk4', 'h': '0.01', 'blocks': [B('b1', 'const', 0, 0, v='1'), B('b2', 'lag', 100, 0, K='3', T='2', y0='0'), B('b3', 'out', 200, 0, v='y_p')], 'wires': W('b1>b2 b2>b3')}
wrong = msd(['a_1', 'a_2', 'a_3']); wrong['blocks'][6]['p']['k'] = '50 N'
miss = msd(['e_1', 'e_2', 'e_3']); miss['blocks'][6]['p']['k'] = 'nothere'
SHEET = ['@40,20 F_0 := 10 N', '@200,20 m_1 := 2 kg', '@340,20 c_1 := 4 N*s/m', '@500,20 k_1 := 50 N/m', '@40,50 T_s := 6 s', '@200,50 g_1 := 9.81 m/s^2', '@400,50 k_d := 0.25 kg/m',
         '@40,90 ' + mod(msd(['x', 'v', 'x_max'])), '@40,500 x(0.5 s) = mm', '@240,500 v(500 ms) = m/s', '@440,500 x_max = mm', '@40,540 x(7 s) =',
         '@40,600 ' + mod(msd(['X', 'V', 'X_m'], out='vec', tn='t_1', N='200')), '@40,1000 rows(X) =', '@240,1000 t_1[200] =', '@440,1000 X[50] = mm', '@40,1040 max(X) = mm',
         '@40,1100 ' + mod(plain), '@40,1300 res[100, "y_p"] =', '@340,1300 interp(res, "t", 2, "y_p") =',
         '@40,1400 ' + mod(fu), '@40,1800 v_f(30 s) = m/s', '@340,1800 w_f(2 s) = m/s',
         '@40,1900 ' + mod(wrong), '@40,2300 ' + mod(miss)]
w0, z = 5.0, 0.2; wd = w0 * math.sqrt(1 - z * z)
ex = lambda t: 0.2 * (1 - math.exp(-z * w0 * t) * (math.cos(wd * t) + z * w0 / wd * math.sin(wd * t)))
vx = lambda t: 0.2 * math.exp(-z * w0 * t) * (w0 * w0 / wd) * math.sin(wd * t)
xm = 0.2 * (1 + math.exp(-math.pi * z / math.sqrt(1 - z * z))) * 1000
vf = math.sqrt(80 * 9.81 / 0.25) * math.tanh(30 * math.sqrt(9.81 * 0.25 / 80))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 900}, device_scale_factor=2 if SHOTS else 1); pg.set_default_timeout(10000)
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        async def shot(n):
            if SHOTS: await pg.screenshot(path=os.path.join(SHOTS, 'simu_%s.png' % n))
        await pg.goto(PAGE); await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        async with pg.expect_file_chooser() as fc: await pg.evaluate("document.getElementById('setModLoad').click()")
        await (await fc.value).set_files(MOD); await pg.wait_for_function("document.getElementById('dlgModTrust').open"); await pg.click('#mtOk'); await pg.wait_for_timeout(600)
        async def source(t):
            await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', t); await pg.click('#srcApply'); await pg.wait_for_timeout(1200)
        async def src():
            await pg.evaluate("document.getElementById('btnText').click()"); t = await pg.input_value('#srcArea'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150); return t
        async def model():
            for l in (await src()).split('\n'):
                if '!module simumath' in l: return json.loads(l[l.index('{'):])
        await source('\n'.join(SHEET))
        got = await pg.evaluate("[...document.querySelectorAll('.region:not(.mod-r)')].map(e => e.innerText.replace(/\\s+/g, ''))")
        got = [unicodedata.normalize('NFKC', g) for g in got]
        mods = await pg.evaluate("[...document.querySelectorAll('.region.mod-r')].map(e => e.innerText)")
        if os.environ.get('SHOW'): print('\n'.join(got)); print('\n----\n'.join(mods))
        val = lambda i: got[7 + i]
        num = lambda s: float(s.split('=')[-1].replace('−', '-').replace('⋅10', 'e').rstrip('abcdefghijklmnopqrstuvwxyz/⠿') or 'nan')
        def near(i, want, what, tol=2e-3):
            try: ok = abs(num(val(i)) - want) <= tol * max(1, abs(want))
            except ValueError: ok = False
            check(ok, what, val(i) + ' wanted ' + str(want))
        near(0, ex(0.5) * 1000, 'x(0.5 s) in mm, as the exact solution'); near(1, vx(0.5), 'v(500 ms) in m/s'); near(2, xm, 'the largest value, as one number')
        check('runs from 0 to' in ''.join(await pg.evaluate("[...document.querySelectorAll('.region')].map(e => e.textContent)")), 'x(7 s) after the end says how far the simulation runs', val(3))
        near(4, 201, 'vectors: 200 steps, 201 rows'); near(5, 6, 't_1[200] = 6 s'); near(6, ex(1.5) * 1000, 'X[50] is at 1.5 s'); near(7, xm, 'max(X)', 1e-3 * 3)
        near(8, 3 * (1 - math.exp(-2.5)), 'a table: its last row, plain numbers'); near(9, 3 * (1 - math.exp(-1)), 'interp in the table')
        near(10, vf, 'a formula block with units: falling with drag'); near(11, 6, 'a function of time with units')
        check('units don’t fit' in mods[4], 'a spring rate in N: the units don’t fit together', mods[4][-200:])
        check('nothere' in mods[5], 'an unknown name is reported', mods[5][:200])

        # Add → SimuMath, and a graph of its result
        await source(''); await pg.mouse.click(420, 200); await pg.wait_for_timeout(300)
        await pg.locator('.add-btn', has_text='SimuMath').click(); await pg.wait_for_timeout(900)
        check(await pg.evaluate("document.querySelectorAll('.region.mod-r .sm-b').length") == 9, 'Add → SimuMath: a model to start from, drawn on the sheet'); await shot('sheet')
        await pg.dblclick('.region.mod-r .sm-svg'); await pg.wait_for_selector('.sm-dlg[open]'); await pg.wait_for_timeout(700)
        check('Simulated 6 s' in await pg.inner_text('.sm-stat'), 'a double click opens the editor, and it is simulated'); await shot('editor')
        # point at a line
        bx = await pg.evaluate("(() => { const r = document.querySelector('.sm-cv [data-w=\"2\"] .sm-wh').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
        await pg.mouse.move(*bx); await pg.wait_for_timeout(200)
        check('m/s²' in await pg.evaluate("(document.querySelector('.sm-probe') || {}).innerText || ''"), 'pointing at a line shows its signal and unit', await pg.evaluate("(document.querySelector('.sm-probe') || {}).innerText")); await shot('probe')

        # build a model by hand: const → integrate → to the sheet
        await pg.select_option('.sm-ex', str(5)); await pg.wait_for_timeout(500)
        cv = await pg.locator('.sm-cv').bounding_box(); X = lambda x: cv['x'] + x; Y = lambda y: cv['y'] + y
        async def dragto(sel, x, y):
            await pg.locator(sel).scroll_into_view_if_needed(); r = await pg.locator(sel).bounding_box(); await pg.mouse.move(r['x'] + 30, r['y'] + 10); await pg.mouse.down(); await pg.mouse.move(X(x) - 40, Y(y) - 20, steps=4); await pg.mouse.move(X(x), Y(y), steps=3); await pg.mouse.up(); await pg.wait_for_timeout(150)
        port = lambda q: pg.evaluate("q => { const r = document.querySelector('.sm-cv ' + q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", q)
        async def wire(a, c):
            p0 = await port(a); await pg.mouse.move(*p0); await pg.mouse.down(); p1 = await port(c) if isinstance(c, str) else c; await pg.mouse.move((p0[0] + p1[0]) / 2, p1[1], steps=4); await pg.mouse.move(*p1, steps=3); await pg.mouse.up(); await pg.wait_for_timeout(200)
        await dragto('.sm-tree [data-add="const"]', 150, 200); await dragto('.sm-tree [data-add="int"]', 350, 200)
        check(await pg.locator('.sm-cv .sm-b').count() == 2, 'blocks dragged from the library')
        await wire('[data-b="b1"] [data-po]', '[data-b="b2"] [data-pi="0"]')
        check(await pg.locator('.sm-cv .sm-w').count() == 1, 'dragged from an output to an input: connected')
        await wire('[data-b="b2"] [data-po]', (X(520), Y(200))); check(await pg.locator('.sm-quick').count() == 1, 'let go on an empty place: a search for the next block'); await shot('quick')
        await pg.keyboard.type('to the'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
        check(await pg.locator('.sm-cv .sm-b').count() == 3 and await pg.locator('.sm-cv .sm-w').count() == 2, 'To the sheet added and connected')
        r = await port('[data-b="b1"] .sm-bx'); await pg.mouse.click(*r); await pg.wait_for_timeout(150); await pg.fill('.sm-side [data-p="v"]', '3 m/s'); await pg.wait_for_timeout(700)
        await pg.mouse.click(*(await port('[data-b="b2"] .sm-bx'))); await pg.wait_for_timeout(300)
        t = await pg.inner_text('.sm-side'); check('Signal [m]' in t and '30 m' in t, 'the integral of 3 m/s over 10 s: 30 m', t[-200:]); await shot('block')
        await pg.keyboard.press('Delete'); await pg.wait_for_timeout(500); n1 = await pg.locator('.sm-cv .sm-b').count(); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(500)
        check(n1 == 2 and await pg.locator('.sm-cv .sm-b').count() == 3 and await pg.locator('.sm-cv .sm-w').count() == 2, 'Delete, and undo brings the block and its lines back')
        await pg.keyboard.press('Control+a'); await pg.keyboard.press('Control+d'); await pg.wait_for_timeout(500); check(await pg.locator('.sm-cv .sm-b').count() == 6 and await pg.locator('.sm-cv .sm-w').count() == 4, 'Ctrl+D copies the blocks with their lines')
        check('Two results' in await pg.inner_text('.sm-stat'), 'two results with the same name are noted'); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(500)
        await pg.click('[data-do="close"]'); await pg.wait_for_timeout(700)
        m = await model(); check(await pg.locator('.sm-dlg').count() == 0 and len(m['blocks']) == 3 and m['blocks'][0]['p']['v'] == '3 m/s', 'Done: the model is on the sheet', json.dumps(m))
        await pg.evaluate("document.getElementById('btnUndo').click()"); await pg.wait_for_timeout(500); m = await model(); check(len(m['blocks']) == 9, 'one undo on the sheet takes back the whole visit to the editor', json.dumps(m)[:200])
        await pg.evaluate("document.getElementById('btnRedo').click()"); await pg.wait_for_timeout(500)
        # every example runs without warnings
        await pg.click('.sm-open'); await pg.wait_for_timeout(500)
        for i in range(5):
            await pg.select_option('.sm-ex', str(i)); await pg.wait_for_timeout(500); c = await pg.evaluate("document.querySelector('.sm-stat').className"); check(c == 'sm-stat', 'example %d runs without warnings' % (i + 1), await pg.inner_text('.sm-stat')); await shot('ex%d' % (i + 1))
        await pg.select_option('.sm-ex', '5'); await pg.wait_for_timeout(300); await pg.click('[data-do="close"]'); await pg.wait_for_timeout(400)
        check('empty model' in await pg.inner_text('.region.mod-r'), 'an empty model says so')
        check(not errs, 'no script errors', errs[:3])
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad); sys.exit(1 if bad else 0)
asyncio.run(main())
