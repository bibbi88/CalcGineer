# Graph export: PNG, SVG and PDF from the inspector and the right-click menu.   python3 test_export.py
import asyncio, os, sys, base64
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import test_typeset as T
import test_robust as R
OUT = os.path.join(HERE, 'test-out'); os.makedirs(OUT, exist_ok=True)

bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '   got: ' + repr(got)))
    if not ok: bad += 1

async def main():
    async with async_playwright() as p:
        errs = []
        b, ctx = await R.context(p)
        pg = await R.page(ctx, errs)
        check(await pg.evaluate("document.getElementById('spacing').value") == 'compact', 'a new sheet uses the compact grid')
        await T.sheet(pg, '@40,40 sigma_0 := 2 MPa\n@40,80 F_ax(x) := sigma_0*sin(x)')
        await R.add_graph(pg)
        await pg.click('#inBody button:has-text("+ Add function")'); await pg.wait_for_timeout(300)
        await pg.evaluate("(() => { const ins = document.querySelectorAll('#inBody .gx-curve input.hl-input'); const i = ins[ins.length - 1]; i._setRaw('sigma_0*cos(x)'); i.dispatchEvent(new Event('input')); })()")
        await pg.wait_for_timeout(800)
        gid = await pg.evaluate("document.querySelector('.region.graph').dataset.id")
        check(await pg.locator('#inBody .gx-export button').count() == 4, 'inspector has PNG / SVG / PDF / Copy')
        await pg.evaluate("document.querySelector('#inBody .gx-export').scrollIntoView()"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=os.path.join(OUT, 'inspector.png'))
        svg = await pg.evaluate("id => window.__cgGraphBlob(id, 'svg')", gid)
        open(os.path.join(OUT, 'graph.svg'), 'w').write(svg)
        check(svg.startswith('<?xml') and 'class=' not in svg and 'var(' not in svg and '<path' in svg, 'SVG has no classes or CSS variables', svg[:200])
        check('σ' in svg and '(bar)' in svg, 'SVG keeps the Greek name and the unit')
        for fmt in ['png', 'pdf']:
            b64 = await pg.evaluate("""async (a) => { const bl = await window.__cgGraphBlob(a[0], a[1]); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; u.forEach(c => s += String.fromCharCode(c)); return btoa(s); }""", [gid, fmt])
            data = base64.b64decode(b64)
            open(os.path.join(OUT, 'graph.' + fmt), 'wb').write(data)
            check(len(data) > 2000 and data[:4] == (b'\x89PNG' if fmt == 'png' else b'%PDF'), fmt.upper() + ' made', len(data))
        api = await pg.evaluate("(() => { const p = new window.jspdf.jsPDF(); return ['setLineDashPattern','roundedRect','close','fillStroke','fill','stroke','clip','discardPath','setGState','GState','moveTo','lineTo','circle','setLineCap','setLineJoin','saveGraphicsState','restoreGraphicsState'].filter(f => typeof p[f] !== 'function'); })()")
        check(api == [], 'jsPDF has every drawing call used', api)
        # right-click menu lists the exports
        box = await pg.locator('.region.graph').bounding_box()
        await pg.mouse.click(box['x'] + 20, box['y'] + 20, button='right'); await pg.wait_for_timeout(300)
        txt = await pg.evaluate("[...document.querySelectorAll('.ctx-menu, .menu, [role=menu]')].map(m => m.textContent).join(' ')")
        check('Export as PDF' in txt and 'Copy as a picture' in txt, 'right-click menu has the exports', txt[:200])
        await pg.keyboard.press('Escape')
        # a download through the menu path
        async with pg.expect_download() as dl:
            await pg.evaluate("id => window.__cgExportGraph(id, 'pdf')", gid)
        d = await dl.value
        check(d.suggested_filename.endswith('.pdf') and 'graph' in d.suggested_filename, 'download gets a name', d.suggested_filename)
        check(not errs, 'no page errors', errs)
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)
asyncio.run(main())
