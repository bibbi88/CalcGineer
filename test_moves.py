# ← → to the formula beside, Space selecting a whole bracket in the typeset editor, and an
# empty subscript shown as a red box (never as LaTeX source).                    python3 test_moves.py
import asyncio, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import test_typeset as T
import test_robust as R
bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '   got: ' + repr(got)))
    if not ok: bad += 1
EDITING = "(() => { const r = document.querySelector('.region.editing'); return r ? (r.querySelector('.render') || {}).textContent || r.dataset.id : null; })()"
EDIT_ID = "(() => { const r = document.querySelector('.region.editing'); return r ? r.dataset.id : null; })()"
async def ids(pg): return await pg.evaluate("[...document.querySelectorAll('.region')].map(r => r.dataset.id)")

async def main():
    async with async_playwright() as p:
        errs = []
        b, ctx = await R.context(p)
        pg = await R.page(ctx, errs)
        for kind in ['text', 'typeset']:
            await T.set_editor(pg, kind)
            # 1. three formulas on one row and one below
            await T.sheet(pg, '@40,40 a_l := 1\n@240,40 b_m := 2\n@440,40 c_r := 3\n@40,120 d_b := 4')
            rid = await ids(pg)
            box = await pg.locator('.region').nth(1).bounding_box()
            await pg.mouse.click(box['x'] + box['width'] - 4, box['y'] + box['height'] / 2); await pg.wait_for_timeout(400)
            await pg.keyboard.press('End'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(400)
            check(await pg.evaluate(EDIT_ID) == rid[2], kind + ': → at the end goes to the formula on the right')
            await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(400)
            check(await pg.evaluate(EDIT_ID) == rid[1], kind + ': ← at the start goes back to the formula on the left')
            await pg.keyboard.press('Home'); await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(400)
            check(await pg.evaluate(EDIT_ID) == rid[0], kind + ': and on to the first one')
            await pg.keyboard.press('Home'); await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(300)
            check(await pg.evaluate(EDIT_ID) == rid[0], kind + ': nothing further left: it stays')
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
            # 4. an empty subscript: a red box and an error, never LaTeX source
            await T.sheet(pg, '@40,40 p_1 := 100 bar\n@40,80 A_1 := 3117.245 mm^2\n@40,120 F_ := p_1*A_1 = kN\n@40,160 G := F_ + 1 kN =')
            await pg.wait_for_timeout(400)
            r = await pg.evaluate("[...document.querySelectorAll('.region .render')].map(x => { const c = x.cloneNode(true); c.querySelectorAll('annotation').forEach(a => a.remove()); return c.textContent; })")
            check(not any('\\' in x for x in r), kind + ': no LaTeX source shown', r)
            err = await pg.evaluate("(() => { const reg = [...document.querySelectorAll('.region')][2]; return [reg.className, !!reg.querySelector('.errc'), reg.querySelector('.render').textContent]; })()")
            check('err' in err[0] and err[1] and '31.17' in err[2], kind + ': F_ is shown red with the box, and worked out', err)
        # the empty subscript typed in the typeset editor: F_ keeps it, nothing moves to another name
        await T.sheet(pg, '@40,40 p_1 := 100 bar\n@40,80 A_1 := 3117.245 mm^2')
        await T.type_at(pg, 60, 200, ['F_', '{ArrowRight}', ':', 'p_1', '{ArrowRight}', '*', 'A_1', '{ArrowRight}', '=', '{Enter}'])
        await pg.wait_for_timeout(400)
        got = await T.texts(pg)
        check(any(g.replace(' ', '') == 'F_:=p_1*A_1=' for g in got), 'typeset: F with an empty subscript stays F_, A_1 stays A_1', got)
        # 3. typeset: Space after a bracket selects all of it, then the factor before; / divides that
        await T.set_editor(pg, 'typeset')
        await T.sheet(pg, '@40,40 D := 50 mm\n@40,80 d := 20 mm\n@40,140 A_2 := pi*(D^2-d^2)')
        reg = pg.locator('.region').nth(2); bb = await reg.bounding_box()
        await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(500)
        await pg.keyboard.press('End')
        sel = []
        for k in range(2):
            await pg.keyboard.press(' '); await pg.wait_for_timeout(250)
            sel.append(await pg.evaluate("(() => { const m = document.querySelector('math-field'); return m.getValue(m.selection, 'latex').replace(/\\\\textcolor\\{#0b5a2e\\}\\{(\\\\pi|g|e)\\}/g, '$1'); })()"))
        check(sel[0].startswith('\\left(') and sel[0].endswith('\\right)') and sel[1].startswith('\\pi'), 'typeset: Space selects the bracket, then π·(…)', sel)
        await pg.keyboard.type('/4', delay=60); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        got = await T.texts(pg)
        check(any(g.replace(' ', '') in ('A_2:=(pi*(D^2-d^2))/4', 'A_2:=pi*(D^2-d^2)/4') for g in got), 'typeset: then /4 puts all of it over 4', got)
        # the selection is drawn (MathLive draws it only once it has found all its built-in fonts)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        await T.sheet(pg, '@40,40 D := 50 mm\n@40,80 d := 20 mm\n@40,140 A_3 := pi*(D^2-d^2)/4 + D*d')
        reg = pg.locator('.region').nth(2); bb = await reg.bounding_box()
        await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
        await pg.keyboard.press('End'); await pg.keyboard.press('Shift+ArrowLeft'); await pg.keyboard.press('Shift+ArrowLeft'); await pg.wait_for_timeout(300)
        shade = await pg.evaluate("(() => { const m = document.querySelector('math-field'); return [...m.shadowRoot.querySelectorAll('.ML__selection')].map(e => getComputedStyle(e).backgroundColor); })()")
        check(len(shade) > 0 and all(c != 'rgba(0, 0, 0, 0)' for c in shade), 'typeset: a selection is shaded', shade)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # removing one bracket removes its partner, the inside stays
        PLACE = "w => { const m = document.querySelector('math-field'), md = m._mathfield.model; let L = null; for (let q = 1; q <= md.lastOffset; q++) if (md.at(q).type === 'leftright') L = md.at(q); m.position = w === 'inside(' ? md.offsetOf(L.body[0]) : w === 'before(' ? md.offsetOf(L.leftSibling) : w === 'after)' ? md.offsetOf(L) : md.offsetOf(L.body[L.body.length - 1]); }"
        for where, key in [('after)', 'Backspace'), ('inside(', 'Backspace'), ('before(', 'Delete'), ('inside)', 'Delete')]:
            await T.sheet(pg, '@40,40 b := 1\n@40,80 c := 2\n@40,140 a_x := 3*(b+c)')
            reg = pg.locator('.region').nth(2); bb = await reg.bounding_box()
            await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
            await pg.evaluate(PLACE, where); await pg.keyboard.press(key); await pg.wait_for_timeout(200)
            await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
            got = await T.texts(pg)
            check(any(g.replace(' ', '') == 'a_x:=3*b+c' for g in got), 'typeset: ' + key + ' ' + where + ' removes both brackets', got)
        # with a selection, ) wraps it in brackets just as ( does
        for key in ['(', ')']:
            await T.sheet(pg, '@40,40 D := 50 mm\n@40,80 d := 20 mm\n@40,140 A_5 := D^2-d^2')
            reg = pg.locator('.region').nth(2); bb = await reg.bounding_box()
            await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
            await pg.evaluate("() => { const m = document.querySelector('math-field'); let k = 0; while (k < m.lastOffset && !/coloneq\\s*$/.test(m.getValue(0, k, 'latex'))) k++; m.selection = { ranges: [[k, m.lastOffset]], direction: 'forward' }; }")
            await pg.keyboard.type(key); await pg.wait_for_timeout(200)
            await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
            got = await T.texts(pg)
            check(any(g.replace(' ', '') == 'A_5:=(D^2-d^2)' for g in got), 'typeset: a selection and ' + key + ' puts it in brackets', got)
        # with a selection, + − × put it in brackets with the operator after it; the cursor waits in the box
        for key, want in [('-', 'A_6:=pi*(D^2-d^2-2mm)'), ('+', 'A_6:=pi*(D^2-d^2+2mm)'), ('*', 'A_6:=pi*((D^2-d^2)*2mm)')]:
            await T.sheet(pg, '@40,40 D := 50 mm\n@40,80 d := 20 mm\n@40,140 A_6 := pi*D^2-d^2')
            reg = pg.locator('.region').nth(2); bb = await reg.bounding_box()
            await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
            await pg.evaluate("() => { const m = document.querySelector('math-field'); let k = 0; while (k < m.lastOffset && !/cdot\\s*$/.test(m.getValue(0, k, 'latex'))) k++; m.selection = { ranges: [[k, m.lastOffset]], direction: 'forward' }; }")
            await pg.keyboard.press(key); await pg.wait_for_timeout(200)
            await pg.keyboard.type('2mm', delay=40); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
            got = await T.texts(pg)
            check(any(g.replace(' ', '') == want for g in got), 'typeset: a selection and ' + key + ' gives ' + want, got)
        # Space from inside a bracket: d² (also from d|²), D²−d², (D²−d²), π·(D²−d²)
        PLACE2 = """w => { const m = document.querySelector('math-field'), md = m._mathfield.model; let L = null; for (let q = 1; q <= md.lastOffset; q++) if (md.at(q).type === 'leftright') L = md.at(q);
          if (w === 'end') { m.position = md.offsetOf(L.body[L.body.length - 1]); return; }
          for (let q = md.offsetOf(L.body[0]); q <= md.offsetOf(L); q++) { const a = md.at(q); if (a && a.value === 'd') { m.position = md.offsetOf(a.parent && a.parent.type === 'group' ? a.parent : a); return; } } }"""
        for where in ['end', 'd|^2']:
            await T.sheet(pg, '@40,40 D := 50 mm\n@40,80 d := 20 mm\n@40,140 A_m := pi*(D^2-d^2)')
            reg = pg.locator('.region').nth(2); bb = await reg.bounding_box()
            await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
            await pg.evaluate(PLACE2, where)
            seq = []
            for k in range(4):
                await pg.keyboard.press(' '); await pg.wait_for_timeout(200)
                seq.append(await pg.evaluate("(() => { const m = document.querySelector('math-field'); return m.getValue(m.selection, 'latex').replace(/\\\\textcolor\\{#0b5a2e\\}\\{(\\\\pi|g|e)\\}/g, '$1').replace(/[{}]/g, ''); })()"))
            check(seq == ['d^2', 'D^2-d^2', '\\left(D^2-d^2\\right)', '\\pi\\cdot\\left(D^2-d^2\\right)'], 'typeset: Space from ' + where + ': d², D²−d², (D²−d²), π·(D²−d²)', seq)
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # empty brackets typed and removed at once, without leaving the formula
        await T.sheet(pg, '@40,40 x_q := 1')
        await T.type_at(pg, 60, 200, ['A_minus', '{ArrowRight}', '(', '{Backspace}', ':', '2', '{Enter}'])
        got = await T.texts(pg)
        check(any(g.replace(' ', '') == 'A_minus:=2' for g in got), 'typeset: empty brackets go with one Backspace', got)
        await T.set_editor(pg, 'text')
        for key, want in [('-', 'A_6:=pi*(D^2-d^2-2mm)'), ('*', 'A_6:=pi*((D^2-d^2)*2mm)')]:
            await T.sheet(pg, '@40,40 D := 50 mm\n@40,80 d := 20 mm\n@40,140 A_6 := pi*D^2-d^2')
            reg = pg.locator('.region').nth(2); bb = await reg.bounding_box()
            await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
            await pg.keyboard.press('End')
            for _ in range(3): await pg.keyboard.press('Shift+Space'); await pg.wait_for_timeout(120)
            selt = await pg.evaluate("(() => { const i = document.activeElement; const v = i._raw ? i._raw() : i.value; return v.slice(i.selectionStart, i.selectionEnd); })()")
            await pg.keyboard.press(key); await pg.wait_for_timeout(200)
            await pg.keyboard.type('2 mm', delay=40); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
            got = await T.texts(pg)
            sa = selt.replace(' ', '').replace('π', 'pi')
            exp = '(' + (('(' + sa + ')') if key == '*' else sa) + key + '2mm)'
            check(len(sa) > 0 and any(exp in g.replace(' ', '') for g in got), 'text: a selection (' + selt + ') and ' + key + ' gives ' + exp, got)
        # a click puts the cursor where it was clicked: in the name, or at the end past the formula
        for kind in ['typeset', 'text']:
            await T.set_editor(pg, kind)
            await T.sheet(pg, '@40,40 F_ext := 1\n@40,120 b := F_ext + 2')
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            bb = await pg.locator('.region').nth(1).bounding_box()
            await pg.mouse.click(bb['x'] + 6, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(300)
            pos = await pg.evaluate("(() => { const e = document.querySelector('.region.editing'); const m = e.querySelector('math-field'); return m ? m.position : e.querySelector('input.code').selectionStart; })()")
            check(pos == 0, kind + ': a click at the start of the name puts the cursor there', pos)
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
            bb = await pg.locator('.region').nth(0).bounding_box()
            await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(300)
            end = await pg.evaluate("(() => { const e = document.querySelector('.region.editing'); const m = e.querySelector('math-field'); return m ? m.position === m.lastOffset : e.querySelector('input.code').selectionStart === e.querySelector('input.code').value.length; })()")
            check(end, kind + ': a click past the formula puts it at the end')
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # brackets are shown as in the typeset editor, and the editor gives back the same: the sheet shows what was typed
        for L in [r'f\coloneq\pi\cdot\frac{\left(D^2-d^2\right)}{4}', r'A\coloneq\pi\cdot\left(\frac{D^2-d^2}{4}\right)', r'B\coloneq2\cdot\frac{a}{b}+c', r'C\coloneq\left(\frac{a}{b}\right)^2']:
            got = await pg.evaluate("""L => { const t = CGTex.fromLatex(L); const L2 = CGTex.toLatex(t); return [t, L2, CGTex.fromLatex(L2)]; }""", L)
            norm = lambda x: x.replace(' ', '').replace('{', '').replace('}', '')
            check(got[0] == got[2] and norm(got[1]) == norm(L), 'typeset ⇄ text keeps the brackets as typed: ' + L, got)
        await T.sheet(pg, '@40,40 D := 50 mm\n@40,80 d := 20 mm\n@40,120 f := π*(((D^2-d^2))/4)\n@40,160 A := π*(((D^2-d^2)/4)) =')
        ann = await pg.evaluate("[...document.querySelectorAll('.region .render annotation')].map(a => a.textContent.replace(/\\s+/g, '').replace(/\\\\textcolor\\{#0b0c0d\\}\\{(\\\\pi)\\}/g, '$1'))")   # (π in the constants' colour)
        check(r'\pi\cdot\frac{\left({{D}}^{2}-{{d}}^{2}\right)}{4}' in ann[2] and r'\pi\cdot\left(\frac{{{D}}^{2}-{{d}}^{2}}{4}\right)' in ann[3], 'the sheet shows the brackets as typed, no more', ann[2:4])
        # Space in a fraction's top: one name more to the left each time, then all of it, then the fraction
        await T.set_editor(pg, 'typeset')
        await T.sheet(pg, '@40,140 A := (π*D^2-d^2)/4')
        bb = await pg.locator('.region').nth(0).bounding_box()
        await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
        await pg.evaluate("""() => { const m = document.querySelector('.region.editing math-field'); const md = m._mathfield.model;
          let f = null; for (let k = 0; k <= m.lastOffset; k++) { const a = md.at(k); if (a && a.type === 'genfrac') { f = a; break; } }
          m.position = md.offsetOf(f.above[f.above.length - 1]); }""")
        seq = []
        for k in range(4):
            await pg.keyboard.press(' '); await pg.wait_for_timeout(200)
            seq.append(await pg.evaluate("(() => { const m = document.querySelector('.region.editing math-field'); return m.getValue(m.selection, 'latex').replace(/\\\\textcolor\\{#0b5a2e\\}\\{(\\\\pi|g|e)\\}/g, '$1').replace(/[{}]/g, ''); })()"))
        check(seq == ['d^2', 'D^2-d^2', '\\pi\\cdotD^2-d^2', '\\frac\\pi\\cdotD^2-d^24'], 'Space in a fraction: d², D²−d², π·D²−d², the fraction', seq)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # picking a name from the list while typing its subscript (A_mi|): the whole name is replaced, A_minus, not A_A_minus
        await T.sheet(pg, '@40,40 A_minus := 5 mm^2\n@40,80 p := 6 bar')
        await pg.keyboard.press('Escape')
        await T.type_at(pg, 60, 200, ['F_cyl', '{ArrowRight}', ':=p*A_mi'])
        await pg.wait_for_timeout(400)
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        lt = await pg.evaluate("(() => { const m = document.querySelector('.region.editing math-field'); return m && m.getValue('latex'); })()")
        check(lt == 'F_{cyl}\\coloneq p\\cdot A_{minus}', 'a name picked in its subscript replaces the whole name', lt)
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')
        # Ctrl+− starts a subscript (as _), in both editors, and doesn't zoom while typing
        for kind in ['typeset', 'text']:
            await T.set_editor(pg, kind)
            await T.sheet(pg, '@40,40 a := 1')
            await pg.keyboard.press('Escape')
            await T.type_at(pg, 60, 200, ['F', '{Control+Minus}', 'cyl', '{ArrowRight}' if kind == 'typeset' else '', ':=2', '{Enter}'])
            got = [await T.texts(pg), await pg.evaluate("document.getElementById('zoomLbl').textContent")]
            check(got == [['a := 1', 'F_cyl := 2'], '100 %'], kind + ': Ctrl+− starts a subscript, no zoom', got)
        await T.set_editor(pg, 'typeset')
        # the zoom slider at the foot of the inspector: in view, and it zooms
        zb = await pg.locator('#inZoom').bounding_box(); vh = await pg.evaluate("innerHeight")
        check(zb and zb['y'] + zb['height'] <= vh + 1 and zb['y'] > vh - 80, 'the zoom slider is at the foot of the inspector, in view', zb)
        await pg.evaluate("(() => { const r = document.getElementById('izRange'); r.value = 150; r.dispatchEvent(new Event('input')); })()"); await pg.wait_for_timeout(200)
        zl = await pg.evaluate("[document.getElementById('izLbl').textContent, document.getElementById('zoomLbl').textContent]")
        await pg.click('#izLbl'); await pg.wait_for_timeout(200)
        check(zl == ['150 %', '150 %'] and await pg.evaluate("document.getElementById('zoomLbl').textContent") == '100 %', 'the slider zooms the sheet; its label goes back to 100 %', zl)
        # the formula bar at the top: clicking a formula doesn't move the sheet
        await pg.evaluate("document.getElementById('setFbar').value = 'top'; document.getElementById('setFbar').dispatchEvent(new Event('change'))")
        await pg.wait_for_timeout(300)
        top = lambda: pg.evaluate("Math.round(document.querySelector('.region').getBoundingClientRect().top)")
        y0 = await top()
        bb = await pg.locator('.region').nth(0).bounding_box()
        await pg.mouse.click(bb['x'] + 8, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
        y1 = await top()
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        check(y0 == y1 == await top(), 'formula bar on top: the sheet stays where it is when a formula is clicked', [y0, y1])
        await pg.evaluate("document.getElementById('setFbar').value = 'inspector'; document.getElementById('setFbar').dispatchEvent(new Event('change'))")
        check(not errs, 'no page errors', errs)
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)
asyncio.run(main())
