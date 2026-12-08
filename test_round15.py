# Round of 30 Nov 2026: clear(…), Delete removes the = at the end, Preferred units (× and °C), names with a subscript in
# messages, a renamed tab saved as a new file.  python3 test_round15.py
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from test_typeset import setup, set_editor, sheet, texts, to_end
from test_libfile import FAKE_FS

bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok  ' if ok else 'FAIL') + ' ' + what + ('' if ok or got is None else '   got: ' + repr(got)))
    if not ok: bad += 1

REG = "[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ' ').replace(/^⠿ /, ''))"
ROWS = "[...document.querySelectorAll('#prefSec .pu-row[data-k]')].map(r => [r.querySelector('.pu-k').innerText.split('\\n')[0], r.querySelector('.pu-in').value, !!r.querySelector('.pu-x')])"

async def main():
    async with async_playwright() as p:
        b, pg, errs = await setup(p)
        # clear
        await sheet(pg, 'x := 2\ny := 3\nclear(x)\nx =\ny =\nclear()\ny =\nx := 5 =\nclear(q)\ng =\nclear all\ny := 1 =\nclear(all)\ny =')
        r = await pg.evaluate(REG)
        check('x was cleared' in r[3], 'clear(x): x below says it was cleared', r[3])
        check(r[4].endswith('3'), 'clear(x): y is still there', r[4])
        check('y was cleared' in r[6], 'clear(): every name goes', r[6])
        check(r[7].endswith('5'), 'a name defined again after clear works', r[7])
        check('nothing to clear' in r[8], 'clear of a name not defined: nothing to clear', r[8])
        check('9.807' in r[9], 'g stays after clear()', r[9])
        check(r[11].endswith('1') and 'error' not in r[11], 'clear all (text) and a definition after it', r[11])
        check('y was cleared' in r[13], 'clear(all)', r[12:])
        # a radian counts as a number: P/n (J per radian, shown as N·m) adds to N·m, and a length from it to mm
        await sheet(pg, 'P := 34 kW\nn := 400 rpm\nM_V := P/n = (N*m)\nF_u := M_V/(55 mm/2) =\nh := 10 mm\np := 100 MPa\nl_b := F_u/(0.5*h*p) = mm\nb := 16 mm\nL := l_b + b =\nx := M_V + 1 N*m =\ny := F_u > 1 N =\nz := 1 rad + 1 =')
        r = await pg.evaluate(REG)
        check(r[8].replace(' ', '').endswith('75.032𝑚𝑚'), 'l_b (from P/n) + b: 75.032 mm', r[8])
        check(r[9].replace(' ', '').endswith('812.69𝑁⋅𝑚'), 'P/n + 1 N·m in N·m', r[9])
        check('match' not in r[10], 'a comparison across a radian', r[10])
        check('units don’t match' in r[11], 'an angle plus a plain number still doesn\'t match', r[11])
        await sheet(pg, 'n := 1000 rpm\nomega := n = (1/s)\neta := 0.02922 N*s/m^2\np := 500 kPa\nPsi := 1.04*sqrt(eta*omega/p) =\nq := Psi + 1 =\nt := Psi > 0.001 =')
        r = await pg.evaluate(REG)
        check(r[4].replace(' ', '').endswith('0.003') and 'rad' not in r[4] and '𝑟𝑎𝑑' not in r[4].replace(' ', ''), 'the root of something with rpm in it: a plain number, no rad^0.5', r[4])
        check(r[5].replace(' ', '').endswith('1.003') and r[6].replace(' ', '').endswith('𝑡𝑟𝑢𝑒'), 'and it adds to and compares with plain numbers', r[5:7])
        # a name with a subscript in the message
        await set_editor(pg, 'typeset')
        await sheet(pg, 'V_p := 71 cm^3/rev\neta_p := 0.9\nQ_p := V_p * n_p * eta_p =')
        h = await pg.evaluate("document.querySelector('.err-short').innerHTML")
        check('n<sub>p</sub>' in h, 'the short message shows n_p with p as a subscript', h)
        h = await pg.evaluate("document.querySelector('.err-msg').innerHTML")
        check('n<sub>p</sub>' in h, 'the long message too', h[:120])
        check(h.count('n<sub>p</sub>') >= 3, 'the long message: the quoted name, n_p := … and the Define button', h)
        # a Greek name typed in letters stays Latin; Ctrl+G and \eta give η
        await sheet(pg, '')
        from test_typeset import type_at
        await type_at(pg, 80, 80, ['eta:=2', '{Enter}'])
        await type_at(pg, 80, 140, ['beta_p:=3', '{Enter}'])
        await type_at(pg, 80, 200, ['h', '{Control+g}', ':=4', '{Enter}'])
        await type_at(pg, 80, 260, ['k:=eta*beta_p=', '{Enter}'])
        t = await texts(pg)
        check(t[:3] == ['e$ta := 2', 'be$ta_p := 3', 'eta := 4'] and t[3].startswith('k := e$ta*be$ta_p'), 'typeset: eta stays eta, Ctrl+G gives η', t)
        check((await pg.evaluate(REG))[3].endswith('6'), 'the Latin names work in a formula', await pg.evaluate(REG))
        await set_editor(pg, 'text')
        await type_at(pg, 80, 320, ['q:=eta+', '\\eta', ' ', '{Enter}'])
        t = await texts(pg)
        check('q := e$ta+eta' in ' '.join(t), 'text editor: eta stays eta, \\eta gives η', t)
        await set_editor(pg, 'typeset')
        # a subscript being typed: only the names that begin with the whole name (Δp_pu → Δp_pump, not n_pump)
        from test_typeset import type_at as _ta
        await sheet(pg, 'n_pump := 1000 rpm\nQ_pump := 84000 mm^3/s\nΔp_pump := 17.3 MPa\nV_p := 5 cm^3')
        await _ta(pg, 80, 320, ['M:=V_p*Δp_pu']); await pg.wait_for_timeout(500)
        sug = await pg.evaluate("(() => { const u = document.querySelector('.usug'); return u && !u.hidden ? u.innerText.replace(/\\s+/g, '') : '' })()")
        check('17.3' in sug and '1000' not in sug and '84000' not in sug, 'in a subscript, only names that begin with the whole name (with its Δ)', sug)
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(300)
        # the caret at the very end, after the subscript, can be seen (the box leaves room for it)
        pad = await pg.evaluate("(() => { const mf = document.querySelector('.region.editing math-field'); const c = mf.shadowRoot.querySelector('.ML__content'); return getComputedStyle(c).paddingRight; })()")
        check(pad == '3px', 'room for the caret at the end of the formula', pad)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        t = await texts(pg)
        check(t[-1] == 'M := V_p*Deltap_pump', 'Tab takes Δp_pump in place of Δp_pu', t[-1])
        # Delete at the end of a formula removes = (and ?=)
        await sheet(pg, 'x := 2\ny := x * 3 =\nz := x ?=')
        for i in (1, 2):
            bb = await pg.locator('.region').nth(i).bounding_box()
            await pg.mouse.click(bb['x'] + 20, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
            await to_end(pg); await pg.wait_for_timeout(150)
            await pg.keyboard.press('Delete'); await pg.wait_for_timeout(250)
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        t = await texts(pg)
        check(t == ['x := 2', 'y := x * 3', 'z := x'], 'Delete at the end removes = and ?=', t)
        # Preferred units: °C shown, × removes
        await sheet(pg, 'F := 3 N\nF =')
        await pg.click('#prefSec .pu-tog'); await pg.wait_for_timeout(300)
        for u in ('1/°C', 'kN*m'):
            await pg.fill('#prefSec .pu-add', u); await pg.press('#prefSec .pu-add', 'Enter'); await pg.wait_for_timeout(300)
        rows = await pg.evaluate(ROWS)
        check(['Inverse temperature', '1/°C', True] in rows, 'a unit with °C is shown as 1/°C', rows)
        await pg.locator('#prefSec .pu-row', has_text='Torque').locator('.pu-x').click(); await pg.wait_for_timeout(300)
        rows = await pg.evaluate(ROWS)
        check(not any(x[0] == 'Torque' for x in rows), '× on a row not in the document removes the row', rows)
        inp = pg.locator('#prefSec .pu-row', has_text='Force').locator('.pu-in')
        await inp.fill('kN'); await inp.press('Enter'); await pg.wait_for_timeout(400)
        check('0.003' in (await pg.evaluate(REG))[1], 'Force = kN is used', await pg.evaluate(REG))
        await pg.locator('#prefSec .pu-row', has_text='Force').locator('.pu-x').click(); await pg.wait_for_timeout(400)
        rows = await pg.evaluate(ROWS)
        check(['Force', '', False] in rows and '0.003' not in (await pg.evaluate(REG))[1], '× on a used row: back to auto, the row stays', rows)
        inp = pg.locator('#prefSec .pu-row', has_text='Inverse').locator('.pu-in')
        await inp.fill('1/°F'); await inp.press('Enter'); await pg.wait_for_timeout(400)
        check(['Inverse temperature', '1/°F', True] in await pg.evaluate(ROWS), 'typing 1/°F is taken', await pg.evaluate(ROWS))
        # the list (▾) in a Preferred units box: units of that kind, a pick is taken
        await sheet(pg, 'F := 3 N\nF =')
        row = pg.locator('#prefSec .pu-row', has_text='Force')
        await row.locator('.ufield-btn').click(); await pg.wait_for_timeout(300)
        items = await pg.evaluate("[...document.querySelectorAll('.uf-item')].map(d => d.dataset.u)")
        check('kN' in items and 'N' in items and 'm' not in items, 'Preferred units ▾ lists the units of that kind', items)
        await pg.locator('.uf-item[data-u="kN"]').click(); await pg.wait_for_timeout(500)
        check('0.003' in (await pg.evaluate(REG))[1], 'picking kN from the list is used', await pg.evaluate(REG))
        await pg.locator('#prefSec .pu-adduf .ufield-btn').click(); await pg.wait_for_timeout(200)
        await pg.keyboard.type('kN*m'); await pg.wait_for_timeout(200)
        it = await pg.evaluate("[...document.querySelectorAll('.uf-item')].slice(0, 3).map(d => d.dataset.u)"); check(it[:1] == ['kN*m'], 'the add box lists matching units as you type', [it, await pg.evaluate('document.activeElement.className')])
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        check(not errs, 'no page errors', errs)
        await b.close()
        # a renamed tab: Save asks for a new file with the new name
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}" + FAKE_FS)
        import test_typeset
        await pg.route('https://**', lambda r: r.fulfill(status=200, body=''))
        await pg.goto(test_typeset.PAGE); await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        await sheet(pg, 'a := 1')
        await pg.evaluate("window.__nextSave = 'PD 2026-11-29.cgcl'"); await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(500)
        tab = pg.locator('[role=tab].active .tab-name >> visible=true').first
        check((await tab.inner_text()) == 'PD 2026-11-29', 'saved: the tab takes the file name', await tab.inner_text())
        await sheet(pg, 'a := 2')
        await pg.evaluate("window.__savedAs = null"); await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(500)
        check(await pg.evaluate("window.__savedAs") is None and 'a := 2' in (await pg.evaluate("window.__files['PD 2026-11-29.cgcl']")), 'Save again: the same file, no dialog', await pg.evaluate("window.__savedAs"))
        await tab.dblclick(); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('toll 2026-11-30'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        await sheet(pg, 'a := 3')
        await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(500)
        files = await pg.evaluate("Object.keys(window.__files)")
        check(await pg.evaluate("window.__savedAs") == 'toll 2026-11-30.cgcl' and 'toll 2026-11-30.cgcl' in files, 'renamed tab: Save asks for a file with the new name', [await pg.evaluate("window.__savedAs"), files])
        check('a := 3' not in await pg.evaluate("window.__files['PD 2026-11-29.cgcl']"), 'the old file is left as it was')
        await pg.evaluate("window.__savedAs = null"); await sheet(pg, 'a := 4'); await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(500)
        check(await pg.evaluate("window.__savedAs") is None and 'a := 4' in await pg.evaluate("window.__files['toll 2026-11-30.cgcl']"), 'after that, Save writes the new file')
        # a picture: double-click on its corner fits it between the margins, again gives the size back
        import json as _j
        pic = {'app': 'CalcGineer', 'version': 1, 'page': {'size': 'A4', 'orient': 'portrait', 'margins': {'t': 15, 'b': 15, 'l': 15, 'r': 15}},
               'regions': [{'image': 'img1', 'x': 300, 'y': 60, 'w': 100, 'h': 50, 'alt': ''}, {'text': 'a := 1', 'x': 60, 'y': 150}],
               'images': {'img1': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='}}
        await pg.evaluate("([n, t]) => { window.__files[n] = t; window.__nextOpen = n; }", ['pic.cgcl', _j.dumps(pic)])
        await pg.click('#btnOpen'); await pg.wait_for_timeout(1000)
        reg = pg.locator('.region.image').first; await reg.click(); await pg.wait_for_timeout(200)
        hb = await reg.locator('.rs-handle').bounding_box()
        await pg.mouse.dblclick(hb['x'] + 7, hb['y'] + 7); await pg.wait_for_timeout(500)
        st = await pg.evaluate("(() => { const r = document.querySelector('.region.image'), i = r.querySelector('img'); return [parseInt(r.style.left), parseInt(i.style.width), parseInt(i.style.height)]; })()")
        check(st[0] < 80 and st[1] > 600 and abs(st[2] * 2 - st[1]) <= 2, 'double-click on the corner: the picture fills the width between the margins, same shape', st)
        ty = await pg.evaluate("parseInt([...document.querySelectorAll('.region')].find(r => !r.classList.contains('image')).style.top)")
        check(ty > 60 + st[2], 'what is below moves down', ty)
        await reg.click(); hb = await reg.locator('.rs-handle').bounding_box()
        await pg.mouse.dblclick(hb['x'] + 7, hb['y'] + 7); await pg.wait_for_timeout(500)
        st = await pg.evaluate("(() => { const r = document.querySelector('.region.image'), i = r.querySelector('img'); return [parseInt(r.style.left), parseInt(i.style.width), parseInt(i.style.height)]; })()")
        check(st == [300, 100, 50], 'double-click again: the size it had', st)
        # an Area for presentations: a live page that shows the Area and calculates, a picture, a reveal.js slide
        doc = {'app': 'CalcGineer', 'version': 1, 'page': {'size': 'endless'},
          'regions': [{'text': 'P := 34 kW', 'x': 60, 'y': 40}, {'text': 'n := 400 rpm', 'x': 60, 'y': 70},
                      {'area': {'title': 'Torque', 'comment': ''}, 'x': 20, 'y': 120, 'w': 700, 'h': 150},
                      {'text': 'k := 2', 'x': 60, 'y': 165}, {'text': 'M := k*P/n = (N*m)', 'x': 60, 'y': 200}, {'text': 'z := 99', 'x': 60, 'y': 320}]}
        await pg.evaluate("([n, t]) => { window.__files[n] = t; window.__nextOpen = n; }", ['area.cgcl', _j.dumps(doc)])
        await pg.click('#btnOpen'); await pg.wait_for_timeout(1200)
        await pg.locator('.area-r [data-act="export"]').click(); await pg.wait_for_timeout(300)
        mi = await pg.evaluate("[...document.querySelectorAll('.ctx-i')].map(b => b.innerText)")
        check(mi[:5] == ['Live page…', 'Static page…', 'Picture (PNG)…', 'Copy picture', 'reveal.js…'], 'the ☰ in the Area header lists the exports', mi)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.locator('.area-r [data-act="more"]').click(); await pg.wait_for_timeout(400)
        await pg.get_by_role('button', name='Live page…').click(); await pg.wait_for_timeout(1500)
        live = [f for f in await pg.evaluate("Object.keys(window.__files)") if f.endswith('.html')]
        check(live == ['area – Torque.html'], 'Live page… saves the Area as a web page', live)
        html = await pg.evaluate("n => window.__files[n]", live[0]) if live else ''
        open('/tmp/cg-live-test.html', 'w').write(html)
        du = await pg.evaluate('window.__cgAreaPicture(0)')
        import base64 as _b, struct as _st
        png = _b.b64decode(du.split(',')[1]); w_, h_ = _st.unpack('>II', png[16:24])
        check(w_ == 1400 and 200 <= h_ <= 400, 'the Area picture is the Area (2× size)', (w_, h_))
        await pg.get_by_role('button', name='reveal.js…').click(); await pg.wait_for_timeout(300)
        snip = await pg.evaluate("document.getElementById('rvSnippet').value")
        check('data-background-iframe="area%20%E2%80%93%20Torque.html"' in snip and 'data-background-interactive' in snip, 'reveal.js: a slide with the live page as an interactive background', snip)
        await pg.keyboard.press('Escape')
        # the whole sheet as a web page (▾ beside PDF)
        await pg.click('#btnPdfMore'); await pg.wait_for_timeout(200)
        await pg.locator('.ctx-i', has_text='calculating').click(); await pg.wait_for_timeout(1500)
        check('area.html' in await pg.evaluate("Object.keys(window.__files)"), 'PDF ▾ → Web page saves the sheet as area.html')
        await pg.click('#btnPdfMore'); await pg.wait_for_timeout(200)
        await pg.locator('.ctx-i', has_text='static').click(); await pg.wait_for_timeout(1500)
        stat = await pg.evaluate("window.__files['area (static).html'] || ''")
        check('<script' not in stat and 'cg-static' in stat and '1623' in stat, 'PDF ▾ → static web page: the sheet as it looks, no program in it', len(stat))
        open('/tmp/cg-static-test.html', 'w').write(stat)
        await pg.locator('.area-r [data-act="export"]').click(); await pg.wait_for_timeout(300)
        await pg.locator('.ctx-i', has_text='Static page').click(); await pg.wait_for_timeout(1500)
        stat2 = await pg.evaluate("window.__files['area – Torque (static).html'] || ''")
        check('<script' not in stat2 and 'overflow:hidden;width:700px' in stat2.replace(' ', ''), 'Area ☰ → Static page: just the Area', len(stat2))
        open('/tmp/cg-static-area.html', 'w').write(stat2)
        open('/tmp/cg-sheet-test.html', 'w').write(await pg.evaluate("window.__files['area.html'] || ''"))
        store = await pg.evaluate("localStorage.getItem('formulapad:v2')")
        lp = await b.new_page(viewport={'width': 1000, 'height': 600})
        await lp.route('https://**', lambda r: r.fulfill(status=200, body=''))
        lerr = []; lp.on('pageerror', lambda e: lerr.append(str(e)))
        await lp.goto('file:///tmp/cg-live-test.html'); await lp.wait_for_function("window.__cgStarted === true", timeout=20000); await lp.wait_for_timeout(1500)
        vis = await lp.evaluate("[document.querySelector('.appbar').offsetParent === null, document.querySelector('.inspector').offsetParent === null, document.querySelector('.sheet-wrap').getBoundingClientRect().height]")
        check(vis[0] and vis[1] and 150 < vis[2] < 300, 'the live page shows only the sheet, cut to the Area', vis)
        ki = await lp.evaluate("[...document.querySelectorAll('.region')].findIndex(r => /^⠿ 𝑘 ≔/.test(r.innerText.replace(/\\s+/g, ' ').trim()))")
        kb = await lp.locator('.region').nth(ki).bounding_box()
        for _ in range(4):
            await lp.mouse.click(kb['x'] + 30, kb['y'] + kb['height'] / 2); await lp.wait_for_timeout(600)
            if await lp.evaluate("document.activeElement && document.activeElement.tagName === 'MATH-FIELD'"): break
        await lp.keyboard.press('End'); await lp.keyboard.press('Backspace'); await lp.keyboard.type('3')
        await lp.wait_for_timeout(400); await lp.keyboard.press('Enter'); await lp.wait_for_timeout(800)
        txt = ' '.join(await lp.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ''))"))
        check('2435' in txt, 'the live page calculates again when a value is changed (k := 3 → M = 2435 N·m)', txt)
        check(await pg.evaluate("localStorage.getItem('formulapad:v2')") == store, 'the live page keeps nothing (the CalcGineer in this browser isn\'t touched)')
        check(not lerr, 'no errors on the live page', lerr)
        sp = await b.new_page(viewport={'width': 1200, 'height': 800})
        await sp.route('https://**', lambda r: r.fulfill(status=200, body=''))
        await sp.goto('file:///tmp/cg-sheet-test.html'); await sp.wait_for_function("window.__cgStarted === true", timeout=20000); await sp.wait_for_timeout(1500)
        info = await sp.evaluate("[document.querySelector('.appbar').offsetParent === null, document.querySelectorAll('.region').length, document.body.classList.contains('live-sheet')]")
        check(info[0] and info[1] == 6 and info[2], 'the sheet web page shows the whole sheet, without the toolbar', info)
        # Recent libraries: Open all (a page without file pickers: libraries saved as downloads)
        from test_libfile import page as libpage, NO_PICKERS, menu as libmenu
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        lerr2 = []
        q = await libpage(ctx, lerr2, NO_PICKERS)
        for nm in ('LibA', 'LibB'):
            await q.evaluate("window.__cgLoadExampleLib()"); await q.wait_for_selector('#impSide:not([hidden])'); await q.click('#impGoBtn'); await q.wait_for_timeout(300); await q.click('#impClose')
            await libmenu(q, 'save'); await q.wait_for_selector('#dlgSaveAs[open]')
            await q.fill('#saName', nm)
            async with q.expect_download():
                await q.click('#saGo')
            await q.wait_for_timeout(300)
            await q.locator('#libList .lib-sec .ls-x').first.click(); await q.wait_for_timeout(400)
            for d in await q.query_selector_all('dialog[open] [data-a="discard"]'): await d.click()
        btn = q.locator('.ls-all')
        check(await btn.count() == 1 and (await btn.inner_text()).strip() == 'Open all', 'Recent libraries: an Open all button', await btn.count())
        if await btn.count():
            await btn.click(); await q.wait_for_timeout(800)
            st = await q.evaluate('window.__cgLib()')
            check(sorted(l['name'] for l in st['libs']) == ['LibA.cgfl', 'LibB.cgfl'], 'Open all opens both', st['libs'])
        check(not lerr2, 'no page errors (libraries)', lerr2)
        await b.close()
    print('ALL PASSED' if not bad else str(bad) + ' FAILED')
    sys.exit(1 if bad else 0)

asyncio.run(main())
