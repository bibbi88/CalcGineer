# Text with math boxes: {…} typed as MathLive boxes inside the line of text while editing.
# Run: python3 build.py && python3 test_notemath.py
import asyncio, os
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
NOTE = "(() => { const r = [...document.querySelectorAll('.region')].find(r => r.querySelector('.note-rich, .render .note')); return r })()"
async def fresh(b, sheet=''):
    pg = await b.new_page(viewport={'width': 1440, 'height': 900})
    await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
    pg._errs = []; pg.on('pageerror', lambda e: pg._errs.append(str(e)))
    await pg.goto(PAGE)
    await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
    await pg.evaluate("document.getElementById('btnText').click()")
    await pg.fill('#srcArea', sheet); await pg.click('#srcApply'); await pg.wait_for_timeout(500)
    return pg
async def text_of(pg, i):
    return await pg.evaluate(f"(() => {{ const s = document.getElementById('srcArea'); document.getElementById('btnText').click(); document.getElementById('btnText').click(); return s.value.split('\\n')[{i}] }})()")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await fresh(b, 'L := 2 m\n"The length is {L} and {\'L}')
        # open the text for editing
        box = await pg.evaluate("(() => { const r = [...document.querySelectorAll('.region')][1].getBoundingClientRect(); return [r.x + 30, r.y + r.height / 2] })()")
        await pg.mouse.dblclick(box[0], box[1]); await pg.wait_for_timeout(1500)
        info = await pg.evaluate("(() => { const r = document.querySelector('.note-rich'); return r ? { boxes: r.querySelectorAll('.nr-m math-field').length, text: r.innerText } : null })()")
        check(info and info['boxes'] == 2, 'editing a text: each {…} is a MathLive box', info)
        # type at the end: a new box with {
        await pg.keyboard.press('End'); await pg.keyboard.type(' and {'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("document.activeElement.tagName") == 'MATH-FIELD', '{ opens a math box and the caret is in it')
        await pg.keyboard.type('L/2', delay=60); await pg.keyboard.type('}'); await pg.keyboard.type(' end', delay=30); await pg.wait_for_timeout(300)
        raw = await pg.evaluate("[...document.querySelectorAll('textarea.note-ed')].map(t => t.value)[0]")
        check(raw and raw.startswith('"The length is {L} and {\'L} and {') and raw.endswith('} end') and 'L' in raw.split('and {')[-1], 'the text keeps the box as {…} and } leaves it', raw)
        # Esc ends; the value is worked out in the shown text
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        shown = await pg.evaluate("document.querySelectorAll('.region')[1].innerText.replace(/\\s+/g,' ')")
        check('2 m' in shown.replace(' ',' ') or '2m' in shown or '2' in shown, 'after Esc the text shows the values', shown)
        check(not await pg.evaluate("!!document.querySelector('.note-rich')"), 'the box editor is gone after editing')
        # Backspace in an empty box removes it
        await pg.mouse.dblclick(box[0], box[1]); await pg.wait_for_timeout(800)
        await pg.keyboard.press('End'); await pg.keyboard.type(' x{'); await pg.wait_for_timeout(200); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(200)
        raw = await pg.evaluate("document.querySelector('textarea.note-ed').value")
        check(raw.endswith(' end x'), 'Backspace in an empty box removes it', raw)
        # ← from the text enters a box; → at its end leaves it
        await pg.keyboard.press('Home')
        for _ in range(14): await pg.keyboard.press('ArrowRight')
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.activeElement.tagName") == 'MATH-FIELD', '→ beside a box goes into it')
        await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.activeElement.classList.contains('note-rich')"), '→ at the end of a box goes back to the text')
        # Enter ends editing
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        check(not await pg.evaluate("!!document.querySelector('.note-rich')"), 'Enter ends the editing')
        check(not pg._errs, 'no script errors', pg._errs[:3]); await pg.close()
        await b.close()
    print('FAILED' if bad else 'ALL OK', bad)
if __name__ == "__main__": asyncio.run(main())
