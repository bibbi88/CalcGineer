# Writes src/licenses.json (the About & licenses window) from the licence files in .deps/node_modules.
# Run after changing a library version:  python3 licenses.py && python3 build.py
import json, os
D = '.deps/node_modules'
def pkg(d): return json.load(open(os.path.join(D, d, 'package.json')))
def text(d, *names):
    for n in names:
        p = os.path.join(D, d, n)
        if os.path.isfile(p): return open(p, encoding='utf-8').read().strip()
    raise SystemExit('no licence file in ' + d)
MIT = '''Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.'''
out = []
def add(d, what, url, *files, where='Built in'):
    p = pkg(d)
    t = text(d, *files)
    if d == 'mathjs': t += '\n\n' + text(d, 'NOTICE')
    out.append({'name': p.get('name'), 'version': p.get('version'), 'license': p.get('license'), 'url': url, 'what': what, 'where': where, 'text': t})
add('mathjs', 'Mathematics library: numbers, units, matrices and the formula parser', 'https://mathjs.org', 'LICENSE')
add('katex', 'Typesetting of the formulas', 'https://katex.org', 'LICENSE')
add('mathlive', 'The typeset editor, with the KaTeX fonts it uses', 'https://mathlive.io', 'LICENSE.txt', where='Built in')
add('jspdf', 'PDF export', 'https://github.com/parallax/jsPDF', 'LICENSE', where='Built in')
add('xlsx', 'Reading Excel files (Data from a file)', 'https://sheetjs.com', 'LICENSE', where='Built in')
add('@fontsource-variable/archivo', 'The Archivo typeface', 'https://fonts.google.com/specimen/Archivo', 'LICENSE', where='Built in')
add('@fontsource/jetbrains-mono', 'The JetBrains Mono typeface', 'https://www.jetbrains.com/lp/mono/', 'LICENSE', where='Built in')
out.append({'name': 'STIX Two (Math, Text)', 'version': '2.13', 'license': 'OFL-1.1', 'url': 'https://www.stixfonts.org', 'what': 'The typeface of the formulas, on the sheet and in the typeset editor (Latin, Greek and mathematical signs)', 'where': 'Built in',
            'text': open('deps-src/stix-two/OFL.txt', encoding='utf-8').read().strip()})
out.append({'name': 'CoolProp', 'version': '', 'license': 'MIT', 'url': 'https://coolprop.org', 'what': 'Fluid properties (PropsSI, HAPropsSI), compiled to WebAssembly', 'where': 'A separate module, loaded in Settings → CoolProp',
            'text': 'MIT License\n\nCopyright (c) Ian H. Bell and the CoolProp contributors (see coolprop.org)\n\n' + MIT})
out.append({'name': 'Electron', 'version': '', 'license': 'MIT', 'url': 'https://www.electronjs.org', 'what': 'The desktop program (Windows, macOS, Linux) only', 'where': 'Desktop program only; it includes Chromium, whose own licences come with the program (LICENSES.chromium.html)',
            'text': 'MIT License\n\nCopyright (c) Electron contributors\nCopyright (c) 2013-2020 GitHub Inc.\n\n' + MIT})
out.append({'name': 'DejaVu Sans', 'version': '2.37', 'license': 'Bitstream Vera (DejaVu changes public domain)', 'url': 'https://dejavu-fonts.github.io', 'what': 'Typeface for exported graph PDFs (a subset: Latin, Greek, symbols)', 'where': 'Built in',
            'text': 'Fonts are (c) Bitstream (see below). DejaVu changes are in public domain.\n\nCopyright (c) 2003 by Bitstream, Inc. All Rights Reserved. Bitstream Vera is a trademark of Bitstream, Inc.\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof the fonts accompanying this license ("Fonts") and associated\ndocumentation files (the "Font Software"), to reproduce and distribute the\nFont Software, including without limitation the rights to use, copy, merge,\npublish, distribute, and/or sell copies of the Font Software, and to permit\npersons to whom the Font Software is furnished to do so, subject to the\nfollowing conditions:\n\nThe above copyright and trademark notices and this permission notice shall\nbe included in all copies of one or more of the Font Software typefaces.\n\nThe Font Software may be modified, altered, or added to, and in particular\nthe designs of glyphs or characters in the Fonts may be modified and\nadditional glyphs or characters may be added to the Fonts, only if the fonts\nare renamed to names not containing either the words "Bitstream" or the word\n"Vera".\n\nThis License becomes null and void to the extent applicable to Fonts or Font\nSoftware that has been modified and is distributed under the "Bitstream\nVera" names.\n\nThe Font Software may be sold as part of a larger software package but no\ncopy of one or more of the Font Software typefaces may be sold by itself.\n\nTHE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS\nOR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT,\nTRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL BITSTREAM OR THE GNOME\nFOUNDATION BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING\nANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES,\nWHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF\nTHE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE\nFONT SOFTWARE.\n\nExcept as contained in this notice, the names of Gnome, the Gnome\nFoundation, and Bitstream Inc., shall not be used in advertising or\notherwise to promote the sale, use or other dealings in this Font Software\nwithout prior written authorization from the Gnome Foundation or Bitstream\nInc., respectively. For further information, contact: fonts at gnome dot\norg.'})
json.dump({'mit': MIT, 'items': out}, open('src/licenses.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('src/licenses.json', len(out), 'items', os.path.getsize('src/licenses.json'), 'bytes')
