"""Drags in the DESKTOP program (Electron) with real X mouse events, which Playwright's page drags don't give:
a formula onto the bin, onto a category, or onto the sheet. Not in runall.sh: it needs Xvfb, python-xlib
(pip install python-xlib) and the Electron zip (~/.cache/electron/electron-v<version>-linux-x64.zip, unzipped to
/tmp/el/electron), and the program with its node_modules:
    cp -r dist/electron /tmp/el/app && (cd /tmp/el/app && npm install --omit=dev)
    python3 test_electron_drag.py /tmp/el/app [bin|cat|sheet]
It found that the desktop program cancelled a formula drag as it started when the page changed in dragstart."""
import asyncio, os, subprocess, sys, time, json
from Xlib import display, X
from Xlib.ext import xtest
from playwright.async_api import async_playwright
APP = sys.argv[1]
os.environ['DISPLAY'] = ':77'
xv = subprocess.Popen(['Xvfb', ':77', '-screen', '0', '1400x900x24'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)
home = '/tmp/el/home'; subprocess.run(['rm', '-rf', home]); os.makedirs(home)
env = dict(os.environ, HOME=home, ELECTRON_DISABLE_SECURITY_WARNINGS='1'); env.pop('NODE_OPTIONS', None)
el = subprocess.Popen(['/tmp/el/electron/electron', APP, '--no-sandbox', '--remote-debugging-port=9333', '--disable-gpu'], env=env, stdout=open('/tmp/el/el.log', 'w'), stderr=subprocess.STDOUT)
d = display.Display(':77')
def mv(x, y): xtest.fake_input(d, X.MotionNotify, x=int(x), y=int(y)); d.sync()
def btn(down): xtest.fake_input(d, X.ButtonPress if down else X.ButtonRelease, 1); d.sync()
async def main():
    async with async_playwright() as p:
        for i in range(40):
            try: b = await p.chromium.connect_over_cdp('http://127.0.0.1:9333'); break
            except Exception: await asyncio.sleep(0.5)
        pg = None
        for i in range(80):
            for c in b.contexts:
                for q in c.pages:
                    try:
                        if await q.evaluate('!!window.__cgStarted'): pg = q
                    except Exception: pass
            if pg: break
            await asyncio.sleep(0.5)
        print('page', pg.url[:60])
        await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        await pg.evaluate("localStorage.setItem('calcgineer:termsAccepted','1')")
        await pg.evaluate('window.__cgLoadExampleLib()'); await pg.wait_for_timeout(800)
        await pg.click('#impGoBtn'); await pg.wait_for_timeout(500); await pg.click('#impClose')
        MODE = sys.argv[2] if len(sys.argv) > 2 else 'bin'
        if MODE != 'sheet': await pg.click('#libEditTop'); await pg.wait_for_timeout(400)
        else: await pg.evaluate("document.querySelector('.lib-pin, #libPin') && 0")
        await pg.evaluate("document.querySelectorAll('#libList details.cat').forEach(d => d.open = true)")
        off = await pg.evaluate("[window.screenX + (window.outerWidth - window.innerWidth) / 2, window.screenY + (window.outerHeight - window.innerHeight)]")
        bb = await pg.evaluate("(() => { const r = document.querySelectorAll('#libList .f-item .f-btn')[1].getBoundingClientRect(); return [r.left + 30, r.top + r.height / 2]; })()")
        n0 = await pg.evaluate("document.querySelectorAll('#libList .f-item').length")
        print('offset', off, 'formula at', bb, 'formulas', n0)
        sx, sy = off[0] + bb[0], off[1] + bb[1]
        await pg.evaluate("window.__dl = []; ['dragstart','dragenter','dragover','drop','dragend'].forEach(t => document.addEventListener(t, e => { if (window.__dl.length < 400) window.__dl.push(t + ':' + (e.target.id || e.target.className || e.target.tagName).toString().slice(0, 20)); }, true))")
        mv(sx, sy); time.sleep(0.3); btn(True); time.sleep(0.15)
        for k in range(1, 25): mv(sx + k, sy + k * 3); time.sleep(0.03)
        time.sleep(0.5)
        state = await asyncio.wait_for(pg.evaluate("[document.getElementById('libList').classList.contains('dragging-f'), getComputedStyle(document.getElementById('libBin')).display]"), 5)
        print('during drag: dragging-f, bin display =', state)
        if MODE == 'bin': js = "document.getElementById('libBin')"
        elif MODE == 'cat': js = "[...document.querySelectorAll('#libList details.cat > summary')].pop()"
        else: js = "document.getElementById('canvas')"
        await pg.evaluate("window.__cats0 = JSON.stringify(window.__cgLib().libs[0].fcats)")
        bin_ = await pg.evaluate("(() => { const r = %s.getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 150), r.top + Math.min(r.height / 2, 200), r.height]; })()" % js)
        print('bin', bin_)
        tx, ty = off[0] + bin_[0], off[1] + bin_[1]
        for k in range(1, 21): mv(sx + (tx - sx) * k / 20, sy + 72 + (ty - sy - 72) * k / 20); time.sleep(0.03)
        for k in range(6): mv(tx + (k % 3) * 3, ty + (k % 2) * 2); time.sleep(0.12)
        time.sleep(0.3)
        print('under target', await pg.evaluate("(() => { const e = document.elementFromPoint(%f, %f); return e && (e.id || e.className) })()" % (bin_[0], bin_[1])))
        btn(False); time.sleep(0.8)
        dl = await pg.evaluate("window.__dl")
        print('events', len(dl), [x for x in dl if not x.startswith('dragover')][-12:], [x for x in dl if x.startswith('dragover')][-3:])
        try:
            n1 = await asyncio.wait_for(pg.evaluate("document.querySelectorAll('#libList .f-item').length"), 5)
            print('formulas after drop', n1, '(deleted)' if n1 == n0 - 1 else '(NOT deleted)')
        except Exception as e: print('page did not answer', e)
        # does the page still react to a click?
        mv(off[0] + 700, off[1] + 400); btn(True); btn(False); time.sleep(0.4)
        print('open dialog:', await pg.evaluate("[...document.querySelectorAll('dialog[open]')].map(d => d.id).join(',')"))
        print('categories changed:', await pg.evaluate("JSON.stringify(window.__cgLib().libs[0].fcats) !== window.__cats0"), 'regions on sheet:', await pg.evaluate("document.querySelectorAll('.region').length"))
        print('still dragging?', await asyncio.wait_for(pg.evaluate("document.getElementById('libList').classList.contains('dragging-f')"), 5))
        await b.close()
try: asyncio.run(main())
finally:
    el.kill(); xv.kill()
