"""Units chosen by themselves, ?= in the shown units, Preferred units of a sheet, and names in the suggestion list."""
import asyncio, sys, os, unicodedata
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import test_typeset as T

PAGE = 'file://' + os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dist', 'calcgineer.html')
bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok or got is None else '   got: %r' % (got,)))
    if not ok: bad += 1

R = "[...document.querySelectorAll('.region .render')].map(e => e.innerText.replace(/\\s+/g, ''))"
LIST = "(() => { const u = [...document.querySelectorAll('.usug')].find(x => !x.hidden); return u ? u.innerText.replace(/\\s+/g, ' ') : ''; })()"
SHEET = '\n'.join([
    '@40,40 V_p := 80 cm^3/rev', '@40,80 Δp := 200 bar', '@40,120 η_hm := 0.75', '@40,160 n := 540 rpm',
    '@40,200 M_p := V_p*Δp/η_hm =', '@40,240 Q_pump := V_p*n = L/min', '@40,280 P_hyd := Q_pump*Δp ?=',
    '@40,320 F := 2 kN', '@40,360 s := 30 mm', '@40,400 W := F*s =', '@40,440 E := 5 J ='])

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        errs = []
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("window.__cgSplashMin = 0; localStorage.setItem('calcgineer:termsAccepted','1')")
        await pg.goto(PAGE); await pg.wait_for_function('window.__cgStarted')
        await T.sheet(pg, SHEET); await pg.wait_for_timeout(600)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r[4].endswith('=339.531N⋅m'), 'a displacement per revolution times a pressure: a torque in N·m (not cm³·bar/rev)', r[4])
        check('=43.2L/min⋅200bar=14.4kW' in r[6], '?=: Q_pump in the unit it is shown in (43.2 L/min, not 43200 cm³/min)', r[6])
        check(r[9].endswith('=60N⋅m'), 'a force times a length: N·m (not cal)', r[9])
        check(r[10].endswith('=5J'), 'a value typed as it is keeps its unit', r[10])
        # Preferred units: a section at the bottom of the library, one row per kind of quantity
        ROWS = "[...document.querySelectorAll('#prefSec .pu-row[data-k]')].map(r => [r.querySelector('.pu-k').firstChild.textContent.trim(), r.querySelector('.pu-in').value, r.classList.contains('used')])"
        row = lambda kind: pg.locator('#prefSec .pu-row', has=pg.locator('.pu-k', has_text=kind)).locator('.pu-in')
        await pg.click('#prefSec .pu-tog'); await pg.wait_for_timeout(300)
        rows = await pg.evaluate(ROWS)
        kinds = {r[0]: r for r in rows}
        check('Torque' in kinds and kinds['Torque'][2] and 'Energy' in kinds and kinds['Energy'][2], 'rows for the kinds in the document, Torque apart from Energy, shown as used', rows)
        await row('Torque').fill('J'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r[9].endswith('=60J') and r[4].endswith('=339.531J'), 'Torque = J: the torques in J (item: J preferred, N·m in the calculation)', [r[4], r[9]])
        await T.sheet(pg, SHEET + '\n@40,480 G := 1 N*1 m =')
        await pg.wait_for_timeout(500)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r[11].endswith('=1J'), 'a value written with units (G := 1 N*1 m =) follows Preferred units too', r[11])
        await T.sheet(pg, SHEET); await pg.wait_for_timeout(400)
        check(r[10].endswith('=5J'), 'a typed value stays as typed', r[10])
        await row('Torque').fill('kN*m'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r[4].endswith('=0.34kN⋅m') and r[9].endswith('=0.06kN⋅m'), 'Torque = kN*m', [r[4], r[9]])
        await row('Pressure').fill('blah'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("document.querySelector('#prefSec .pu-in.bad') !== null"), 'a word that isn\'t a unit of that kind is refused')
        await pg.keyboard.press('Escape')
        # a kind the document doesn't have: grey, and a change there is the default for every document
        await pg.fill('#prefSec .pu-add', 'g'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        rows = {x[0]: x for x in await pg.evaluate(ROWS)}
        check(rows.get('Mass', [0, 0, True])[1] == 'g' and not rows['Mass'][2], 'Add a unit of a kind not in the document: a grey row (a default)', rows.get('Mass'))
        check('g' in (await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('calcgineer:prefs') || '{}').unitDefaults || {})")), 'kept as a default in the settings')
        # kept with the sheet over a reload
        await pg.wait_for_timeout(3000); await pg.reload(); await pg.wait_for_function('window.__cgStarted'); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r[9].endswith('=0.06kN⋅m'), 'the document keeps its choice', r[9])
        # a new document doesn't have it
        await pg.evaluate("[...document.querySelectorAll('button, a')].find(b => /New document/.test(b.textContent)).click()"); await pg.wait_for_timeout(400)
        await T.sheet(pg, '@40,40 F := 2 kN\n@40,80 s := 30 mm\n@40,120 W := F*s =')
        await pg.wait_for_timeout(500)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r[2].endswith('=60N⋅m'), 'another document: its own (N·m as usual)', r[2])
        # names: η_ lists η_hm and η_v; one defined further down is offered too
        await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        await T.set_editor(pg, 'text')
        await T.sheet(pg, '@40,40 eta_hmp := 0.85\n@40,80 eta_v := 0.8\n@40,600 eta_hm := 1')
        box = await pg.evaluate("(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return [r.left, r.top]; })()")
        await pg.mouse.click(box[0] + 300, box[1] + 300); await pg.wait_for_timeout(200)
        for ch in 'x:=2/η_':
            await pg.keyboard.type(ch, delay=30); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(400)
        lst = await pg.evaluate(LIST)
        check(lst.count('𝜂') >= 3 and 'defined below' in lst, 'η_ (Greek, typed as η): η_hmp, η_v and η_hm, which is defined below', lst)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # LaTeX copied from inside the typeset editor, pasted on the sheet: a formula again
        await T.sheet(pg, '')
        await pg.keyboard.press('Escape'); await pg.mouse.click(box[0] + 200, box[1] + 150); await pg.wait_for_timeout(150)
        await pg.evaluate("t => { const dt = new DataTransfer(); dt.setData('text/plain', t); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); }", r'$$ E\coloneq1\:\textcolor{#9a5b00}{N}\cdot1\:\textcolor{#9a5b00}{m} $$')
        await pg.wait_for_timeout(500)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r == ['E≔1N⋅1m'], 'pasting the editor\'s LaTeX ($$ … \\textcolor … $$) gives the formula, not an error', r)
        # names in messages as the formula shows them, and the product hint
        await T.sheet(pg, '@40,40 α := 2\n@40,80 β := 3\n@40,120 χ := 4\n@40,160 λ := 5\n@40,200 αβχλ =\n@40,240 m := 2 kg\n@40,280 x := 3 m =\n@40,320 F := m*9.81 m/s^2')
        await pg.wait_for_timeout(600)
        es = await pg.evaluate("[...document.querySelectorAll('.err-short')].map(e => e.textContent)")
        check(es and 'αβχλ isn’t defined yet' in es[0] and '$' not in es[0], 'a run of Greek letters in a message: αβχλ (not alpha$$beta…)', es)
        fx = await pg.evaluate("[...document.querySelectorAll('.err-fix')].map(b => b.textContent)")
        check(fx[:1] == ['Use α·β·χ·λ'], 'with α, β, χ, λ defined: Use α·β·χ·λ is offered', fx)
        await pg.locator('.region').nth(4).click(); await pg.wait_for_timeout(200)
        await pg.locator('.err-fix').first.click(); await pg.wait_for_timeout(500)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check(r[4].endswith('=120'), 'and puts the multiplication in', r[4])
        notes = await pg.evaluate("window.__cgResults ? 0 : [...document.querySelectorAll('.region')].map(e => (e.querySelector('.hint') || {}).textContent || '')")
        check(not any('Also a unit name' in n for n in notes), 'no "Also a unit name" note where m or F is defined', notes)
        check(any('3 m here is 3 times your variable m' in n for n in notes), '3 m with a variable m: a note on that line', notes)
        # Ctrl+T: a text box at the crosshair
        await T.sheet(pg, '')
        await pg.keyboard.press('Escape'); await pg.mouse.click(box[0] + 200, box[1] + 150); await pg.wait_for_timeout(150)
        await pg.keyboard.press('Control+t'); await pg.wait_for_timeout(300); await pg.keyboard.type('Hello'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        nt = await pg.evaluate("[...document.querySelectorAll('.region')].map(e => e.innerText.replace(/[⠿\\s]+/g, ' ').trim())")
        check(nt == ['Hello'], 'Ctrl+T starts a text box', nt)
        # 1/K: as a unit to show a result in, and no prefix of its own (not 12 MK⁻¹)
        await T.sheet(pg, '@40,40 α := 12*10^(-6)*1/K =\n@40,80 β := 12*10^(-6)/K = 1/K')
        await pg.wait_for_timeout(500)
        r = [unicodedata.normalize('NFKC', x) for x in await pg.evaluate(R)]
        check('MK' not in r[0] and '10−5K−1' in r[0] and 'can' not in r[1] and '10−5K−1' in r[1], '1/K: shown as 1.2·10⁻⁵ K⁻¹, and = 1/K works', r)
        # an emptied subscript keeps its box while editing
        await T.set_editor(pg, 'typeset')
        await T.sheet(pg, '')
        await pg.mouse.click(box[0] + 200, box[1] + 200); await pg.wait_for_timeout(200)
        for k in 'x:=1+μ_A':
            await pg.keyboard.type(k, delay=40); await pg.wait_for_timeout(80)
        await pg.wait_for_timeout(300); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(400)
        lt = await pg.evaluate("(() => { const mf = document.activeElement; return mf && mf.getValue ? mf.getValue('latex') : '' })()")
        check('_{\\placeholder{}}' in lt, 'μ_A, Backspace: the subscript shows its box at once', lt)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        check(errs == [], 'no page errors', errs)
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    asyncio.run(main())
