# Typing 20mm^2 on different keyboard layouts, in both editors, then selecting with Space.   python3 test_layouts.py
# Key events are sent as the browser gets them from the system (Chromium DevTools Input.*), with the browser language of
# that keyboard: US ^ is Shift+6; Swedish/Finnish/Norwegian/Danish ^ is a dead key (Shift + the key right of Å), German
# and French ^ are dead keys too; the ² key types the character ².
import asyncio, os, re, sys
from playwright.async_api import async_playwright
from test_typeset import sheet, set_editor, texts
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
VK = {'2': 50, '0': 48, 'm': 77, 'A': 65, ':': 186, 'Enter': 13, 'ArrowRight': 39, 'Space': 32}

async def new_page(b, locale):
    ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, locale=locale)
    pg = await ctx.new_page()
    await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    deps = os.path.join(HERE, '.deps', 'node_modules')
    async def from_npm(route):
        m = re.search(r'/npm/([^@/]+)@[^/]+/(.+)$', route.request.url)
        path = m and os.path.join(deps, m.group(1), m.group(2))
        if path and os.path.isfile(path): await route.fulfill(path=path)
        else: await route.fulfill(status=200, body='')
    await pg.route('https://cdn.jsdelivr.net/**', from_npm)
    await pg.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
    await pg.route('https://fonts.gstatic.com/**', lambda r: r.fulfill(status=200, body=''))
    await pg.goto(PAGE)
    await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
    return ctx, pg, errs, await ctx.new_cdp_session(pg)

async def key(cdp, k, code=None, text=None, mods=0, vk=None):
    t = k if text is None and len(k) == 1 else text
    base = {'key': k, 'code': code or '', 'modifiers': mods, 'windowsVirtualKeyCode': vk if vk is not None else VK.get(k, ord(k.upper()) if len(k) == 1 else 0)}
    await cdp.send('Input.dispatchKeyEvent', dict(base, type='keyDown' if t else 'rawKeyDown', **({'text': t, 'unmodifiedText': t} if t else {})))
    await cdp.send('Input.dispatchKeyEvent', dict(base, type='keyUp'))
async def chars(cdp, s):
    for c in s: await key(cdp, c, code=('Key' + c.upper()) if c.isalpha() else ('Digit' + c) if c.isdigit() else '')

# the ^ of each keyboard, then 2; ('sup2',) types ² instead
async def caret_us(cdp): await key(cdp, '^', code='Digit6', mods=8, vk=54); await chars(cdp, '2')
def caret_dead(code, shift):
    async def f(cdp):
        # a dead key: keydown Dead (no text); the next key composes: ^ then 2 (there is no ^2 letter)
        await key(cdp, 'Dead', code=code, text='', mods=8 if shift else 0, vk=186)
        await cdp.send('Input.imeSetComposition', {'text': '^', 'selectionStart': 1, 'selectionEnd': 1})
        await cdp.send('Input.insertText', {'text': '^'})
        await chars(cdp, '2')
    return f
async def sup2(cdp): await key(cdp, '²', code='Digit2', text='²', vk=50)
LAYOUTS = [('US', 'en-US', caret_us), ('Swedish/Finnish (dead ^)', 'sv-SE', caret_dead('BracketRight', True)),
           ('Norwegian/Danish (dead ^)', 'nb-NO', caret_dead('BracketRight', True)), ('German (dead ^)', 'de-DE', caret_dead('Backquote', False)),
           ('French (dead ^)', 'fr-FR', caret_dead('BracketLeft', False)), ('² key', 'sv-SE', sup2)]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        bad = 0
        def check(ok, what, got=''):
            nonlocal bad
            bad += not ok
            print(('ok  ' if ok else 'FAIL'), what, '' if ok else '   got: ' + str(got))
        for name, loc, caret in LAYOUTS:
            ctx, pg, errs, cdp = await new_page(b, loc)
            for ed in ['typeset', 'text']:
                await set_editor(pg, ed)
                await sheet(pg, '@40,40 x := 1')
                box = await pg.evaluate("(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return [r.left, r.top]; })()")
                await pg.mouse.click(box[0] + 50, box[1] + 200); await pg.wait_for_timeout(150)
                await chars(cdp, 'A'); await pg.wait_for_timeout(60)
                if ed == 'typeset': await key(cdp, 'ArrowRight', code='ArrowRight', text='')
                await key(cdp, ':', code='Period', mods=8, vk=190); await chars(cdp, '20mm'); await caret(cdp)
                await pg.wait_for_timeout(250)
                # (typeset: → leaves the power first; in it, Space would select the power's own part, 2)
                if ed == 'typeset': await key(cdp, 'ArrowRight', code='ArrowRight', text='')
                dbg = await pg.evaluate("(() => { const i = document.querySelector('.region.editing input.code'); return i ? [i._raw(), i.selectionStart, i.selectionEnd] : null; })()")
                # the selection: Space (typeset) or Shift+Space (text) from the end: first mm^2, then 20 mm^2
                sel = []
                for i in range(2 if ed == 'typeset' else 3):
                    if ed == 'typeset': await key(cdp, ' ', code='Space', vk=32)
                    else: await key(cdp, ' ', code='Space', text='', mods=8, vk=32)
                    await pg.wait_for_timeout(120)
                    sel.append(await pg.evaluate("""(() => { const m = document.querySelector('.region.editing math-field');
                      if (m) return CGTex.fromLatex(m.getValue(m.selection, 'latex'));
                      const i = document.querySelector('.region.editing input.code'); return i ? i._raw().slice(i.selectionStart, i.selectionEnd) : null; })()"""))
                await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
                t = await texts(pg)
                line = next((x for x in t if x.startswith('A')), '')
                norm = lambda x: (x or '').replace(' ', '').replace('*', '')
                check(norm(line) in ('A:=20mm^2', 'A:=20mm²'), name + ', ' + ed + ': 20mm^2 typed', line)
                # (typeset: → left the power, so mm^2 comes first; text: the cursor is still after the 2, so the 2 first)
                want = [['mm^2', '20mm^2'], ['mm²', '20mm²']] if ed == 'typeset' else [['2', 'mm^2', '20mm^2'], ['²', 'mm²', '20mm²']]
                check([norm(x) for x in sel] in want, name + ', ' + ed + ': Space/Shift+Space selects the power, then mm^2, then 20 mm^2', (sel, dbg))
            await pg.evaluate("document.querySelector('dialog[open]') && document.querySelector('dialog[open]').close()")
            await sheet(pg, '@40,40 A := 20 mm^2 =')
            res = await pg.evaluate("(() => { const a = document.querySelector('.region .res annotation'); return a ? a.textContent : ''; })()")
            if errs: check(False, name + ': no script errors', errs[:2])
            await ctx.close()
        check('20' in res and '\\mathrm{mm}^{2}' in res, 'the result is 20 mm²', res)
        await b.close()
        print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
        sys.exit(1 if bad else 0)
if __name__ == '__main__': asyncio.run(main())
