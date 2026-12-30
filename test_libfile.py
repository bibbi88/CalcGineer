# Formula library files (.cgfl), up to three open at once: the start view, the ☰ menu (New / Open / Save / Save as /
# Close / Recent / Import / Edit / Select), a section per library (header with unsaved dot, fold, close), the unsaved
# question, recent libraries, the library kept in the browser before, a shared file changed meanwhile, dragging
# between libraries, categories inside categories, the import panel, the server folder.
#                                                                                         python3 test_libfile.py
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
bad = 0
def check(ok, what, got=None):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what + ('' if ok else '   got: ' + repr(got)[:300]))
    if not ok: bad += 1

BASE = "window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '2') } catch (e) {}"
# Chrome-like file handles kept in memory (the real pickers can't be driven by a test): window.__files[name] = text
FAKE_FS = """
window.__files = window.__files || {}; window.__times = window.__times || {}; window.__nextSave = null; window.__nextOpen = null;
const mk = name => ({ kind: 'file', name,
  getFile: async () => new File([window.__files[name] || ''], name, { lastModified: window.__times[name] || 1 }),
  createWritable: async () => { let d = ''; return { write: async b => { d = typeof b === 'string' ? b : await b.text(); }, close: async () => { window.__files[name] = d; window.__times[name] = (window.__times[name] || 1) + 1000; } }; },
  queryPermission: async () => 'granted', requestPermission: async () => 'granted', isSameEntry: async o => o && o.name === name });
window.showSaveFilePicker = async o => { const n = window.__nextSave || (o && o.suggestedName); if (!n) { const e = new Error('x'); e.name = 'AbortError'; throw e; } window.__nextSave = null; window.__savedAs = o && o.suggestedName; return mk(n); };
window.showOpenFilePicker = async o => { const n = window.__nextOpen; if (!n) { const e = new Error('x'); e.name = 'AbortError'; throw e; } window.__nextOpen = null; return [mk(n)]; };
"""
NO_PICKERS = "delete window.showSaveFilePicker; delete window.showOpenFilePicker; window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined;"
EX = json.load(open(os.path.join(HERE, 'src', 'example-geometry.json'), encoding='utf-8'))['formulas']

async def page(ctx, errs, extra=''):
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script(BASE + extra)
    await pg.goto(PAGE); await pg.wait_for_function('window.__cgStarted === true', timeout=20000)
    await pg.wait_for_timeout(300)
    return pg

LIB = lambda pg: pg.evaluate('window.__cgLib()')
async def menu(pg, act, data_id=None):
    # what moved out of ☰ to the buttons under the title (or a library header's right-click menu)
    if act == 'open' and await pg.is_visible('#libOpenBtn'):
        await pg.click('#libOpenBtn'); await pg.wait_for_timeout(250); return
    if act == 'open' and not await pg.is_visible('#libOpenBtn') and await pg.is_visible('.lib-start [data-ls="open"]'):
        await pg.click('.lib-start [data-ls="open"]'); await pg.wait_for_timeout(250); return
    if act == 'edit':
        await pg.click('#libEditTop'); await pg.wait_for_timeout(250); return
    if act == 'saveall':
        await pg.click('#libSaveAll'); await pg.wait_for_timeout(250); return
    if act == 'recent':
        await pg.click('#libOpenMore'); await pg.wait_for_selector('#libOpenPop:not([hidden])')
        await pg.click('#libOpenPop [data-lo="recent"][data-id="%s"]' % data_id); await pg.wait_for_timeout(250); return
    if act == 'save':
        h = pg.locator('#libList .lib-sec.act .ls-head .ls-name')
        if not await h.count(): h = pg.locator('#libList .ls-head .ls-name')
        await h.first.scroll_into_view_if_needed(); await pg.wait_for_timeout(150)
        await h.first.click(button='right'); await pg.wait_for_timeout(150)
        await pg.evaluate("[...document.querySelectorAll('.ctx-menu button')].find(b => /^Save( as…)?$/.test(b.innerText.split('\\n')[0].trim())).click()")
        await pg.wait_for_timeout(250); return
    await pg.click('#libMenuBtn'); await pg.wait_for_selector('#libMenuPop:not([hidden])')
    await pg.click('#libMenuPop [data-lm="%s"]%s' % (act, '[data-id="%s"]' % data_id if data_id else ''))
    await pg.wait_for_timeout(250)
async def menu_items(pg):
    await pg.click('#libMenuBtn'); await pg.wait_for_selector('#libMenuPop:not([hidden])')
    items = await pg.evaluate("[...document.querySelectorAll('#libMenuPop [data-lm]')].map(b => b.dataset.lm)")
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
    return items
async def import_file(pg, name, formulas, cats=None):
    # Import… with a file (the import panel opens beside the library)
    await pg.evaluate("""([n, d]) => { const dt = new DataTransfer(); dt.items.add(new File([d], n)); const i = document.getElementById('libFile'); i.files = dt.files; i.dispatchEvent(new Event('change')); }""",
                      [name, json.dumps({'formulas': formulas, 'categories': cats or []})])
    await pg.wait_for_selector('#impSide:not([hidden])')
    await pg.wait_for_timeout(200)
def lib_json(name, formulas, cats):
    return json.dumps({'app': 'calcgineer', 'kind': 'formula-library', 'name': name, 'categories': cats, 'formulas': formulas})
def f_in(f, cat, i):
    return dict(f, id='%s-%d' % (f['id'], i), name='%s %d' % (f['name'], i), expression='%d*(%s)' % (i, f['expression']), category=cat)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # 1. a first start: no library open; the start view; the ☰ menu
        errs = []; ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
        pg = await page(ctx, errs, FAKE_FS)
        st = await LIB(pg)
        start = await pg.evaluate("document.getElementById('libList').innerText")
        check(not st['open'] and not st['libs'] and 'New library' in start and 'Open…' in start and 'Recent libraries' in start, 'first start: no library open, the start view with New, Open and Recent', (st, start[:200]))
        check(await pg.evaluate("document.getElementById('search').hidden"), 'no search box while no library is open')
        items = await menu_items(pg)
        check(items == ['new', 'open', 'import'], 'the ☰ menu with no library: New, Open, Import', items)
        check(await pg.evaluate("getComputedStyle(document.querySelector('.lib-foot .lf-row')).display") == 'none', 'Edit, Select and Import are no longer at the bottom')
        # 2. Import with no library open: the import panel; Import all new starts a new, unsaved library
        await pg.evaluate('window.__cgLoadExampleLib()'); await pg.wait_for_selector('#impSide:not([hidden])')
        imp = await pg.evaluate('window.__cgImport()')
        check(imp and imp['n'] == 8 and imp['off'] == 0, 'Load the example formulas: the import panel beside the library, 8 formulas, none greyed', imp)
        await pg.click('#impGoBtn'); await pg.wait_for_timeout(300)
        st = await LIB(pg)
        check(len(st['libs']) == 1 and st['dirty'] and not st['hasFile'] and st['n'] == 8, 'Import all new: a new unsaved library with the 8 formulas', st)
        check((await pg.evaluate('window.__cgImport()'))['off'] == 8, 'the imported ones are greyed in the panel (they stay there)')
        await pg.click('#impClose')
        check(await pg.evaluate("document.getElementById('impSide').hidden"), '× closes the import panel')
        hd = await pg.evaluate("document.querySelector('.lib-sec .ls-head').innerText")
        check('NEW LIBRARY' in hd.upper() and await pg.evaluate("!document.querySelector('.lib-sec .ls-head .lfile-dot').hidden"), 'the section header: name and the unsaved dot', hd)
        items = await menu_items(pg)
        check(items == ['saveas', 'rename', 'close', 'new', 'import', 'export'], 'the ☰ menu with a library: Save as, Rename, Close, New, Import, Export (Save, Open, Edit are buttons)', items)
        # 3. Save as → a .cgfl file; Ctrl+S in the library saves back to it
        await pg.evaluate("window.__nextSave = 'Geometri.cgfl'")
        await menu(pg, 'save'); await pg.wait_for_timeout(400)
        st = await LIB(pg)
        f = json.loads(await pg.evaluate("window.__files['Geometri.cgfl']"))
        check(st['hasFile'] and not st['dirty'] and st['name'] == 'Geometri.cgfl' and f['kind'] == 'formula-library' and len(f['formulas']) == 8, 'Save (as) writes Geometri.cgfl with 8 formulas; no unsaved dot', st)
        check(await pg.evaluate("document.querySelector('.lib-sec .ls-name').textContent") == 'Geometri', 'the header shows Geometri')
        await import_file(pg, 'x.json', [f_in(EX[0], 'Extra', 1)])
        await pg.click('#impGoBtn'); await pg.wait_for_timeout(300); await pg.click('#impClose')
        st = await LIB(pg)
        check(st['dirty'] and st['n'] == 9, 'an imported formula marks it unsaved', st)
        await pg.focus('#search'); await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(500)
        check(not (await LIB(pg))['dirty'] and len(json.loads(await pg.evaluate("window.__files['Geometri.cgfl']"))['formulas']) == 9, 'Ctrl+S in the library saves it back (no dialog)')
        # 4. a shared file saved by someone else meanwhile: asked before it is replaced
        await pg.evaluate("window.__times['Geometri.cgfl'] += 5000")
        await import_file(pg, 'y.json', [f_in(EX[0], 'Extra', 2)])
        await pg.click('#impGoBtn'); await pg.wait_for_timeout(300); await pg.click('#impClose')
        await menu(pg, 'save'); await pg.wait_for_selector('#dlgSrvConflict[open]', timeout=4000)
        check('changed since you opened it' in await pg.text_content('#scText'), 'changed meanwhile: asked first (Replace / Save as / Cancel)')
        await pg.click('#scGo'); await pg.wait_for_timeout(400)
        check(len(json.loads(await pg.evaluate("window.__files['Geometri.cgfl']"))['formulas']) == 10 and not (await LIB(pg))['dirty'], 'Replace it: written')
        # 5. more libraries: Open adds a section (up to three); the same file again just shows it
        mek = [f_in(EX[0], 'Mekanik', 1), f_in(EX[1], 'Mekanik', 2)]
        await pg.evaluate("([a, b]) => { window.__files['Mekanik.cgfl'] = a; window.__files['Termo.cgfl'] = b; window.__files['Fjärde.cgfl'] = b.replace('Termo', 'Fjärde'); }",
                          [lib_json('Mekanik', mek, ['Mekanik']), lib_json('Termo', [f_in(EX[2], 'Termo', 1)], ['Termo'])])
        for n in ['Mekanik.cgfl', 'Termo.cgfl']:
            await pg.evaluate("n => window.__nextOpen = n", n); await menu(pg, 'open'); await pg.wait_for_timeout(300)
        st = await LIB(pg)
        check([l['name'] for l in st['libs']] == ['Geometri.cgfl', 'Mekanik.cgfl', 'Termo.cgfl'] and st['libs'][2]['active'], 'Open adds a section per library: three open, the last one active', st['libs'])
        check(await pg.evaluate("document.querySelectorAll('#libList .lib-sec').length") == 3, 'three sections with headers')
        await pg.evaluate("window.__nextOpen = 'Mekanik.cgfl'"); await menu(pg, 'open'); await pg.wait_for_timeout(300)
        st = await LIB(pg)
        check(len(st['libs']) == 3 and st['libs'][1]['active'], 'opening one that is open already just makes it the active one', st['libs'])
        # a fourth takes the place of the active one (asked about when it has unsaved changes)
        await import_file(pg, 'z.json', [f_in(EX[3], 'Mekanik', 3)])
        await pg.click('#impGoBtn'); await pg.wait_for_timeout(300); await pg.click('#impClose')
        check((await LIB(pg))['libs'][1]['dirty'], '(Mekanik changed)')
        await pg.evaluate("window.__nextOpen = 'Fjärde.cgfl'"); await pg.click('#libOpenBtn')
        await pg.wait_for_selector('#dlgLibUnsaved[open]')
        check('takes the place of “Mekanik”' in await pg.text_content('#dlgLibUnsaved'), 'a fourth library: asked about Mekanik, whose place it takes', await pg.text_content('#dlgLibUnsaved'))
        await pg.click('#dlgLibUnsaved [data-a="cancel"]'); await pg.wait_for_timeout(300)
        st = await LIB(pg)
        check([l['name'] for l in st['libs']] == ['Geometri.cgfl', 'Mekanik.cgfl', 'Termo.cgfl'], 'Cancel: nothing changes', st['libs'])
        # the header: ▾ folds a library, × closes it (asked about unsaved changes)
        await pg.locator('#libList .lib-sec').nth(2).locator('.ls-tog').click(); await pg.wait_for_timeout(200)
        check(await pg.evaluate("document.querySelectorAll('#libList .lib-sec')[2].classList.contains('folded') && !document.querySelectorAll('#libList .lib-sec')[2].querySelector('details')"), '▾ folds a library away')
        await pg.locator('#libList .lib-sec').nth(2).locator('.ls-tog').click(); await pg.wait_for_timeout(200)
        await pg.locator('#libList .lib-sec').nth(1).locator('.ls-x').click(); await pg.wait_for_selector('#dlgLibUnsaved[open]')
        await pg.click('#dlgLibUnsaved [data-a="discard"]'); await pg.wait_for_timeout(300)
        st = await LIB(pg)
        check([l['name'] for l in st['libs']] == ['Geometri.cgfl', 'Termo.cgfl'], '× with unsaved changes asks; Don’t save closes it', st['libs'])
        # 6. a formula dragged from one library onto a category of another: a copy goes there
        # (the recent libraries folded: source and target both in view, or Playwright scrolls the list in the middle of the drag)
        await pg.click('#recSec .pu-tog'); await pg.wait_for_timeout(150)
        await pg.evaluate("document.querySelectorAll('#libList .lib-sec')[0].querySelectorAll('details.cat').forEach(d => d.open = true)")
        src = pg.locator('#libList .lib-sec').nth(0).locator('.f-item .f-btn').first
        name0 = await src.text_content()
        dst = pg.locator('#libList .lib-sec').nth(1).locator('details.cat > summary').first
        await pg.keyboard.down('Control'); await src.drag_to(dst); await pg.keyboard.up('Control'); await pg.wait_for_timeout(400)
        st = await LIB(pg)
        check(st['libs'][1]['n'] == 2 and st['libs'][1]['dirty'] and st['libs'][0]['n'] == 10, 'a formula dragged onto another library’s category with Ctrl held is copied there (the first keeps it)', st['libs'])
        names = await pg.evaluate("[...document.querySelectorAll('#libList .lib-sec')[1].querySelectorAll('.f-btn')].map(b => b.textContent)")
        check(name0 in names, '“%s” is in Termo now' % name0, names)
        # 7. edit mode: the bar has Select and Stop editing; a category dragged by its name into another = a subcategory
        await menu(pg, 'edit')
        bar = await pg.evaluate("[...document.querySelectorAll('#libEditBar button')].filter(b => b.offsetParent).map(b => b.textContent)")
        top = await pg.evaluate("[...document.querySelectorAll('#libActs button')].filter(b => b.offsetParent).map(b => b.textContent.trim())")
        check('Select' in bar and 'Import…' in bar and 'Stop editing' in top, 'editing: the edit bar has Import and Select; Edit at the top reads Stop editing', [bar, top])
        check(await pg.evaluate("document.querySelectorAll('#libList .f-item .row-arrows').length") == 0, 'no ↑ ↓ on formulas (they are dragged)')
        sec0 = pg.locator('#libList .lib-sec').nth(0)
        cats0 = (await LIB(pg))['libs'][0]['cats']
        a, bcat = cats0[0], cats0[1]
        target = sec0.locator('details.cat[data-cat="%s"] > summary' % a)
        box = await target.bounding_box()
        await sec0.locator('details.cat[data-cat="%s"] > summary .cat-name' % bcat).drag_to(target, target_position={'x': box['width'] / 2, 'y': box['height'] / 2}); await pg.wait_for_timeout(400)
        cats1 = (await LIB(pg))['libs'][0]['cats']
        check((a + ' › ' + bcat) in cats1, 'a category dragged by its name onto the middle of another becomes a subcategory', (a, bcat, cats1))
        nested = await pg.evaluate("(c) => !!document.querySelector('#libList .lib-sec details.cat[data-cat=\"' + c[0] + '\"] details.cat[data-cat=\"' + c[1] + '\"]')", [a, a + ' › ' + bcat])
        check(nested, 'and it is drawn inside it')
        target = sec0.locator('details.cat[data-cat="%s"] > summary' % a)
        box = await target.bounding_box()
        await sec0.locator('details.cat[data-cat="%s"] > summary .cat-name' % (a + ' › ' + bcat)).drag_to(target, target_position={'x': box['width'] / 2, 'y': 2}); await pg.wait_for_timeout(400)
        cats2 = (await LIB(pg))['libs'][0]['cats']
        check(bcat in cats2 and cats2.index(bcat) < cats2.index(a), 'dragged to the top edge of a category: beside it, before it (back at the top level)', cats2)
        await pg.click('#libEditSel'); await pg.wait_for_timeout(200)
        check(await pg.evaluate("!document.getElementById('selBar').hidden"), 'Select in the edit bar starts selecting')
        await pg.click('#selCancel'); await pg.wait_for_timeout(200)
        # 8. the import panel: a whole category dragged into a library; formulas there already are greyed
        imp_fs = [f_in(EX[4], 'Hydraulik', 1), f_in(EX[5], 'Hydraulik › Pumpar', 2), dict(EX[0])]
        await import_file(pg, 'Kollega.cgfl', imp_fs, ['Hydraulik', 'Hydraulik › Pumpar'])
        im = await pg.evaluate('window.__cgImport()')
        check(im['n'] == 3 and im['off'] == 1, 'the import panel greys the formula a library has already', im)
        await pg.locator('#impSideList details.imp-cat[data-cat="Hydraulik"] > summary').drag_to(pg.locator('#libList .lib-sec').nth(1).locator('.ls-head')); await pg.wait_for_timeout(400)
        st = await LIB(pg)
        check('Hydraulik' in st['libs'][1]['cats'] and 'Hydraulik › Pumpar' in st['libs'][1]['cats'] and st['libs'][1]['n'] == 4, 'a category dragged from the import panel onto a library: copied with its subcategory', st['libs'][1])
        check((await pg.evaluate('window.__cgImport()'))['off'] == 3, 'they stay in the panel, greyed')
        # greying follows the library chosen in Import into
        sel = await pg.evaluate("(() => { const s = document.getElementById('impIntoSel'); return s ? [s.value, [...s.options].map(o => o.value)] : null })()")
        other = [v for v in sel[1] if v != sel[0]][0]
        await pg.select_option('#impIntoSel', other); await pg.wait_for_timeout(300)
        off0 = (await pg.evaluate('window.__cgImport()'))['off']
        check(off0 < 3, 'Import into another library: only what that library has is greyed', off0)
        await pg.select_option('#impIntoSel', sel[0]); await pg.wait_for_timeout(300)
        check((await pg.evaluate('window.__cgImport()'))['off'] == 3, 'and back: greyed again')
        await pg.click('#impClose')
        # 8b. formulas directly in the library (no category): out of a category with the menu, dropped on the heading
        if not await pg.evaluate("!!document.querySelector('.lib-editing')"):
            await menu(pg, 'edit')
        sec1 = pg.locator('#libList .lib-sec').nth(1)
        await pg.evaluate("document.querySelectorAll('#libList .lib-sec')[1].querySelector('details.cat[data-cat=\"Hydraulik\"]').open = true"); await pg.wait_for_timeout(200)
        fb = sec1.locator('details.cat[data-cat="Hydraulik"] > .f-item .f-btn').first
        await fb.scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
        await fb.click(button='right'); await pg.wait_for_timeout(200)
        await pg.evaluate("[...document.querySelectorAll('.ctx-menu button')].find(b => b.innerText.startsWith('Move out of the category')).click()"); await pg.wait_for_timeout(300)
        check(await sec1.locator('.cat-root .f-item').count() == 1, 'Move out of the category: the formula is directly in the library, above its categories')
        await pg.locator('#libList .lib-sec').nth(1).locator('details.cat .f-item .f-btn').first.drag_to(pg.locator('#libList .lib-sec').nth(1).locator('.ls-head')); await pg.wait_for_timeout(400)
        check(await pg.locator('#libList .lib-sec').nth(1).locator('.cat-root .f-item').count() == 2, 'a formula dropped on the library\'s heading: in the library itself too')
        await menu(pg, 'save'); await pg.wait_for_timeout(500)
        nm = (await LIB(pg))['libs'][1]['name']
        saved = json.loads(await pg.evaluate("window.__files[%s]" % json.dumps(nm)))
        check(sum(1 for f in saved['formulas'] if f.get('category') == '') == 2 and '' not in saved['categories'], 'saved: their category is empty, and no empty category is listed', [f.get('category') for f in saved['formulas']])
        # right-click on a library's heading: its menu
        hn = pg.locator('#libList .lib-sec').nth(1).locator('.ls-head .ls-name')
        await hn.scroll_into_view_if_needed(); await pg.wait_for_timeout(300)
        await hn.click(button='right'); await pg.wait_for_timeout(200)
        hm = await pg.evaluate("[...document.querySelectorAll('.ctx-menu button')].filter(b => b.offsetParent).map(b => b.innerText.split('\\n')[0])")
        check(hm[:2] == ['Save', 'Save as…'] and 'Close this library' in hm and 'Export formulas…' in hm and 'Import formulas…' in hm, 'right-click on a library heading: Save, Save as… and the ☰ menu\'s actions', hm)
        await pg.keyboard.press('Escape')
        check(errs == [], 'no page errors', errs)
        await ctx.close()

        # 8b3. a whole category dragged to another library: copied there (into the category it is dropped on); the
        # library it came from stays as it was
        errs2 = []; ctx2 = await b.new_context(viewport={'width': 1400, 'height': 900})
        pg2 = await page(ctx2, errs2, FAKE_FS)
        await pg2.evaluate("window.__files['P.cgfl'] = %s; window.__nextOpen = 'P.cgfl'" % json.dumps(lib_json('P', [], ['test'])))
        await menu(pg2, 'open')
        await pg2.evaluate("window.__files['F.cgfl'] = %s; window.__nextOpen = 'F.cgfl'" % json.dumps(lib_json('F', [f_in(EX[2], 'Geometry', 1), f_in(EX[3], 'Geometry', 2)], ['Geometry'])))
        await menu(pg2, 'open'); await pg2.click('#libEditTop'); await pg2.wait_for_timeout(300)
        await pg2.keyboard.down('Control')
        await pg2.locator('#libList .lib-sec').nth(1).locator('details.cat[data-cat="Geometry"] > summary .cat-name').drag_to(pg2.locator('#libList .lib-sec').nth(0).locator('details.cat[data-cat="test"] > summary')); await pg2.wait_for_timeout(500)
        await pg2.keyboard.up('Control')
        ls = {l['name']: l for l in (await LIB(pg2))['libs']}
        check(ls['P.cgfl']['cats'] == ['test', 'test › Geometry'] and len(ls['P.cgfl']['fcats']) == 2, 'a category dragged onto another library\'s category with Ctrl: copied into it', ls['P.cgfl']['cats'])
        check(ls['F.cgfl']['cats'] == ['Geometry'] and len(ls['F.cgfl']['fcats']) == 2, 'and the library it came from is unchanged (no "test" made there)', ls['F.cgfl']['cats'])
        await pg2.locator('#libList .lib-sec').nth(1).locator('details.cat[data-cat="Geometry"] > summary .cat-name').drag_to(pg2.locator('#libList .lib-sec').nth(0).locator('.ls-head')); await pg2.wait_for_timeout(500)
        ls = {l['name']: l for l in (await LIB(pg2))['libs']}
        check('Geometry' in ls['P.cgfl']['cats'], 'without Ctrl, dropped on its header: a top-level category there', ls['P.cgfl']['cats'])
        check(ls['F.cgfl']['cats'] == [] and ls['F.cgfl']['fcats'] == [], 'and moved: gone from the library it came from', ls['F.cgfl'])
        # a formula without Ctrl: moved; the label by the pointer says so
        await pg2.evaluate("window.__files['G.cgfl'] = %s; window.__nextOpen = 'G.cgfl'" % json.dumps(lib_json('G', [f_in(EX[5], 'Shapes', 1)], ['Shapes'])))
        await menu(pg2, 'open'); await pg2.wait_for_timeout(300)
        gi = [l['name'] for l in (await LIB(pg2))['libs']].index('G.cgfl')
        await pg2.evaluate("document.querySelectorAll('#libList details.cat').forEach(d => d.open = true)")
        await pg2.locator('#libList .lib-sec').nth(gi).locator('.f-item .f-btn').first.drag_to(pg2.locator('#libList .lib-sec').nth(0).locator('.ls-head')); await pg2.wait_for_timeout(500)
        ls = {l['name']: l for l in (await LIB(pg2))['libs']}
        check(len(ls['G.cgfl']['fcats']) == 0 and any(f[1] == '' for f in ls['P.cgfl']['fcats']), 'a formula dragged to another library without Ctrl: moved there', [ls['G.cgfl']['fcats'], ls['P.cgfl']['fcats']])
        check('Moved' in (await pg2.evaluate("document.getElementById('libMsg').innerText")), 'the message says Moved')
        # a category dropped on the top of another library's category: between that one and the one before it
        names = [l['name'] for l in (await LIB(pg2))['libs']]
        await pg2.locator('#libList .lib-sec').nth(names.index('G.cgfl')).locator('.ls-x').click(); await pg2.wait_for_timeout(300)
        for d in await pg2.query_selector_all('dialog[open] [data-a="discard"]'): await d.click()
        await pg2.wait_for_timeout(200)
        await pg2.evaluate("window.__files['H.cgfl'] = %s; window.__nextOpen = 'H.cgfl'" % json.dumps(lib_json('H', [f_in(EX[6], 'Valves', 1), f_in(EX[7], 'Cylinders', 2)], ['Valves', 'Cylinders'])))
        await menu(pg2, 'open'); await pg2.wait_for_timeout(300)
        if not await pg2.evaluate("!!document.querySelector('.lib-editing')"): await pg2.click('#libEditTop'); await pg2.wait_for_timeout(300)
        names = [l['name'] for l in (await LIB(pg2))['libs']]
        hi, pi = names.index('H.cgfl'), names.index('P.cgfl')
        dst = pg2.locator('#libList .lib-sec').nth(hi).locator('details.cat[data-cat="Cylinders"] > summary')
        await pg2.set_viewport_size({'width': 1400, 'height': 1500}); await pg2.wait_for_timeout(300)
        await pg2.locator('#libList .lib-sec').nth(pi).locator('details.cat[data-cat="test"] > summary .cat-name').drag_to(dst, target_position={'x': 60, 'y': 4}); await pg2.wait_for_timeout(500)
        await pg2.set_viewport_size({'width': 1400, 'height': 900})
        ls = {l['name']: l for l in (await LIB(pg2))['libs']}
        check(ls['H.cgfl']['cats'][:3] == ['Valves', 'test', 'test › Geometry'] and ls['H.cgfl']['cats'][-1] == 'Cylinders', 'a category dropped on the top of another library\'s category: placed between it and the one before', ls['H.cgfl']['cats'])
        check(errs2 == [], 'no page errors', errs2)
        await ctx2.close()
        # 8b4. editing: click / Shift+click / Ctrl+click select formulas, nothing opens; dragging one moves the selection;
        # the pen edits; the bin is always there and a click on it deletes the selection
        errs3 = []; ctx3 = await b.new_context(viewport={'width': 1400, 'height': 900})
        pg3 = await page(ctx3, errs3, FAKE_FS)
        await pg3.evaluate("window.__files['G.cgfl'] = %s; window.__nextOpen = 'G.cgfl'" % json.dumps(lib_json('G', [f_in(EX[i], 'A' if i < 4 else 'B', i) for i in range(6)], ['A', 'B'])))
        await menu(pg3, 'open'); await pg3.click('#libEditTop'); await pg3.wait_for_timeout(300)
        await pg3.evaluate("document.querySelectorAll('#libList details.cat').forEach(d => d.open = true)")
        check(await pg3.evaluate("getComputedStyle(document.getElementById('libBin')).display") == 'flex', 'editing: the bin is shown all the time')
        it3 = pg3.locator('#libList .f-item .f-btn')
        await it3.nth(0).click(); await it3.nth(2).click(modifiers=['Shift']); await it3.nth(4).click(modifiers=['Control']); await pg3.wait_for_timeout(150)
        sel3 = await pg3.evaluate("[...document.querySelectorAll('#libList .f-item.esel')].length")
        check(sel3 == 4 and await pg3.evaluate("document.querySelectorAll('#libList .f-item.open').length") == 0, 'click, Shift+click, Ctrl+click: 4 selected, none opened', sel3)
        await it3.nth(1).drag_to(pg3.locator('#libList details.cat[data-cat="B"] > summary')); await pg3.wait_for_timeout(400)
        fc3 = dict((await LIB(pg3))['libs'][0]['fcats'])
        check(sum(1 for v in fc3.values() if v == 'B') == 5, 'dragging one of them moves all four', fc3)
        await pg3.click('#libUndo'); await pg3.wait_for_timeout(300)
        check(sum(1 for v in dict((await LIB(pg3))['libs'][0]['fcats']).values() if v == 'B') == 2, 'one Undo puts them all back')
        await it3.nth(0).hover(); await pg3.locator('#libList .f-item').nth(0).locator('.f-pen').click(); await pg3.wait_for_timeout(300)
        check('dlgSave' in await pg3.evaluate("[...document.querySelectorAll('dialog[open]')].map(d => d.id)"), 'the pen opens the formula for editing')
        await pg3.keyboard.press('Escape'); await pg3.wait_for_timeout(200)
        await it3.nth(0).click(); await it3.nth(1).click(modifiers=['Control']); await pg3.click('#libBin'); await pg3.wait_for_timeout(300)
        check(len((await LIB(pg3))['libs'][0]['fcats']) == 4, 'a click on the bin deletes the selected formulas')
        check(errs3 == [], 'no page errors', errs3)
        await ctx3.close()
        # 8c. a formula dropped on a category goes into it; outside a category, missing categories are asked about;
        # a library's own name, independent of its file name
        errs = []; ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
        pg = await page(ctx, errs, FAKE_FS)
        await pg.evaluate("window.__files['kurs-v3.cgfl'] = %s; window.__nextOpen = 'kurs-v3.cgfl'" % json.dumps(lib_json('kurs-v3', [f_in(EX[2], 'Shapes', 1), f_in(EX[3], 'Shapes', 2)], ['Shapes'])))
        await menu(pg, 'open')
        sa = await pg.evaluate("(() => { const b = document.getElementById('libSaveAll'); return [b.offsetParent !== null, b.textContent.trim(), b.classList.contains('clean')] })()")
        check(sa[0] and sa[1] == 'Save' and sa[2], 'Save / Open / Edit under the library title; Save is grey while saved', sa)
        await pg.click('#libEditTop')
        await pg.evaluate('window.__cgLoadExampleLib()'); await pg.wait_for_selector('#impSide:not([hidden])'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#libList details.cat').open = true")
        await pg.locator('#impSideList .imp-f', has_text='Cylinder volume').first.drag_to(pg.locator('#libList details.cat .f-item').first); await pg.wait_for_timeout(400)
        fc = dict((await LIB(pg))['libs'][0]['fcats'])
        check(fc.get('Cylinder volume') == 'Shapes' and not await pg.evaluate("!!document.getElementById('dlgLibNewCat')"), 'an imported formula dropped on a category: into it (no new category inside it)', fc)
        await pg.locator('#impSideList .imp-f', has_text='Sphere volume').first.drag_to(pg.locator('#libList .lib-newcat').first); await pg.wait_for_timeout(400)
        check(await pg.evaluate("!!document.getElementById('dlgLibNewCat')"), 'dropped outside a category whose category is missing: asks whether to create it')
        await pg.click('#dlgLibNewCat [data-a="root"]'); await pg.wait_for_timeout(300)
        fc = dict((await LIB(pg))['libs'][0]['fcats'])
        check(fc.get('Sphere volume') == '' and 'Geometry' not in (await LIB(pg))['libs'][0]['cats'], 'No category: directly in the library, no category made', fc)
        await pg.locator('#impSideList .imp-f', has_text='Cone volume').first.drag_to(pg.locator('#libList .lib-newcat').first); await pg.wait_for_timeout(400)
        await pg.click('#dlgLibNewCat [data-a="make"]'); await pg.wait_for_timeout(300)
        check(dict((await LIB(pg))['libs'][0]['fcats']).get('Cone volume') == 'Geometry', 'Create category: in its own category')
        await pg.click('#impClose')
        await pg.locator('#libList .ls-name').first.dblclick(); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('Hydraulics course'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        st = await LIB(pg)
        check(await pg.locator('#libList .ls-name').first.text_content() == 'Hydraulics course' and st['libs'][0]['name'] == 'kurs-v3.cgfl' and st['libs'][0]['dirty'], 'double-click the name: the library gets a name of its own; the file keeps its name', st['libs'][0]['name'])
        await menu(pg, 'save'); await pg.wait_for_timeout(400)
        check(json.loads(await pg.evaluate("window.__files['kurs-v3.cgfl']")).get('title') == 'Hydraulics course', 'the name is saved in the file')
        await menu(pg, 'close'); await pg.evaluate("window.__nextOpen = 'kurs-v3.cgfl'"); await menu(pg, 'open'); await pg.wait_for_timeout(300)
        check(await pg.locator('#libList .ls-name').first.text_content() == 'Hydraulics course', 'and shown when the file is opened again')
        await pg.locator('#libList .ls-name').first.dblclick(); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Control+a'); await pg.keyboard.press('Delete'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        check(await pg.locator('#libList .ls-name').first.text_content() == 'kurs-v3', 'name cleared: the file name again')
        await menu(pg, 'close'); await pg.wait_for_timeout(300)
        for d in await pg.query_selector_all('dialog[open] [data-a="discard"]'): await d.click()
        await pg.evaluate("window.__files['other.cgfl'] = %s; window.__nextOpen = 'other.cgfl'" % json.dumps(lib_json('other', [f_in(EX[4], 'X', 1)], ['X'])))
        await menu(pg, 'open'); await pg.wait_for_timeout(300)
        await pg.click('#libOpenMore'); await pg.wait_for_timeout(200)
        om = await pg.evaluate("document.getElementById('libOpenPop').innerText")
        check('kurs-v3' in om and 'other' not in om, 'Open ▾ lists the recently opened libraries (not the open ones)', om)
        await pg.locator('#libOpenPop [data-lo="recent"]').first.click(); await pg.wait_for_timeout(500)
        check(len((await LIB(pg))['libs']) == 2, 'and opens one')
        # the bin: shown while dragging in edit mode; a formula dropped there is deleted, Undo brings it back
        await pg.click('#libEditTop'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelectorAll('#libList details.cat').forEach(d => d.open = true)")
        check(await pg.evaluate("getComputedStyle(document.getElementById('libBin')).display") == 'flex', 'editing: the bin is there')
        n0 = sum(len(l['fcats']) for l in (await LIB(pg))['libs'])
        src = pg.locator('#libList .lib-sec').first.locator('details.cat .f-item .f-btn').first
        bb = await src.bounding_box()
        await pg.mouse.move(bb['x'] + 20, bb['y'] + bb['height'] / 2); await pg.mouse.down()
        await pg.mouse.move(bb['x'] + 30, bb['y'] + bb['height'] / 2 + 15, steps=5); await pg.wait_for_timeout(200)
        tb = await pg.locator('#libBin').bounding_box()
        check(tb is not None, 'dragging a formula shows the bin at the bottom of the library')
        if tb:
            await pg.mouse.move(tb['x'] + tb['width'] / 2, tb['y'] + tb['height'] / 2, steps=10); await pg.wait_for_timeout(100)
        await pg.mouse.up(); await pg.wait_for_timeout(400)
        check(sum(len(l['fcats']) for l in (await LIB(pg))['libs']) == n0 - 1, 'dropped on the bin: deleted')
        await pg.click('#libUndo'); await pg.wait_for_timeout(300)
        check(sum(len(l['fcats']) for l in (await LIB(pg))['libs']) == n0, 'Undo brings it back')
        check(errs == [], 'no page errors', errs)
        await ctx.close()

        # 9. Firefox-like (no file handles): Save as downloads a .cgfl; Recent keeps a copy; reopened from it
        errs = []; ctx = await b.new_context(viewport={'width': 1400, 'height': 900}, accept_downloads=True)
        pg = await page(ctx, errs, NO_PICKERS)
        await pg.click('[data-ls="new"]'); await pg.wait_for_timeout(200)
        await pg.evaluate('window.__cgLoadExampleLib()'); await pg.wait_for_selector('#impSide:not([hidden])'); await pg.click('#impGoBtn'); await pg.wait_for_timeout(300); await pg.click('#impClose')
        await menu(pg, 'save'); await pg.wait_for_selector('#dlgSaveAs[open]')
        check(await pg.text_content('#dlgSaveAs h3') == 'Save the formula library' and await pg.text_content('#dlgSaveAs .sa-ext') == '.cgfl', 'no file handles: the name dialog, for a .cgfl')
        await pg.fill('#saName', 'Kurs pneumatik')
        async with pg.expect_download() as dl:
            await pg.click('#saGo')
        d = await dl.value
        data = json.loads(open(await d.path()).read())
        check(d.suggested_filename == 'Kurs pneumatik.cgfl' and len(data['formulas']) == 8, 'downloaded as Kurs pneumatik.cgfl', d.suggested_filename)
        st = await LIB(pg)
        check(not st['dirty'] and st['where'] == 'download' and st['recent'] == ['Kurs pneumatik.cgfl'], 'saved; in Recent', st)
        await pg.wait_for_timeout(3000); await pg.reload(); await pg.wait_for_function('window.__cgStarted === true'); await pg.wait_for_timeout(500)
        st = await LIB(pg)
        rows = await pg.evaluate("[...document.querySelectorAll('.ls-item[data-ls=\"recent\"]')].map(x => x.innerText)")
        check(not st['libs'] and len(rows) == 1 and 'Kurs pneumatik' in rows[0] and 'Copy kept in this browser' in rows[0], 'next start: not opened (the default); listed under Recent', (st, rows))
        await pg.click('.ls-item[data-ls="recent"]'); await pg.wait_for_timeout(500)
        st = await LIB(pg)
        check(st['open'] and st['n'] == 8 and st['name'] == 'Kurs pneumatik.cgfl' and not st['dirty'], 'clicking it opens the library', st)
        # 10. Settings: open the libraries that were open last time
        await pg.evaluate("document.getElementById('btnSettings').click()"); await pg.wait_for_timeout(200)
        await pg.click('#setLibReopen'); await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        await pg.wait_for_timeout(3000); await pg.reload(); await pg.wait_for_function('window.__cgStarted === true'); await pg.wait_for_timeout(900)
        st = await LIB(pg)
        check(st['open'] and st['name'] == 'Kurs pneumatik.cgfl' and st['n'] == 8, 'with the setting on, the libraries open last time open by themselves', st)
        # 11. unsaved changes when the page closes: asked (beforeunload), and offered at the next start
        await import_file(pg, 'q.json', [f_in(EX[0], 'Extra', 7)]); await pg.click('#impGoBtn'); await pg.wait_for_timeout(300)
        check((await LIB(pg))['dirty'], '(changed)')
        asked = []
        pg.on('dialog', lambda dg: (asked.append(dg.type), asyncio.ensure_future(dg.accept())))
        await pg.wait_for_timeout(1500); await pg.close(run_before_unload=True); await asyncio.sleep(1.0)
        check('beforeunload' in asked, 'closing the page with unsaved library changes asks first', asked)
        pg = await page(ctx, errs, NO_PICKERS)
        await pg.wait_for_timeout(600)
        st = await LIB(pg)
        rows = await pg.evaluate("document.getElementById('libList').innerText")
        check(not st['libs'] and 'Unsaved changes from last time' in rows, 'unsaved changes from last time are offered (not covered by the setting)', (st['libs'], rows[:200]))
        await pg.click('.ls-item[data-ls="restore"]'); await pg.wait_for_timeout(400)
        st = await LIB(pg)
        check(st['open'] and st['dirty'] and st['n'] == 9, 'Restore: the library with its unsaved changes', st)
        check(errs == [], 'no page errors', errs)
        await ctx.close()

        # 12. the library kept in the browser before (calcgineer:library) is offered once, to save as a file
        errs = []; ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
        old = json.dumps({'v': 2, 'formulas': [{'id': 'a1', 'name': 'Piston area', 'category': 'Pneumatik 2026', 'expression': 'pi*D^2/4', 'result': {'symbol': 'A', 'unit': 'mm^2'}, 'variables': [{'symbol': 'D', 'unit': 'mm'}]}], 'cats': ['Pneumatik 2026']})
        pg = await page(ctx, errs, FAKE_FS + "if (!localStorage.getItem('calcgineer:library')) localStorage.setItem('calcgineer:library', %s);" % json.dumps(old))
        rows = await pg.evaluate("document.getElementById('libList').innerText")
        check('The library kept in this browser' in rows and '1 formula ·' in rows, 'the old browser library is offered', rows[:200])
        await pg.click('.ls-item[data-ls="legacy"]'); await pg.wait_for_timeout(300)
        st = await LIB(pg)
        check(st['open'] and st['dirty'] and st['n'] == 1, 'opened (unsaved until saved as a file)', st)
        await pg.evaluate("window.__nextSave = 'Mina formler.cgfl'"); await menu(pg, 'save')
        await pg.wait_for_function("(() => { const l = window.__cgLib(); return !l.dirty && l.recent.includes('Mina formler.cgfl') })()", timeout=5000)
        await pg.wait_for_timeout(3000); await pg.reload(); await pg.wait_for_function('window.__cgStarted === true'); await pg.wait_for_timeout(400)
        rows = await pg.evaluate("document.getElementById('libList').innerText")
        check('The library kept in this browser' not in rows and 'Mina formler' in rows, 'once saved as a file it isn’t offered again; the file is in Recent', rows[:200])
        # a sheet no longer carries formulas
        await pg.evaluate("document.getElementById('btnText').click()"); await pg.fill('#srcArea', 'a := 1'); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
        txt = await pg.evaluate("(async () => { window.__nextSave = 'blad.cgcl'; document.getElementById('btnSave').click(); await new Promise(r => setTimeout(r, 600)); return window.__files['blad.cgcl'] || null })()")
        check(txt is not None and 'myFormulas' not in txt, 'a saved sheet carries no formulas', (txt or '')[:120])
        check(errs == [], 'no page errors', errs)
        await ctx.close()
        await b.close()

    # 13. the server folder: a library saved there and opened again
    import test_server as S
    ip = S.own_ip(); port = 19000 + os.getpid() % 900
    d = S.start_nginx(port)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
            errs = []
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script(BASE)
            await pg.goto('http://%s:%d/' % (ip, port)); await pg.wait_for_function("window.__cgStarted && window.__cgServer().state === 'ok'", timeout=20000)
            await pg.evaluate('window.__cgLoadExampleLib()'); await pg.wait_for_selector('#impSide:not([hidden])'); await pg.click('#impGoBtn'); await pg.wait_for_timeout(300); await pg.click('#impClose')
            await menu(pg, 'save'); await pg.wait_for_selector('#dlgServer[open]')
            check(await pg.text_content('#srvTitle') == 'Save the library on the server' and await pg.text_content('#srvNameRow .sa-ext') == '.cgfl', 'server folder: the server dialog, for a .cgfl')
            await pg.click('#srvList .srv-it[data-dir="users"]'); await pg.wait_for_timeout(400)
            await pg.fill('#srvName', 'Gemensam'); await pg.click('#srvGo'); await pg.wait_for_timeout(700)
            fp = os.path.join(d, 'data', 'users', 'Gemensam.cgfl')
            check(os.path.exists(fp) and len(json.load(open(fp))['formulas']) == 8, 'Gemensam.cgfl is written in the server folder')
            st = await pg.evaluate('window.__cgLib()')
            check(st['where'] == 'dav' and st['hasFile'] and not st['dirty'], 'and the library is that file now', st)
            await menu(pg, 'close'); await pg.wait_for_timeout(300)
            await pg.click('.ls-item[data-ls="recent"]'); await pg.wait_for_timeout(700)
            st = await pg.evaluate('window.__cgLib()')
            check(st['open'] and st['n'] == 8 and st['where'] == 'dav' and st['hasFile'], 'Recent opens it from the server again', st)
            check(errs == [], 'no page errors', errs)
            await b.close()
    finally:
        S.stop_nginx(d)
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    asyncio.run(main())
