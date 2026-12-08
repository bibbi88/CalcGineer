# Every palette button gives the same line in the text editor and the typeset editor (takes a few minutes).  python3 test_palette.py
# every palette button on a fresh line "q_z := " in the text editor and in the typeset editor; prints both lines
import asyncio, sys, re, json
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_typeset import setup, sheet, texts
from playwright.async_api import async_playwright
async def run(pg, typeset):
    out = {}
    await sheet(pg, '@40,40 a_z := 2\n@40,100 q_z := 1')
    await pg.click('.region >> nth=1'); await pg.wait_for_timeout(300)
    tabs = await pg.evaluate("[...document.querySelectorAll('.pal-tabs button')].map(b => b.textContent.trim())")
    await pg.keyboard.press('Escape')
    for ti, tab in enumerate(tabs):
        k = 0
        while True:
            await sheet(pg, '@40,40 a_z := 2\n@40,100 q_z := 1')
            await pg.click('.region >> nth=1')   # one click: the editor chosen in Settings
            await pg.wait_for_timeout(200)
            # empty the formula after :=
            if typeset:
                await pg.evaluate("(() => { const p = document.querySelector('.region.editing input.code'); p.value = 'q_z := '; p._typeset.focus(); })()")
            else:
                await pg.evaluate("(() => { const p = document.querySelector('.region.editing input.code'); p.value = 'q_z := '; p.focus(); p.setSelectionRange(p.value.length, p.value.length); p.dispatchEvent(new Event('input')); })()")
            await pg.evaluate("t => { const b = [...document.querySelectorAll('.pal-tabs button')].find(x => x.textContent.trim() === t); b && b.click(); }", tab)
            await pg.wait_for_timeout(80)
            await pg.evaluate("(() => { const b = document.getElementById('banner'); if (b) b.innerHTML = ''; })()")
            info = await pg.evaluate("k => { const bs = [...document.querySelectorAll('.pal button')]; const b = bs[k]; if (!b) return null; const lbl = b.textContent.trim(); b.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true})); b.click(); return lbl; }", k)
            if info is None: break
            await pg.wait_for_timeout(150)
            flash = await pg.evaluate("(document.getElementById('banner') || {}).textContent || ''")
            await pg.evaluate("document.querySelectorAll('.mat-pop').forEach(p => p.remove())")
            line = await pg.evaluate("(() => { const p = document.querySelector('.region.editing input.code'); return p ? p.value : '(not editing)'; })()")
            out[(tab, k)] = (info, line, flash[:80])
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
            k += 1
    return out
async def main():
    async with async_playwright() as p:
        b, pg, errs = await setup(p)
        from test_typeset import set_editor
        await set_editor(pg, 'text')
        text = await run(pg, False)
        await set_editor(pg, 'typeset')
        ts = await run(pg, True)
        canon = lambda t: re.sub(r'\(\)', '', re.sub(r'[\s□]+', '', t or ''))
        # the same in effect: ÷ and a⁄b make a real fraction in the typeset editor, ′ and ' are the same prime
        OK_DIFF = {('÷', 'q_z:=/'), ('a⁄b', 'q_z:=/'), ('f′(x)', "q_z:='")}
        same = bad = 0
        for key in text:
            a = text[key]; c = ts.get(key, ('', '', ''))
            if canon(a[1]) == canon(c[1]) or (a[0], canon(c[1])) in OK_DIFF or a[1] == '(not editing)': same += 1; continue
            bad += 1
            print('FAIL %-20s %-24s text: %-32s typeset: %-32s %s' % (key[0], a[0][:24], a[1], c[1], c[2]))
        print('same', same, 'of', len(text))
        if errs: print('FAIL script errors:', errs[:3]); bad += 1
        await b.close()
        print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
        sys.exit(1 if bad else 0)
asyncio.run(main())
