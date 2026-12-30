# 1.6.57: an empty start (no formulas, no example sheet, no title block / header / footer, no hint text), the example
# formulas, the Colour button's one click, zoom to 300 %, Compact spacing and Enter's spacing after a unit-named line,
# the help (topic links from file://, the module topics), and a module that brings formulas (CoolProp).
# Run: python3 build.py && python3 test_v157.py
import asyncio, os, json, unicodedata
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1600, 'height': 950})
        pg = await ctx.new_page()
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '2') } catch (e) {}")
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(PAGE); await pg.wait_for_timeout(2500)
        # 1. empty
        check(await pg.evaluate("document.querySelectorAll('.region').length") == 0, 'a first start is an empty sheet')
        lib = await pg.evaluate("document.getElementById('libList').innerText")
        check('New library' in lib and 'Recent libraries' in lib and 'Load the example formulas' in lib, 'no library is open: the start view (New, Open, Recent, the example formulas)', lib[:200])
        # 2. no title block, header, footer, hint
        check(await pg.evaluate("!document.querySelector('.sheet-hint')"), 'no hint text above the sheet')
        st = await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('calcgineer:state') || 'null'); return null })()")
        page = await pg.evaluate("(() => { try { return window.__cgState ? __cgState().page : null } catch (e) { return null } })()")
        vis = await pg.evaluate("[...document.querySelectorAll('.title-block, .tblock, .pg-head, .pg-foot, .page-header, .page-footer')].filter(e => e.offsetParent).length")
        check(vis == 0, 'no title block, header or footer shown', vis)
        # 4. Colour one click
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', 'a := 1\nb := 2'); await pg.click('#srcApply'); await pg.wait_for_timeout(500)
        await pg.keyboard.press('Control+a'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.getElementById('btnHl').click()"); await pg.wait_for_timeout(200)
        bg = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => getComputedStyle(r).backgroundColor)")
        check(all(c == 'rgb(255, 243, 163)' for c in bg) and await pg.evaluate("document.getElementById('hlPop').hidden"), 'Colour: one click colours both yellow, no menu', bg)
        await pg.evaluate("document.getElementById('btnHl').click()"); await pg.wait_for_timeout(200)
        bg = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => getComputedStyle(r).backgroundColor)")
        check(not any(c == 'rgb(255, 243, 163)' for c in bg), 'Colour again takes it away', bg)
        await pg.evaluate("document.getElementById('btnHlMore').click()"); await pg.wait_for_timeout(200)
        check(not await pg.evaluate("document.getElementById('hlPop').hidden"), 'the arrow opens the palette')
        await pg.evaluate("document.querySelector('#hlPop [data-hl=\"#CFE3FF\"]').click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.getElementById('btnHl').click()"); await pg.wait_for_timeout(200)
        bg = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => getComputedStyle(r).backgroundColor)")
        check(not any(c == 'rgb(207, 227, 255)' for c in bg), 'after picking blue, Colour toggles blue (off again)', bg)
        await pg.keyboard.press('Escape')
        # 5. zoom
        await pg.mouse.click(700, 600); await pg.keyboard.press('Escape')
        for _ in range(15): await pg.keyboard.press('Control+Equal'); await pg.wait_for_timeout(30)
        await pg.wait_for_timeout(300)
        z = await pg.evaluate("document.getElementById('viewZoom').textContent")
        check('300' in z and await pg.evaluate("document.getElementById('izRange').max") == '300', 'zoom stops at 300 %, the slider reaches 300', z)
        await pg.keyboard.press('Control+0'); await pg.wait_for_timeout(200)
        # 8. Compact and Enter spacing
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        await pg.mouse.click(700, 300); await pg.wait_for_timeout(200)
        for t in ['A:20mm', 'B:30mm', 'C:A*B=']:
            for ch in t: await pg.keyboard.type(ch); await pg.wait_for_timeout(25)
            await pg.keyboard.press('Enter'); await pg.wait_for_timeout(350)
        ys = await pg.evaluate("[...document.querySelectorAll('.region')].map(r => parseFloat(r.style.top)).sort((a, b) => a - b)")
        sp = await pg.evaluate("document.getElementById('viewSum').textContent + ' ' + (document.querySelector('[name=spacing]:checked, #spacing') || {}).value")
        check(len(ys) == 3 and ys[1] - ys[0] == 30 and ys[2] - ys[1] == 30, 'Compact by default: A, B, C lines 30 px apart (the unit-name hint not counted)', (ys, sp))
        # example formulas
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('[data-ls=\"example\"]').click()"); await pg.wait_for_timeout(500)
        info = await pg.evaluate("window.__cgImport()")
        check(info and info['n'] == 8, 'Load the example formulas: the import panel with 8 geometry formulas', info)
        await pg.evaluate("document.getElementById('impClose').click()")
        # 6/7a help in the inspector pane: topic links work, module topic hidden without the module
        await pg.evaluate("prefs => 0")
        # ?= typed at the end of a formula in the typeset editor (it started a fraction where ? is Shift and /)
        await pg.mouse.click(700, 300); await pg.wait_for_timeout(300)
        for k in ['x', ':', '6', '/', '3', 'ArrowRight', '?', '=', 'Enter']:
            await (pg.keyboard.press(k) if len(k) > 1 else pg.keyboard.type(k)); await pg.wait_for_timeout(90)
        await pg.keyboard.press('Escape'); await pg.evaluate("document.getElementById('btnText').click()")
        src = await pg.evaluate("document.getElementById('srcArea').value")
        check('x := 6/3 ?=' in src, '?= at the end of a typeset formula', src)
        await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        # a name picked from the list in a fraction's denominator (Q_B → Q_B,T) replaces what was typed there, not part
        # of the numerator; on a plain line too
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', '@100,40 Q_P_A := 2 m^3/s\n@100,80 Q_B_T := 3 m^3/s'); await pg.click('#srcApply'); await pg.wait_for_timeout(500)
        for k_, (keys, want) in enumerate([(['y', ':', 'Q', '_', 'P', ',', 'A', 'ArrowRight', '/', 'Q', '_', 'B'], 'y := Q_P_A/Q_B_T'), (['z', ':', 'Q', '_', 'B'], 'z := Q_B_T')]):
            await pg.mouse.click(700, 300 + 160 * k_); await pg.wait_for_timeout(300)
            for k in keys:
                await (pg.keyboard.press(k) if len(k) > 1 else pg.keyboard.type(k)); await pg.wait_for_timeout(100)
            await pg.wait_for_timeout(400)
            await pg.evaluate("(() => { const o = [...document.querySelectorAll('[data-i]')].filter(o => o.offsetParent).find(o => /B,\\s?T/.test(o.textContent)); if (o) o.dispatchEvent(new MouseEvent('mousedown', {bubbles: true})); })()"); await pg.wait_for_timeout(400)
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.getElementById('btnText').click()")
        src = await pg.evaluate("document.getElementById('srcArea').value")
        for want in ('y := Q_P_A/Q_B_T', 'z := Q_B_T'): check(want in src, 'a name picked from the list replaces the right part: ' + want, src)
        # a formula opened for editing stays where it was: its first letter doesn't move
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', '@100,60 b := 3 m\n@100,140 c := b/3 = mm'); await pg.click('#srcApply'); await pg.wait_for_timeout(600)
        R = "(() => { const r = document.querySelectorAll('.region')[1]; const mf = r.querySelector('math-field'); let g; if (mf) { g = [...mf.shadowRoot.querySelectorAll('.ML__content span')].find(e => !e.children.length && e.textContent.trim() === 'c'); } else g = r.querySelector('.render mi'); const b = g.getBoundingClientRect(); return [b.left, b.top + b.height / 2, r.offsetHeight] })()"
        a0 = await pg.evaluate(R); bb = await pg.locator('.region').nth(1).bounding_box()
        await pg.mouse.click(bb['x'] + 22, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(1300)
        a1 = await pg.evaluate(R)
        # (the baselines are lined up; the box around the letter differs a pixel or two between the sheet's MathML and
        # MathLive, so its middle is allowed 2.5 px)
        check(abs(a1[0] - a0[0]) <= 1 and abs(a1[1] - a0[1]) <= 2.5 and a1[2] - a0[2] <= 9, 'editing starts with the formula where it was shown (first letter within 1 px, box at most 9 px taller)', (a0, a1))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        # ranges typed as boxes: range → [ ] to [ ] step [ ]; to after a number; the unit for all; step ↔ with … values;
        # Backspace on a word removes the whole range
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        MV = "(() => { const mf = document.querySelector('.region.editing math-field'); return mf ? mf.value : '' })()"
        async def keys(ks):
            for k in ks:
                await (pg.keyboard.press(k) if len(k) > 1 else pg.keyboard.type(k)); await pg.wait_for_timeout(90)
            await pg.wait_for_timeout(300)
        await pg.mouse.click(700, 260); await pg.wait_for_timeout(300)
        await keys(list('x:range'))
        check(await pg.evaluate(MV) == 'x\\coloneq\\placeholder{}\\cgto\\placeholder{}\\cgstep\\placeholder{}', 'typing range gives empty boxes: [ ] to [ ] step [ ]', await pg.evaluate(MV))
        await keys(['0', 'Tab', '1', '0', 'Tab', '0', '.', '5', 'Tab', 'b', 'a', 'r', 'Enter'])
        await pg.mouse.click(700, 420); await pg.wait_for_timeout(300)
        await keys(list('y:2to') + ['8', 'Tab', '2', 'ArrowLeft'])
        await pg.keyboard.press('Control+ArrowDown'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("!!document.querySelector('.rng-menu')"), 'Ctrl+↓ beside step: the choice of step or with … values')
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        await keys(['5', 'Enter'])
        await pg.mouse.click(700, 580); await pg.wait_for_timeout(300)
        await keys(list('z:range') + ['1', 'Tab', '2', 'Tab', '1', 'ArrowLeft', 'Backspace'])
        check(await pg.evaluate(MV) == 'z\\coloneq', 'Backspace on step removes the whole range', await pg.evaluate(MV))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.wait_for_timeout(200)
        src = await pg.evaluate("document.getElementById('srcArea').value")
        check('x := (0 to 10 step 0.5) bar' in src, 'the unit for all is saved as (0 to 10 step 0.5) bar', src)
        check('y := 2 to 8 in 5' in src, 'to after a number continues the range; with … values is saved as in', src)
        await pg.fill('#srcArea', '@100,60 p := (0 to 1 MPa step 50) kPa\n@100,140 p[20] = kPa'); await pg.click('#srcApply'); await pg.wait_for_timeout(600)
        t = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ' '))")))
        check('21 values' in t and '1000kPa' in t.replace(' ', '').replace('\u2009', ''), 'the unit for all goes only to plain numbers: (0 to 1 MPa step 50) kPa has 21 values, the last 1000 kPa', t)
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        # a module that brings formulas: CoolProp asks whether to add its 12
        async with pg.expect_file_chooser() as fc: await pg.evaluate("document.getElementById('setModLoad').click()")
        await (await fc.value).set_files(os.path.join(HERE, 'dist', 'calcgineer-coolprop.cgmod')); await pg.wait_for_function("document.getElementById('dlgModTrust').open"); await pg.click('#mtOk'); await pg.wait_for_function("document.getElementById('dlgModFormulas').open", timeout=20000)
        t = await pg.evaluate("document.getElementById('dlgModFormulas').open ? document.getElementById('mfText').textContent : ''")
        check('12 ready-made formulas' in t, 'loading the CoolProp module asks to add its 12 formulas', t)
        await pg.evaluate("document.getElementById('mfAdd').click()"); await pg.wait_for_timeout(300)
        info = await pg.evaluate("[[...document.querySelectorAll('#libList .lib-sec .ls-name')].map(n => n.textContent), document.querySelectorAll('#libList .lib-sec [data-fid]').length]")
        check(info[0] == ['CoolProp formulas'] and info[1] == 12, '…and with no library open, opens them as a library of their own (Open ▾ → Module formulas)', info)
        await pg.evaluate("document.getElementById('impClose').click()")
        check(not errs, 'no script errors (app)', errs[:3])
        # the help as its own page from file://, as the tab gets it
        hp = await ctx.new_page(); herrs = []; hp.on('pageerror', lambda e: herrs.append(str(e))); hcons = []; hp.on('console', lambda m: hcons.append(m.text))
        html = await pg.evaluate("HELP_HTML")
        open('/tmp/help-test.html', 'w').write(html.replace('</head>', '<script>window.CG_HOST={mods:[],exampleLib:"{}"};</script></head>', 1))
        await hp.goto('file:///tmp/help-test.html'); await hp.wait_for_timeout(500)
        check('64 of 64' in await hp.evaluate("document.getElementById('count').textContent") or (await hp.evaluate("document.getElementById('count').textContent")).startswith('64'), 'without CoolProp the help lists 64 topics', await hp.evaluate("document.getElementById('count').textContent"))
        await hp.click('a[href="#first-calculation"]'); await hp.wait_for_timeout(200)
        check(await hp.evaluate("!document.getElementById('first-calculation').hidden"), 'a topic link shows its topic')
        await hp.go_back(); await hp.wait_for_timeout(300)
        check(await hp.evaluate("document.getElementById('first-calculation').hidden"), 'Back goes back')
        await hp.goto('file:///tmp/help-test.html#coolprop'); await hp.wait_for_timeout(300)
        check(await hp.evaluate("!document.getElementById('coolprop').hidden"), 'a link to the CoolProp topic still works')
        open('/tmp/help-test2.html', 'w').write(html.replace('</head>', '<script>window.CG_HOST={mods:["coolprop"],exampleLib:"{}"};</script></head>', 1))
        await hp.goto('file:///tmp/help-test2.html'); await hp.wait_for_timeout(300)
        check((await hp.evaluate("document.getElementById('count').textContent")).startswith('65'), 'with CoolProp loaded: 65 topics', await hp.evaluate("document.getElementById('count').textContent"))
        dt = await hp.evaluate("document.getElementById('desktop-app').textContent")
        check('Clear the list' in dt, 'the Desktop app topic ends with its Open recent paragraph')
        check(not herrs and not any('Not allowed to load' in m for m in hcons), 'no errors in the help', (herrs[:2], hcons[:2]))
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
asyncio.run(main())
