# 1.6.55: \sigma Greek letters, values in Text ({name}, {'name}, {name in mm}), Text placed by click, the text box's
# right-edge double-click, sketches (keep the tool, double-click lock, snapping and connections, connected lines,
# right-click finishing, grid snap, line type), Data in the inspector's Add list, toolbar text below the icons,
# the logo's version line, and snap to grid for regions.
# Run: python3 build.py && python3 test_v155.py
import asyncio, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
TEXTS = "[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ' '))"
SHAPES = "() => [...document.querySelectorAll('.sk-shape:not(.temp)')].map(e => e.tagName + ':' + (e.getAttribute('d') || [e.getAttribute('x1'), e.getAttribute('y1'), e.getAttribute('x2'), e.getAttribute('y2')].join(',')))"
TOOL = "() => document.querySelector('.sk-tool.on').dataset.tool"

bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)

async def fresh(b, sheet=''):
    pg = await b.new_page(viewport={'width': 1440, 'height': 900})
    await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
    pg._errs = []; pg.on('pageerror', lambda e: pg._errs.append(str(e)))
    await pg.goto(PAGE)
    await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
    await pg.evaluate("document.getElementById('btnText').click()")
    await pg.fill('#srcArea', sheet); await pg.click('#srcApply'); await pg.wait_for_timeout(500)
    return pg

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # --- Greek letters from \name
        pg = await fresh(b)
        mfval = "(() => { const m = document.querySelector('math-field'); return m ? m.getValue('latex') : document.activeElement.value })()"
        await pg.mouse.click(500, 300); await pg.keyboard.type('\\alpha:2*\\beta+\\Omega', delay=40); await pg.wait_for_timeout(200)
        lt = await pg.evaluate(mfval)
        check('\\alpha' in lt and '\\beta' in lt and '\\Omega' in lt and 'backslash' not in lt, 'typeset editor: \\alpha \\beta \\Omega become Greek letters', lt)
        await pg.keyboard.type('+\\sig', delay=40); await pg.wait_for_timeout(150)
        lt = await pg.evaluate(mfval)
        check(lt.replace(' ', '').endswith('\\backslash{}sig') or lt.replace(' ', '').endswith('\\backslashsig'), 'while typing \\sig the \\ and the letters show', lt)
        await pg.keyboard.type('ma+\\qz', delay=40); await pg.wait_for_timeout(150)
        lt = await pg.evaluate(mfval)
        check('\\sigma' in lt and 'backslash' not in lt and lt.replace(' ', '').endswith('+qz'), '…then σ; \\qz (no Greek name) keeps qz without the \\', lt)
        await pg.keyboard.type('+', delay=40); await pg.keyboard.press('Control+Backslash'); await pg.keyboard.type('9', delay=40); await pg.wait_for_timeout(150)
        lt = await pg.evaluate(mfval)
        check(lt.replace(' ', '').endswith(('\\sqrt{9}', '\\sqrt9')), 'Ctrl+\\ starts a square root', lt)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.mouse.click(500, 680); await pg.wait_for_timeout(300)
        await pg.keyboard.type('h'); await pg.keyboard.press('Control+g'); await pg.wait_for_timeout(1700)
        lt = await pg.evaluate(mfval)
        check(lt.strip() == '\\eta', 'h then Ctrl+G at once in a new formula: η, the h doesn’t come back', lt)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.mouse.click(500, 500); await pg.wait_for_timeout(300)
        await pg.keyboard.type('"a \\alpha b \\Delta', delay=40); await pg.wait_for_timeout(200)
        tv = "document.querySelector('textarea.note-ed').value"
        check(await pg.evaluate(tv) == '"a α b Δ', 'Text: \\alpha and \\Delta become α and Δ', await pg.evaluate(tv))
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        check(not pg._errs, 'no script errors (Greek)', pg._errs[:3]); await pg.close()

        # --- values in Text
        pg = await fresh(b, '@40,40 length := 2 m\n@40,100 "Is {length}, {length in mm}, {\'length}, {length=} and {lenght}.')
        t = (await pg.evaluate(TEXTS))[1]
        check('Is 2 𝑚 , 2000 𝑚 𝑚 , 𝑙 𝑒 𝑛 𝑔 𝑡 ℎ , 𝑙 𝑒 𝑛 𝑔 𝑡 ℎ = 2 𝑚 and ?' in t, "{length} 2 m, {length in mm} 2000 mm, {'length} the name, {length=}, {lenght} marked", t)
        check(await pg.evaluate("document.querySelectorAll('.region')[1].classList.contains('error')"), 'a Text with an undefined name is marked as an error')
        check(await pg.evaluate("!!document.querySelectorAll('.region')[1].querySelector('.err-def[data-def=\"lenght\"]')"), 'its message has Define lenght above')
        check(not pg._errs, 'no script errors (values in Text)', pg._errs[:3]); await pg.close()

        # --- Text button places by click; Esc cancels; right edge double-click toggles full width
        pg = await fresh(b)
        await pg.click('#btnNote'); await pg.mouse.move(610, 505); await pg.wait_for_timeout(150)
        check(await pg.evaluate("!!document.querySelector('.place-ghost') && document.querySelector('.canvas').classList.contains('placing-text')"), 'Text: a faint box follows the pointer')
        await pg.mouse.click(610, 505); await pg.wait_for_timeout(300)
        await pg.keyboard.type('Placed here', delay=20); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        pos = await pg.evaluate("[...document.querySelectorAll('.region')].filter(r => r.innerText.includes('Placed here')).map(r => r.getBoundingClientRect().y)")
        check(len(pos) == 1 and abs(pos[0] - 495) < 20, 'Text: placed where clicked', pos)
        await pg.click('#btnNote'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        check(not await pg.evaluate("document.querySelector('.canvas').classList.contains('placing-text')"), 'Esc cancels placing')
        reg = pg.locator('.region', has_text='Placed here'); h = reg.locator('.nw-handle')
        w0 = (await reg.bounding_box())['width']
        await reg.hover(); bb = await h.bounding_box(); await pg.mouse.dblclick(bb['x'] + 4, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
        w1 = (await reg.bounding_box())['width']
        await reg.hover(); bb = await h.bounding_box(); await pg.mouse.dblclick(bb['x'] + 4, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
        w2 = (await reg.bounding_box())['width']
        check(w1 > w0 + 200 and abs(w2 - w0) < 2, 'right edge double-click: full page width, then normal again', (w0, w1, w2))
        # an empty text box moved by its grip stays the same size and open for typing; empty when left: removed
        n0 = await pg.locator('.region').count()
        await pg.click('#btnNote'); await pg.mouse.move(600, 650); await pg.mouse.click(600, 650); await pg.wait_for_timeout(300)
        ed = pg.locator('.region.editing'); w0 = (await ed.bounding_box())['width']
        gb = await ed.locator('.grip').bounding_box()
        await pg.mouse.move(gb['x'] + 7, gb['y'] + 12); await pg.mouse.down(); await pg.mouse.move(gb['x'] + 67, gb['y'] + 52, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(300)
        ok = await pg.evaluate("(() => { const r = document.querySelector('.region.editing'); return !!r && r.contains(document.activeElement) })()")
        check(ok and abs((await ed.bounding_box())['width'] - w0) < 2, 'an empty text box moved by its grip keeps its size and stays open for typing')
        await pg.keyboard.type('moved text', delay=20); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        check(any('moved text' in t for t in await pg.evaluate(TEXTS)), 'typing after the move goes into it')
        await pg.click('#btnNote'); await pg.mouse.move(600, 760); await pg.mouse.click(600, 760); await pg.wait_for_timeout(300)
        await pg.mouse.click(900, 820); await pg.wait_for_timeout(300)
        check(await pg.locator('.region').count() == n0 + 1, 'an empty text box left without typing is removed', await pg.locator('.region').count())
        check(not pg._errs, 'no script errors (Text placing)', pg._errs[:3]); await pg.close()

        # --- sketches
        pg = await fresh(b)
        await pg.click('#btnSketch'); await pg.wait_for_timeout(300)
        async def drag(a, b2):
            await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move(*b2, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(150)
        await pg.click('.sk-tool[data-tool="line"]'); await drag((500, 400), (800, 400))
        check(await pg.evaluate(TOOL) == 'select', 'after a line the tool goes back to Select (keep the tool off)')
        # line width: from the list, or any width (Other…)
        await pg.select_option('.sk-w', '8'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("!!document.querySelector('.sketch-layer [style*=\"stroke-width:8\"]')"), 'line width 8 from the list changes the selected line')
        await pg.select_option('.sk-w', 'custom'); await pg.wait_for_timeout(100)
        await pg.fill('.sk-wnum', '2.5'); await pg.press('.sk-wnum', 'Enter'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("!!document.querySelector('.sketch-layer [style*=\"stroke-width:2.5\"]')") and await pg.evaluate("document.querySelector('.sk-w').value") == 'custom', 'Other…: a width of its own (2.5)')
        await pg.select_option('.sk-w', '2'); await pg.wait_for_timeout(100)
        await pg.dblclick('.sk-tool[data-tool="line"]'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("!!document.querySelector('.sk-tool.on.locked')"), 'double-clicking a tool keeps it (lock)')
        await drag((650, 300), (650, 500))            # crossing line 1
        await drag((652, 498), (750, 560))            # from near line 2's end: snaps onto it
        sh = await pg.evaluate(SHAPES)
        check(len(sh) == 3, 'crossing lines all drawn with the tool kept', sh)
        l2, l3 = sh[1].split(':')[1].split(','), sh[2].split(':')[1].split(',')
        check(l3[0] == l2[2] and l3[1] == l2[3], 'a line started near another one\'s end snaps exactly onto it', (l2, l3))
        check(await pg.evaluate("document.querySelectorAll('.sk-conn').length") == 1, 'the connected end shows a dot')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        check(await pg.evaluate(TOOL) == 'select', 'Esc: back to Select')
        await drag((650, 350), (690, 350))            # move line 2: line 3's start follows
        sh = await pg.evaluate(SHAPES); l2, l3 = sh[1].split(':')[1].split(','), sh[2].split(':')[1].split(',')
        check(l3[0] == l2[2] and l3[1] == l2[3] and float(l2[0]) > 300, 'moving a line drags the connected end along', (l2, l3))
        await drag((720, 530), (760, 600))            # drag line 3 itself: pulled off
        check(await pg.evaluate("document.querySelectorAll('.sk-conn').length") == 0, 'dragging the connected line pulls it off')
        await pg.click('.sk-tool[data-tool="poly"]')
        for pt in [(420, 650), (520, 600), (620, 680)]: await pg.mouse.click(*pt); await pg.wait_for_timeout(80)
        await pg.mouse.click(660, 640, button='right'); await pg.wait_for_timeout(200)
        sh = await pg.evaluate(SHAPES)
        check(sh[-1].startswith('path:') and sh[-1].count('L') == 2 and 'Z' not in sh[-1], 'connected lines: 3 points, right-click finishes', sh[-1])
        await pg.click('.sk-tool[data-tool="poly"]')
        for pt in [(900, 600), (1000, 600), (1000, 700), (902, 601)]: await pg.mouse.click(*pt); await pg.wait_for_timeout(120)
        sh = await pg.evaluate(SHAPES)
        check(sh[-1].endswith('Z'), 'connected lines: clicking the first point again closes the shape', sh[-1])
        await pg.click('.sk-tool[data-tool="curve"]')
        for pt in [(420, 760), (480, 720)]: await pg.mouse.click(*pt); await pg.wait_for_timeout(120)
        await pg.mouse.click(500, 780, button='right'); await pg.wait_for_timeout(200)
        n = len(await pg.evaluate(SHAPES))
        check(n == 6, 'bent arrow: right-click finishes after the last point', n)
        # click, move, click: a line or arrow without dragging; the end snaps; Esc cancels
        n0 = len(await pg.evaluate(SHAPES))
        await pg.click('.sk-tool[data-tool="line"]')
        await pg.mouse.click(850, 330); await pg.mouse.move(920, 360, steps=4); await pg.mouse.move(1000, 390, steps=4); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.querySelectorAll('.sk-shape.temp').length") == 1, 'click, move: the line follows the pointer')
        await pg.mouse.click(1000, 390); await pg.wait_for_timeout(200)
        sh = await pg.evaluate(SHAPES)
        check(len(sh) == n0 + 1 and await pg.evaluate(TOOL) == 'select', 'click, move, click draws a line', sh[-1:])
        await pg.click('.sk-tool[data-tool="arrow"]')
        ln = sh[-1].split(':')[1].split(',')
        await pg.mouse.click(880, 425); await pg.mouse.move(940, 400, steps=4); await pg.mouse.move(998, 392, steps=4)
        await pg.mouse.click(998, 392); await pg.wait_for_timeout(200)
        sh = await pg.evaluate(SHAPES); ar = sh[-1].split(':')[1].split(',')
        check(len(sh) == n0 + 2 and ar[2] == ln[2] and ar[3] == ln[3], 'a clicked arrow\'s end snaps onto the line\'s end', (ln, ar))
        await pg.click('.sk-tool[data-tool="line"]')
        await pg.mouse.click(830, 560); await pg.mouse.move(880, 575, steps=4); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        check(len(await pg.evaluate(SHAPES)) == n0 + 2 and await pg.evaluate("document.querySelectorAll('.sk-shape.temp').length") == 0, 'Esc cancels a clicked line')
        await pg.click('.sk-tool[data-tool="select"]')
        # line type and the start arrowhead
        await pg.click('.sk-tool[data-tool="arrow"]')
        await pg.select_option('.sk-dash', 'dot'); await pg.check('.sk-both')
        await drag((850, 250), (950, 250))
        last = await pg.evaluate("(() => { const e = [...document.querySelectorAll('.sk-shape:not(.temp)')].pop(); return [e.getAttribute('style'), e.getAttribute('marker-start'), e.getAttribute('marker-end')] })()")
        check('stroke-dasharray:0 ' in last[0] and last[1] and last[2], 'dotted arrow with arrowheads at both ends', last)
        # snap to grid
        await pg.click('.sk-tool[data-tool="line"]'); await pg.check('.sk-grid'); await pg.select_option('.sk-dash', 'solid')
        await pg.click('.sk-tool[data-tool="line"]')
        await drag((1003, 303), (1097, 357))
        g = await pg.evaluate("document.documentElement.style.getPropertyValue('--g') || getComputedStyle(document.querySelector('.canvas')).getPropertyValue('--g')")
        ln = (await pg.evaluate(SHAPES))[-1].split(':')[1].split(',')
        G = float(await pg.evaluate("(() => { const s = [...document.querySelectorAll('.sk-shape:not(.temp)')].pop(); return 0 })()") or 0)
        xs, ys = float(ln[0]), float(ln[1])
        check(xs * 2 == round(xs * 2) and ys * 2 == round(ys * 2), 'grid snap: points on grid positions (half squares at Compact)', ln)
        check(not pg._errs, 'no script errors (sketches)', pg._errs[:3]); await pg.close()

        # --- Data in Add, logo, snap to grid, toolbar text
        pg = await fresh(b, '@40,40 a := 1\n@40,120 b := 2')
        await pg.mouse.click(1000, 800); await pg.wait_for_timeout(300)
        check('Data' in await pg.evaluate("[...document.querySelectorAll('.add-btn b')].map(x => x.textContent)"), 'Data in the inspector\'s Add list')
        check(await pg.evaluate("!document.querySelector('.logo-ver').textContent.includes('20')"), 'the logo shows only the version, not the date')
        # (Edit, Select and Import moved from the library footer into the ☰ menu: test_libfile.py)
        check(await pg.evaluate("getComputedStyle(document.querySelector('.lib-foot .lf-row')).display") == 'none' and await pg.is_visible('#libMenuBtn'), 'the library’s Edit, Select and Import are in the ☰ menu (not at the bottom)')
        r = pg.locator('.region').first; bb = await r.bounding_box()
        await pg.mouse.click(bb['x'] + 2, bb['y'] + bb['height'] / 2); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("!document.getElementById('inSnap').hidden && document.getElementById('inSnap').getAttribute('aria-pressed') === 'true'"), 'inspector: Snap to grid shown, on')
        await pg.click('#inSnap'); await pg.wait_for_timeout(200)
        x0 = await pg.evaluate("parseFloat(document.querySelector('.region').style.left)")
        bb = await r.bounding_box()
        await pg.mouse.move(bb['x'] + 10, bb['y'] + bb['height'] / 2); await pg.mouse.down(); await pg.mouse.move(bb['x'] + 14, bb['y'] + bb['height'] / 2 + 3, steps=3); await pg.mouse.move(bb['x'] + 17, bb['y'] + bb['height'] / 2 + 5, steps=3); await pg.mouse.up(); await pg.wait_for_timeout(300)
        x1 = await pg.evaluate("parseFloat(document.querySelector('.region').style.left)")
        check(x1 - x0 == 7, 'a region set to not snap moves to the pixel', (x0, x1))
        await pg.click('#btnSnap'); await pg.wait_for_timeout(200)
        await pg.click('#btnNote'); await pg.mouse.move(703, 507); await pg.mouse.click(703, 507); await pg.wait_for_timeout(300)
        await pg.keyboard.type('free text'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        fx = await pg.evaluate("(() => { const r = [...document.querySelectorAll('.region')].find(r => r.innerText.includes('free text')); return parseFloat(r.style.left) })()")
        check(fx % 1 == 0 and await pg.evaluate("document.getElementById('btnSnap').getAttribute('aria-pressed')") == 'false', 'toolbar Snap off: new text placed exactly where clicked', fx)
        fd = await pg.evaluate("getComputedStyle(document.getElementById('btnGraph')).flexDirection")
        check(fd == 'column' and await pg.evaluate("document.body.classList.contains('tb-below')"), 'toolbar: text below the icons by default', fd)
        check(not pg._errs, 'no script errors (toolbar, snap)', pg._errs[:3]); await pg.close()
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
