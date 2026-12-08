# CalcGineer with no network at all: it starts, calculates, and the typeset editor, PDF export and Excel reading
# all work from the libraries built into the file.        python3 test_offline.py
import asyncio, os, sys, base64
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import test_typeset as T
bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '   got: ' + repr(got)))
    if not ok: bad += 1

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        asked = []
        async def block(route):
            if not route.request.url.startswith('file:') and not route.request.url.startswith('data:') and not route.request.url.startswith('blob:'):
                asked.append(route.request.url); await route.abort()
            else: await route.continue_()
        await ctx.route('**/*', block)
        await ctx.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(T.PAGE)
        await pg.wait_for_function('window.__cgStarted === true', timeout=30000)
        await pg.wait_for_timeout(500)
        check(await pg.evaluate("!!window.math && !!window.katex"), 'math.js and KaTeX are there without a network')
        fam = await pg.evaluate("document.fonts.check('16px Archivo') && document.fonts.check('16px \"JetBrains Mono\"')")
        check(fam, 'Archivo and JetBrains Mono are built in')
        await T.sheet(pg, '@40,40 A_c := pi*(20 mm)^2/4 = mm^2')
        got = await T.texts(pg)
        await pg.wait_for_timeout(400)
        res = await pg.evaluate("[...document.querySelectorAll('.region .render')].map(r => r.textContent).join(' | ')")
        check('314.159' in res, 'a calculation works offline', res)
        # each built-in library on demand
        ok = await pg.evaluate("""async () => { const out = {};
          for (const [u, g] of [[JSPDF_URL, () => window.jspdf], ['https://cdn.jsdelivr.net/npm/xlsx@0.20.3/dist/xlsx.full.min.js', () => window.XLSX]]) {
            try { await window.__cgLoadScript(u); out[u.split('/').pop()] = !!g(); } catch (e) { out[u] = String(e); } }
          return out; }""")
        check(all(v is True for v in ok.values()), 'jsPDF and SheetJS start from the file', ok)
        ver = await pg.evaluate("window.XLSX && window.XLSX.version")
        check(ver == '0.20.3', 'SheetJS is 0.20.3', ver)
        # an Excel file written and read back with the built-in SheetJS
        rows = await pg.evaluate("""() => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['F', 'L'], [1, 2], [3, 4]]), 'S');
          const a = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }); const w2 = XLSX.read(a, { type: 'array' }); return XLSX.utils.sheet_to_json(w2.Sheets.S, { header: 1 }); }""")
        check(rows == [['F', 'L'], [1, 2], [3, 4]], 'SheetJS writes and reads an Excel file', rows)
        # the typeset editor with its fonts
        await T.set_editor(pg, 'typeset')
        await T.sheet(pg, '@40,40 a_q := 1')
        await T.type_at(pg, 60, 200, ['x_t', '{ArrowRight}', ':', '12/4'])
        mf = await pg.evaluate("!!document.querySelector('math-field') && window.MathfieldElement && window.MathfieldElement.fontsDirectory === null")
        check(mf, 'the typeset editor starts from the file and fetches no fonts', mf)
        await pg.wait_for_timeout(600)
        kf = await pg.evaluate("document.fonts.check('16px KaTeX_Main') && document.fonts.check('italic 16px KaTeX_Math')")
        check(kf, 'its KaTeX fonts are there', kf)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=os.path.join(HERE, 'test-out', 'offline.png'))
        # an exam file made here: also complete, and it works with no network
        ex = await pg.evaluate("window.__cgBuildExam({ v: 1, id: 'ex-off', name: 'Offline exam', course: 'Mek', created: '2026-11-10', formulas: [], coolprop: false, allowImport: true, allowImages: true, sheet: { header: { project: 'Offline exam', subject: '', by: '', date: '' }, regions: [{ text: 'r_e := 3 mm', x: 40, y: 40 }, { text: 'A_e := pi*r_e^2 = mm^2', x: 40, y: 80 }] } })")
        check('googleapis' not in ex and 'id="cgVendor"' in ex and 'id="cgMath"' in ex and 'id="cgFonts"' in ex, 'the exam file has the libraries and fonts inside', len(ex))
        open(os.path.join(HERE, 'test-out', 'offline-exam.html'), 'w', encoding='utf-8').write(ex)
        pe = await ctx.new_page(); perr = []
        pe.on('pageerror', lambda e: perr.append(str(e)))
        await pe.goto('file://' + os.path.join(HERE, 'test-out', 'offline-exam.html'))
        await pe.wait_for_function('window.__cgStarted === true', timeout=30000)
        await pe.wait_for_timeout(800)
        er = await pe.evaluate("[...document.querySelectorAll('.region .render')].map(r => r.textContent).join(' | ')")
        check('28.274' in er, 'the exam file calculates with no network', er)
        tl = await pe.evaluate("(async () => { try { await window.__cgLoadScript('x/mathlive.min.js'); return !!window.MathfieldElement; } catch (e) { return String(e); } })()")
        check(tl is True, 'the exam file has the typeset editor', tl)
        check(not perr, 'no errors in the exam file', perr)
        check(not asked, 'nothing was asked of the network', asked[:5])
        check(not errs, 'no page errors', errs)
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)
asyncio.run(main())
