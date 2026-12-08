# Pasting while typing in a formula (typeset editor):
# - a copied region into a formula with something in it is refused with a message; the formula stays as it was
# - a copied region into an empty new line is pasted there as a region
# - plain text from elsewhere (pi*D^2/4) is read as a formula, not letter by letter
# - copying part of a formula inside the editor and pasting it in another formula still works
# Run: python3 build.py && python3 test_paste.py
import asyncio, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
SHEET = '@40,40 D := 10 mm\n@40,100 A := pi*D^2/4 = mm^2\n@40,200 x := 2 + 3\n@40,260 y := 4'
TEXTS = "[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ''))"

async def main():
    bad = 0
    def check(ok, what, extra=''):
        nonlocal bad; bad += not ok; print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'])
        pg = await ctx.new_page()
        await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(PAGE)
        await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
        await pg.evaluate("document.getElementById('btnText').click()")
        await pg.fill('#srcArea', SHEET); await pg.click('#srcApply'); await pg.wait_for_timeout(600)
        regs = pg.locator('.region')
        async def edit(i):
            bb = await regs.nth(i).bounding_box()
            await pg.mouse.click(bb['x'] + bb['width'] - 3, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(400)
            await pg.keyboard.press('End')
        async def finish():
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.mouse.click(1000, 800); await pg.wait_for_timeout(400)
        mfval = "(() => { const m = document.querySelector('math-field'); return m ? m.getValue('latex') : null })()"

        # copy the region A
        await edit(1); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Control+c'); await pg.wait_for_timeout(200)
        n0 = await regs.count()

        # 1. into a formula with something in it: refused
        await edit(2)
        before = await pg.evaluate(mfval)
        await pg.keyboard.press('Control+v'); await pg.wait_for_timeout(400)
        after = await pg.evaluate(mfval)
        check(before == after, 'a copied region is not put inside a formula', after)
        msg = await pg.evaluate("document.body.innerText.includes('can’t go inside a formula')")
        check(msg, 'a message says how to paste it')
        await finish()
        check(await regs.count() == n0, 'nothing pasted on the sheet')
        t = await pg.evaluate(TEXTS)
        check(any(s.startswith('⠿𝑥≔2+3') or s.startswith('𝑥≔2+3') for s in t) and not any('error' in s.lower() for s in t), 'x := 2 + 3 unchanged, no errors', t)

        # 2. into an empty new line: pasted there as a region
        await pg.mouse.click(700, 650); await pg.wait_for_timeout(300)
        await pg.keyboard.type('q'); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(300)
        editing = await pg.evaluate("!!document.querySelector('.region.editing')")
        await pg.keyboard.press('Control+v'); await pg.wait_for_timeout(600)
        t = await pg.evaluate(TEXTS)
        check(await regs.count() == n0 + 1 and sum('78.54' in s for s in t) == 2, 'into an empty new line: pasted as a region (editing was ' + str(editing) + ')', t)
        await finish()

        # 3. plain text from elsewhere: read as a formula
        await pg.evaluate("navigator.clipboard.writeText('pi*D^2/4')")
        await edit(3)
        await pg.keyboard.type('*'); await pg.keyboard.press('Control+v'); await pg.wait_for_timeout(400)
        lt = await pg.evaluate(mfval)
        check(lt and '\\frac' in lt and 'pi*' not in lt and '^2' in lt, 'plain text typeset as a formula', lt)
        await pg.keyboard.type('='); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
        t = await pg.evaluate(TEXTS)
        check(any('314.159' in s for s in t), 'y := 4*pi*D^2/4 = 314.159 mm²', t)
        await finish()

        # 4. part of a formula copied inside the editor and pasted into another
        await edit(0)
        await pg.keyboard.press('Shift+ArrowLeft'); await pg.keyboard.press('Shift+ArrowLeft'); await pg.keyboard.press('Control+c'); await pg.wait_for_timeout(200)
        await finish()
        await edit(2)
        await pg.keyboard.press('End'); await pg.keyboard.type('+'); await pg.keyboard.press('Control+v'); await pg.wait_for_timeout(400)
        lt = await pg.evaluate(mfval)
        check(lt and 'mm' in lt[lt.rfind('+'):], 'a part copied in the editor (mm) pastes in another formula', lt)
        await finish()

        # 5. math copied in the typeset box, pasted into a text: as CalcGineer writes it, with braces outside {…}
        await edit(0)
        await pg.keyboard.press('Home'); await pg.keyboard.press('Shift+ArrowRight'); await pg.keyboard.press('Control+c'); await pg.wait_for_timeout(200)
        await finish()
        await pg.mouse.click(700, 500); await pg.wait_for_timeout(200)
        await pg.keyboard.type('"Size '); await pg.keyboard.press('Control+v'); await pg.wait_for_timeout(300)
        v = await pg.evaluate("document.querySelector('textarea.note-ed').value")
        check(v == '"Size {D}', 'a typeset copy pasted into text becomes {D}', v)
        await pg.evaluate("navigator.clipboard.writeText('$$ F_{cyl} $$')")
        await pg.keyboard.type(' and {'); await pg.wait_for_timeout(150); await pg.keyboard.press('Control+v'); await pg.keyboard.type('}'); await pg.wait_for_timeout(300)
        v = await pg.evaluate("document.querySelector('textarea.note-ed').value")
        check(v == '"Size {D} and {F_cyl}', 'inside {…} it goes in without extra braces, subscript kept', v)
        await finish()
        check(not errs, 'no script errors', str(errs[:3]))
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
