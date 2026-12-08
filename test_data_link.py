# Data from files, read by name, and linked files read again: parameter files (name = value), JSON, tables read by
# row and column names (T["S355", "fy"]), lookup and interp, ↻ Reload, and the desktop program's automatic updates
# (window.cgNative is stood in for here), also for a sheet opened from a folder with its parameter file beside it.
# Run: python3 build.py && python3 test_data_link.py
import asyncio, os, json, base64, time, unicodedata
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.join(HERE, 'dist', 'calcgineer.html')
bad = 0
def check(ok, what, extra=''):
    global bad
    bad += not ok
    print(('ok  ' if ok else 'FAIL'), what, '' if ok else extra)
TMP = '/tmp/cg_dl'; os.makedirs(TMP, exist_ok=True)
PARAMS = '# Beam\nL = 6 m   # span\nq = 12 kN/m\ngrade = S355\nn_bolts: 4\n'
STEEL = 'grade;t [mm];fy [MPa]\nS235;16;235\nS355;16;355\nS355;40;345\nS355;63;335\n'
open(TMP + '/params.txt', 'w').write(PARAMS); open(TMP + '/steel.csv', 'w').write(STEEL)
open(TMP + '/p.json', 'w').write(json.dumps({'b': '200 mm', 'h': 0.3, 'mat': {'E': '210 GPa'}}))
TEXTS = "[...document.querySelectorAll('.region')].map(r => r.innerText.replace(/\\s+/g, ' '))"
# a stand-in for the desktop program's file access: files kept in window.__files {path: [text, mtime]}
NATIVE = """
window.__files = {}; window.__openCb = null;
const enc = t => btoa(unescape(encodeURIComponent(t)));
window.cgNative = { platform: 'linux',
  openDialog: async () => null, saveDialog: async () => null,
  readFile: async p => window.__files[p][0], writeFile: async () => true,
  onOpenFile: cb => { window.__openCb = cb; }, recent: async () => [], openRecent: async () => null, clearRecent: async () => true,
  dataDialog: async () => { const p = window.__pick; const f = window.__files[p]; return { path: p, name: p.split('/').pop(), b64: enc(f[0]), mtime: f[1] }; },
  readData: async p => { const f = window.__files[p]; if (!f) throw new Error('no'); return { path: p, name: p.split('/').pop(), b64: enc(f[0]), mtime: f[1] }; },
  statData: async p => window.__files[p] ? window.__files[p][1] : null };
"""
async def fresh(b, native=False):
    pg = await b.new_page(viewport={'width': 1440, 'height': 900})
    await pg.add_init_script("window.__cgSplashMin = 0; try { localStorage.setItem('calcgineer:termsAccepted', '1') } catch (e) {}")
    if native: await pg.add_init_script(NATIVE)
    else: await pg.add_init_script("window.showOpenFilePicker = undefined")
    pg._errs = []; pg.on('pageerror', lambda e: pg._errs.append(str(e)))
    await pg.goto(PAGE)
    await pg.wait_for_function("window.__cgStarted === true", timeout=20000) if not native else await pg.wait_for_timeout(2500)
    await pg.evaluate("document.getElementById('btnText').click()")
    await pg.fill('#srcArea', ''); await pg.click('#srcApply'); await pg.wait_for_timeout(300)
    return pg
async def insert(pg, path=None, mode=None, name=None):
    await pg.evaluate("document.getElementById('btnData').click()"); await pg.wait_for_timeout(200)
    if path:
        async with pg.expect_file_chooser() as fc: await pg.click('#dtPick')
        await (await fc.value).set_files(path)
    else: await pg.click('#dtPick')
    await pg.wait_for_timeout(500)
    if mode: await pg.check('input[name=dtMode][value=%s]' % mode)
    if name is not None: await pg.fill('#dtName', name)
    got = await pg.evaluate("[document.querySelector('input[name=dtMode]:checked').value, document.getElementById('dtName').value, document.getElementById('dtErr').textContent]")
    await pg.click('#dtGo'); await pg.wait_for_timeout(400)
    return got
async def add_lines(pg, lines):
    await pg.evaluate("document.getElementById('btnText').click()"); await pg.wait_for_timeout(200)
    src = await pg.evaluate("document.getElementById('srcArea').value")
    await pg.fill('#srcArea', src + '\n' + '\n'.join(lines)); await pg.click('#srcApply'); await pg.wait_for_timeout(700)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # --- the browser: a parameter file, a table by names, lookup, interp, text values
        pg = await fresh(b)
        got = await insert(pg, TMP + '/params.txt')
        check(got[0] == 'params' and got[1] == '', 'a name = value file is read as parameters, no prefix', got)
        got = await insert(pg, TMP + '/steel.csv')
        check(got[0] == 'table' and got[1] == 'steel', 'a table with names in its first column is a table named after the file', got)
        await add_lines(pg, ['f_y := steel[grade, "fy"]', 'f_y =', 'lookup(steel, "t", 30 mm, "fy") =', 'interp(steel, "t", 28 mm, "fy") =',
                             'M := q*L^2/8', 'M = kN*m', '"Grade {grade}, {n_bolts} bolts, fy {f_y}', 'steel["S999", "fy"] ='])
        t = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate(TEXTS)))
        check('f y = 355 M P a' in t, 'steel[grade, "fy"] by a name from the parameter file', t[:400])
        check('= 345 M P a' in t, 'lookup: the first row at or above 30 mm')
        check('= 350 M P a' in t, 'interp: 350 MPa at 28 mm')
        check('= 54 k N ⋅ m' in t, 'parameters with units in a formula: q L²/8 = 54 kN·m')
        check('Grade S355' in t and '"S355"' not in t.split('Grade')[1] and '4 bolts' in t, 'text values show as text (no quotes)', t[-300:])
        check('No row of the table starts with “S999”' in (await pg.evaluate("document.querySelectorAll('.region')[document.querySelectorAll('.region').length-1].innerText + document.body.innerHTML")).replace('&nbsp;', ' '), 'an unknown row name says so')
        # JSON parameters with a prefix
        got = await insert(pg, TMP + '/p.json', name='s')
        await add_lines(pg, ['s_b*s_h =', 's_mat_E ='])
        t = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate(TEXTS)))
        check(got[0] == 'params' and '= 60 m m' in t and '= 210 G P a' in t, 'JSON: an object gives parameters, with a prefix (s_b, s_h, s_mat_E)', t[-200:])
        # saved and opened again: the table keeps its file link
        src = await pg.evaluate("document.getElementById('srcArea').value")
        check('"file":{"name":"params.txt"' in src, 'the sheet keeps where the data came from')
        check(not pg._errs, 'no script errors (browser)', pg._errs[:3]); await pg.close()

        # --- the desktop program: picked file, updated by itself when it is saved
        pg = await fresh(b, native=True)
        await pg.evaluate("window.__files['/home/u/calc/params.txt'] = [%s, 1000]; window.__pick = '/home/u/calc/params.txt'" % json.dumps(PARAMS))
        got = await insert(pg)
        await add_lines(pg, ['M := q*L^2/8', 'M = kN*m'])
        t = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate(TEXTS)))
        check('54 k N ⋅ m' in t, 'desktop: parameters from the picked file', t[-200:])
        await pg.evaluate("window.__files['/home/u/calc/params.txt'] = [%s, 2000]" % json.dumps(PARAMS.replace('L = 6 m', 'L = 8 m')))
        await pg.wait_for_timeout(3500)
        t = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate(TEXTS)))
        check('96 k N ⋅ m' in t, 'desktop: the file saved with L = 8 m → the sheet updates by itself (96 kN·m)', t[-200:])
        # the inspector: linked, with Reload
        await pg.evaluate("[...document.querySelectorAll('.region')].find(r => r.innerText.includes('parameters')).querySelector('.render').dispatchEvent(new MouseEvent('mousedown', {bubbles: true}))")
        await pg.locator('.region', has_text='parameters').first.click(); await pg.wait_for_timeout(300)
        ins = await pg.evaluate("document.getElementById('inBody') ? document.getElementById('inBody').innerText : document.body.innerText")
        check('Linked to' in ins and 'Reload' in ins, 'the inspector says it is linked and offers ↻ Reload', ins[:300])
        check(not pg._errs, 'no script errors (desktop)', pg._errs[:3]); await pg.close()

        # --- a sheet opened from a folder, its parameter file beside it (changed since the sheet was saved)
        pg = await fresh(b, native=True)
        sheet = {'regions': [{'id': 'r1', 'text': '', 'x': 20, 'y': 20, 'table': {'name': '', 'mode': 'params', 'cols': [{'name': 'name', 'unit': ''}, {'name': 'value', 'unit': ''}], 'rows': [['L', '6 m'], ['q', '12 kN/m']], 'source': 'params.txt', 'file': {'name': 'params.txt', 'rel': 'params.txt', 'mtime': 1, 'opts': {'header': False, 'unitRow': False, 'sheet': ''}}}},
                             {'id': 'r2', 'text': 'M := q*L^2/8', 'x': 20, 'y': 200}, {'id': 'r3', 'text': 'M = kN*m', 'x': 20, 'y': 240}]}
        await pg.evaluate("window.__files['/x/ex/example.cgcl'] = [%s, 1]; window.__files['/x/ex/params.txt'] = [%s, 5]" % (json.dumps(json.dumps(sheet)), json.dumps(PARAMS.replace('q = 12 kN/m', 'q = 10 kN/m'))))
        await pg.evaluate("window.__openCb('/x/ex/example.cgcl')"); await pg.wait_for_timeout(2000)
        t = unicodedata.normalize('NFKC', ' | '.join(await pg.evaluate(TEXTS)))
        check('45 k N ⋅ m' in t, 'opened from its folder: the parameter file beside it is read (q = 10 kN/m → 45 kN·m)', t[-200:])
        check(not pg._errs, 'no script errors (sheet with its folder)', pg._errs[:3]); await pg.close()
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
asyncio.run(main())
