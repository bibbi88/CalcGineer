# Desktop program (Xvfb + Electron, see test_electron_drag.py for the setup): open a sheet file, rename its tab, Save →
# the native dialog suggests the new name in the old folder; Enter saves it there, the old file stays
import asyncio, os, subprocess, time
from Xlib import display, X, XK
from Xlib.ext import xtest
from playwright.async_api import async_playwright
os.environ['DISPLAY'] = ':78'
xv = subprocess.Popen(['Xvfb', ':78', '-screen', '0', '1400x900x24'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)
home = '/tmp/el/home3'; subprocess.run(['rm', '-rf', home]); os.makedirs(home)
env = dict(os.environ, HOME=home, ELECTRON_DISABLE_SECURITY_WARNINGS='1'); env.pop('NODE_OPTIONS', None)
F = '/tmp/el/sheets/PD 2026-11-29.cgcl'
el = subprocess.Popen(['/tmp/el/electron/electron', '/tmp/el/app', F, '--no-sandbox', '--remote-debugging-port=9334', '--disable-gpu'], env=env, stdout=open('/tmp/el/el3.log', 'w'), stderr=subprocess.STDOUT)
d = display.Display(':78')
def key(name):
    kc = d.keysym_to_keycode(XK.string_to_keysym(name)); xtest.fake_input(d, X.KeyPress, kc); d.sync(); time.sleep(0.05); xtest.fake_input(d, X.KeyRelease, kc); d.sync()
async def main():
    async with async_playwright() as p:
        for i in range(40):
            try: b = await p.chromium.connect_over_cdp('http://127.0.0.1:9334'); break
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
        await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        tab = pg.locator('[role=tab].active .tab-name >> visible=true').first
        print('tab', await tab.inner_text())
        await tab.dblclick(); await pg.wait_for_timeout(200)
        await pg.keyboard.press('Control+a'); await pg.keyboard.type('toll 2026-11-30'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        print('msg', await pg.evaluate("(document.querySelector('.flash, #flash, .toast') || {}).innerText"))
        await pg.evaluate("document.activeElement && document.activeElement.blur()")
        t = asyncio.ensure_future(pg.keyboard.press('Control+s'))
        await asyncio.sleep(4)   # the native dialog is open now
        key('Return'); await asyncio.sleep(2)
        try: await asyncio.wait_for(t, 5)
        except Exception as e: print('ks', e)
        print('files', sorted(os.listdir('/tmp/el/sheets')))
        print('tab now', await tab.inner_text())
        await b.close()
asyncio.run(main())
el.kill(); xv.kill()
