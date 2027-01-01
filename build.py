# Builds dist/calcgineer.html from src/: app.html with engine.js, library.json and the CoolProp parts put back in.
import re, os
os.makedirs('dist', exist_ok=True)
html = open('src/app.html', encoding='utf-8').read()
import json
# /*@json:file@*/ puts a file in as a JavaScript string (the help pages); /*@file@*/ as it is
for fn in re.findall(r'/\*@json:([\w.\-]+)@\*/', html):
    txt = json.dumps(open('src/' + fn, encoding='utf-8').read(), ensure_ascii=False).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    html = html.replace('/*@json:' + fn + '@*/', txt, 1)
for fn in re.findall(r'/\*@([\w.\-]+)@\*/', html):
    html = html.replace('/*@' + fn + '@*/', open('src/' + fn, encoding='utf-8').read(), 1)
# The version shown under the logo: the build date as yymmdd
import datetime
_now = datetime.datetime.now()
# the date it was made, written out under the logo: 5 Nov 2026
html = html.replace('__BUILDDATE__', '%d %s %d' % (_now.day, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][_now.month - 1], _now.year))
html = html.replace('__BUILD__', datetime.datetime.now().strftime('%y%m%d'))
# the program's version (as the desktop program has it): saved files record it, so compatibility can be followed
import json as _json
html = html.replace('__APPVER__', _json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'electron', 'package.json'), encoding='utf-8'))['version'])
# The libraries and fonts, built in (put in last, so nothing above reads inside them)
import base64, gzip
deps = '.deps/node_modules'
def _lib(path):
    t = open(path, encoding='utf-8').read()
    t = re.sub(r'\n?//# sourceMappingURL=\S+\s*$', '', t)
    assert '</script' not in t.lower(), path
    return t
def _gz64(b): return base64.b64encode(gzip.compress(b, 9, mtime=0)).decode()
_vendor = {'mathlive': _gz64(_lib(deps + '/mathlive/mathlive.min.js').encode()),
           'jspdf': _gz64(_lib(deps + '/jspdf/dist/jspdf.umd.min.js').encode()),
           'xlsx': _gz64(_lib(deps + '/xlsx/dist/xlsx.full.min.js').encode()),
           'mlfonts': {f[:-6]: base64.b64encode(open(deps + '/mathlive/fonts/' + f, 'rb').read()).decode()
                       for f in sorted(os.listdir(deps + '/mathlive/fonts')) if f.endswith('.woff2')}}
assert json.load(open(deps + '/xlsx/package.json'))['version'] == '0.20.3', 'SheetJS 0.20.3 (from cdn.sheetjs.com) in .deps'
# fonts: Archivo (variable, latin + latin-ext) and JetBrains Mono 400/500 (latin, latin-ext, greek) as data: URIs
def _fontcss():
    out = []
    for pkgdir, files, rename, keep in [(deps + '/@fontsource-variable/archivo', ['wdth.css'], ("'Archivo Variable'", "'Archivo'"), ('latin',)),
                                        (deps + '/@fontsource/jetbrains-mono', ['400.css', '500.css'], None, ('latin', 'greek')),
                                        # Archivo has no Greek: Inter's Greek letters (a plain sans like it) under the name Archivo,
                                        # so σ, π, Ω in a text are drawn in the text's style, not borrowed from some other font
                                        (deps + '/@fontsource-variable/inter', ['wght.css', 'wght-italic.css'], ("'Inter Variable'", "'Archivo'"), ('greek',))]:
        for f in files:
            c = open(pkgdir + '/' + f, encoding='utf-8').read()
            if rename: c = c.replace(*rename)
            for blk in re.findall(r'@font-face\s*\{[^}]*\}', c):
                m = re.search(r'url\(\./files/([^)]+)\)', blk)
                if not m or not any(('-' + k + '-') in m.group(1) for k in keep) or 'ext' in m.group(1) and 'cyrillic' in m.group(1): continue
                if 'cyrillic' in m.group(1) or 'vietnamese' in m.group(1) or 'greek-ext' in m.group(1): continue
                data = base64.b64encode(open(pkgdir + '/files/' + m.group(1), 'rb').read()).decode()
                out.append(blk.replace(m.group(0), 'url(data:font/woff2;base64,' + data + ')'))
    return '\n'.join(out)
# STIX Two, built in (made by tools/mkstix.py): the formulas' letters, the same on the sheet and in the editor on
# every computer ('CG Math' for MathML, 'CG Text' regular and italic for MathLive)
def _stixcss():
    d = 'deps-src/stix-two/'
    f = lambda fam, fn, style: "@font-face { font-family: '%s'; font-style: %s; font-weight: 400; font-display: block; src: url(data:font/woff2;base64,%s) format('woff2'); }" % (fam, style, base64.b64encode(open(d + fn, 'rb').read()).decode())
    return '\n'.join([f('CG Math', 'STIXTwoMath-Regular.woff2', 'normal'), f('CG Text', 'STIXTwoText-Regular.woff2', 'normal'), f('CG Text', 'STIXTwoText-Italic.woff2', 'italic')])
html = html.replace('/*@build:fonts@*/', _fontcss() + '\n' + _stixcss(), 1)
html = html.replace('/*@build:vendor@*/', json.dumps(_vendor, separators=(',', ':')), 1)
html = html.replace('/*@lib:mathjs@*/', _lib(deps + '/mathjs/lib/browser/math.js'), 1)
html = html.replace('/*@lib:katex@*/', _lib(deps + '/katex/dist/katex.min.js'), 1)
assert 'googleapis' not in html and 'cdn.jsdelivr.net/npm/mathjs' not in html.split('id="cgLibrary"')[0][-2000:]
open('dist/calcgineer.html', 'w', encoding='utf-8').write(html)
print('dist/calcgineer.html', round(len(html.encode()) / 1e6, 2), 'MB')

# CoolProp as its own module file, loaded once in CalcGineer (Settings -> CoolProp) and kept in the browser
mod = { 'app': 'CalcGineer', 'module': 'coolprop', 'version': datetime.datetime.now().strftime('%y%m%d'),
        'about': 'CoolProp (coolprop.org), compiled to WebAssembly, for fluid properties in CalcGineer: PropsSI, HAPropsSI, Props1SI, PhaseSI.',
        'glue': open('src/coolprop-glue.js', encoding='utf-8').read(),
        'wasm': open('src/coolprop.wasm.b64', encoding='utf-8').read().strip(),
        # its fluid property formulas: offered for the library when the module is loaded
        'formulas': json.load(open('src/coolprop-formulas.json', encoding='utf-8')) }
open('dist/calcgineer-coolprop.cgmod', 'w', encoding='utf-8').write(json.dumps(mod))
print('dist/calcgineer-coolprop.cgmod', round(os.path.getsize('dist/calcgineer-coolprop.cgmod') / 1e6, 2), 'MB')
# Modules others can load (Settings → Modules): JSON { app, module, name, version, about, api, code, css }
beam = { 'app': 'CalcGineer', 'module': 'beam', 'name': 'Beam diagrams', 'version': '0.5.0', 'api': 1,
         'about': 'Beam regions: supports, point loads, distributed loads and moments, with the shear force and bending moment diagrams and the results (reactions, M_max, V(x), M(x)) for the sheet.',
         'code': open('src/modules/beam.js', encoding='utf-8').read(),
         'css': open('src/modules/beam.css', encoding='utf-8').read() }
open('dist/calcgineer-beam.cgmod', 'w', encoding='utf-8').write(json.dumps(beam))
print('dist/calcgineer-beam.cgmod', round(os.path.getsize('dist/calcgineer-beam.cgmod') / 1e3, 1), 'kB')
gears = { 'app': 'CalcGineer', 'module': 'gears', 'name': 'Gears', 'version': '0.5.0', 'api': 1,
          'about': 'A spur gear pair: involute geometry (module, teeth, pressure angle, profile shift), centre distance, contact ratio, speeds, torques and tooth forces, drawn in mesh.',
          'code': open('src/modules/gears.js', encoding='utf-8').read(),
          'css': open('src/modules/gears.css', encoding='utf-8').read() }
open('dist/calcgineer-gears.cgmod', 'w', encoding='utf-8').write(json.dumps(gears))
print('dist/calcgineer-gears.cgmod', round(os.path.getsize('dist/calcgineer-gears.cgmod') / 1e3, 1), 'kB')
machine = { 'app': 'CalcGineer', 'module': 'machine', 'name': 'Machine elements', 'version': '0.5.0', 'api': 1,
            'about': 'Standard tables for machine elements, read by name in formulas: ISO metric threads, bolt property classes, parallel keys, deep groove ball bearings, materials and gear modules.',
            'code': open('src/modules/machine.js', encoding='utf-8').read(),
            'css': open('src/modules/machine.css', encoding='utf-8').read() }
open('dist/calcgineer-machine.cgmod', 'w', encoding='utf-8').write(json.dumps(machine))
print('dist/calcgineer-machine.cgmod', round(os.path.getsize('dist/calcgineer-machine.cgmod') / 1e3, 1), 'kB')
simu = { 'app': 'CalcGineer', 'module': 'simumath', 'name': 'SimuMath', 'version': '0.5.0', 'api': 1,
         'about': 'Block diagrams simulated over time: sources, math, integrators, transfer functions, PID, switches and scopes, with units. The results come to the sheet as x(t), vectors or a table.',
         'code': open('src/modules/simumath-engine.js', encoding='utf-8').read() + open('src/modules/simumath.js', encoding='utf-8').read(),
         'css': open('src/modules/simumath.css', encoding='utf-8').read() }
open('dist/calcgineer-simumath.cgmod', 'w', encoding='utf-8').write(json.dumps(simu))
print('dist/calcgineer-simumath.cgmod', round(os.path.getsize('dist/calcgineer-simumath.cgmod') / 1e3, 1), 'kB')

# The installable version (PWA): a folder to put on a web address (GitHub Pages, a school server …)
import shutil
pw = 'dist/pwa'
if os.path.isdir(pw): shutil.rmtree(pw)
os.makedirs(pw)
# a dev build (ci/make-dev.py: version x.y.z-dev.n), put on …/CalcGineer/dev/: its own storage (dev-storage.js, first in
# the page), its own name and its own offline cache, so it never touches the normal CalcGineer's on the same address
pw_dev = '-dev.' in _json.load(open('electron/package.json', encoding='utf-8'))['version']
pw_stamp = datetime.datetime.now().strftime('%y%m%d%H%M%S')   # the offline worker takes only the page with its own stamp
head = ('<meta name="cg-pwa" content="1">\n<meta name="cg-build" content="' + pw_stamp + '">\n<link rel="manifest" href="manifest.webmanifest">\n'
        '<meta name="theme-color" content="#173f34">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n')
if pw_dev: head = '<script>' + open('pwa/dev-storage.js', encoding='utf-8').read() + '</script>\n' + head
page = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + head, 1)
assert page != html, 'charset meta not found'
open(pw + '/index.html', 'w', encoding='utf-8').write(page)
for f in os.listdir('pwa'):
    if f == 'dev-storage.js': continue
    if f == 'sw.js':
        sw = open('pwa/sw.js', encoding='utf-8').read().replace('__BUILD__', pw_stamp).replace('__APPVER__', _json.load(open('electron/package.json', encoding='utf-8'))['version'])
        if pw_dev: sw = sw.replace("const KIND = 'calcgineer-';", "const KIND = 'calcgineer-dev-';", 1)
        open(pw + '/sw.js', 'w', encoding='utf-8').write(sw)
    elif f == 'manifest.webmanifest' and pw_dev:
        m = _json.load(open('pwa/' + f, encoding='utf-8'))
        m['name'] = m['short_name'] = 'CalcGineer Dev'
        m['description'] = 'CalcGineer built from the dev branch, to try what comes next. Its documents are kept apart from CalcGineer\'s.'
        _json.dump(m, open(pw + '/' + f, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
    else:
        shutil.copy('pwa/' + f, pw + '/' + f)
shutil.copy('dist/calcgineer-coolprop.cgmod', pw + '/calcgineer-coolprop.cgmod')
# The module store (Settings → Modules): modules/index.json lists every module built here, with the name, version and
# description each one carries, its size and checksum, and the files beside it. A new .cgmod is listed by itself.
import hashlib, glob as _glob
os.makedirs(pw + '/modules')
_idx = []
for _f in sorted(_glob.glob('dist/calcgineer-*.cgmod')):
    _b = open(_f, 'rb').read(); _m = _json.loads(_b)
    _idx.append({ 'id': _m.get('module'), 'name': _m.get('name') or ('CoolProp' if _m.get('module') == 'coolprop' else _m.get('module')),
                  'version': str(_m.get('version', '')), 'about': _m.get('about', ''), 'api': _m.get('api'),
                  'file': os.path.basename(_f), 'size': len(_b), 'sha256': hashlib.sha256(_b).hexdigest(),
                  # what it does, without its version: the app compares this with the one it has, to offer an update
                  'content': hashlib.sha256(((_m.get('glue', '') + '\n' + _m.get('wasm', '')) if _m.get('module') == 'coolprop' else (_m.get('code', '') + '\n' + (_m.get('css') or ''))).encode('utf-8')).hexdigest() })
    shutil.copy(_f, pw + '/modules/' + os.path.basename(_f))
_json.dump({ 'app': 'CalcGineer', 'store': 'CalcGineer modules', 'built': datetime.datetime.now().strftime('%Y-%m-%d'), 'modules': _idx },
           open(pw + '/modules/index.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(pw + '/', sorted(os.listdir(pw)))

# The desktop program (Electron): the project in dist/electron, with the app and its libraries inside (works offline)
el = 'dist/electron'
if os.path.isdir(el): shutil.rmtree(el)
shutil.copytree('electron', el, ignore=shutil.ignore_patterns('node_modules', 'release'))
# the page already has its libraries and fonts built in; the fonts are also kept as files for the startup window
page = html
fdir = el + '/app/fonts'; os.makedirs(fdir)
css = []
for pkgdir, files, rename in [(deps + '/@fontsource-variable/archivo', ['wdth.css'], ("'Archivo Variable'", "'Archivo'")),
                              (deps + '/@fontsource/jetbrains-mono', ['400.css', '500.css'], None)]:
    for f in files:
        c = open(pkgdir + '/' + f, encoding='utf-8').read()
        if rename: c = c.replace(*rename)
        for w in re.findall(r'url\(\./files/([^)]+)\)', c):
            shutil.copy(pkgdir + '/files/' + w, fdir + '/' + w)
        css.append(c.replace('url(./files/', 'url(./'))
open(fdir + '/fonts.css', 'w', encoding='utf-8').write('\n'.join(css))
open(el + '/app/index.html', 'w', encoding='utf-8').write(page)
# the desktop program's startup window: the same startup screen as the page, on its own (shown before the page loads)
_css = re.search(r'<style id="cgSplashCss">.*?</style>', page, re.S).group(0)
_mk = re.search(r'<!--cgSplash-->(.*?)<script>', page, re.S).group(1)
open(el + '/app/splash.html', 'w', encoding='utf-8').write('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CalcGineer</title>'
    '<link href="fonts/fonts.css" rel="stylesheet"><script>try { var t = new URLSearchParams(location.search).get("theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) {}</script>'
    + _css + '<style>html, body { margin: 0; overflow: hidden; } #cgSplash { border-radius: 10px; border: 1px solid rgba(0,0,0,.12); box-sizing: border-box; }</style></head><body>' + _mk + '</body></html>')
shutil.copy('dist/calcgineer-coolprop.cgmod', el + '/app/calcgineer-coolprop.cgmod')
pkg = json.load(open(el + '/package.json'))
print(el + '/', 'version', pkg['version'])
# the example formulas (offered in the empty library and the help) and the former built-in library, as library files
import shutil as _sh
_sh.copy('src/example-library.json', 'dist/calcgineer-example-formulas.json')
_sh.copy('src/calcgineer-former-default-library.json', 'dist/calcgineer-former-default-library.json')
