# Save and Open on a server folder (WebDAV), as in the Docker setup: nginx serves CalcGineer at / and a shared folder at
# /dav/ (PUT, MKCOL, autoindex; no PROPFIND). Starts its own nginx (needs nginx with the dav module: apt install nginx).
#                                                                                       python3 test_server.py
import asyncio, json, os, shutil, socket, subprocess, sys, tempfile, time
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

def own_ip():
    # not localhost: a page on a plain http address that isn't the computer itself is what the users have
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.connect(('192.0.2.200', 9)); ip = s.getsockname()[0]; s.close()
        if not ip.startswith('127.'): return ip
    except OSError: pass
    return '127.0.0.1'

def start_nginx(port, with_dav=True):
    nginx = shutil.which('nginx') or '/usr/sbin/nginx'
    if not os.path.exists(nginx): print('SKIP nginx is not installed (apt install nginx)'); sys.exit(0)
    d = tempfile.mkdtemp(prefix='cgsrv')
    for sub in ('html', 'data/users/tobias', 'logs', 'body'): os.makedirs(os.path.join(d, sub), exist_ok=True)
    # (run as root, nginx's workers are 'nobody': they must get through and write in the shared folder)
    os.chmod(d, 0o755); os.chmod(os.path.join(d, 'html'), 0o755)
    for root, dirs, _ in os.walk(os.path.join(d, 'data')):
        for x in dirs: os.chmod(os.path.join(root, x), 0o777)
    os.chmod(os.path.join(d, 'data'), 0o777)
    shutil.copy(os.path.join(HERE, 'dist', 'calcgineer.html'), os.path.join(d, 'html', 'index.html'))
    dav = '''    location /dav/ {
        alias %s/data/;
        dav_methods PUT DELETE MKCOL COPY MOVE;
        create_full_put_path on;
        autoindex on;
        autoindex_exact_size off;
        autoindex_localtime on;
    }''' % d if with_dav else ''
    conf = '''worker_processes 1;
pid %(d)s/nginx.pid;
error_log %(d)s/logs/error.log;
events {}
http {
  include /etc/nginx/mime.types;
  access_log %(d)s/logs/access.log;
  client_body_temp_path %(d)s/body;
  proxy_temp_path %(d)s/body; fastcgi_temp_path %(d)s/body; uwsgi_temp_path %(d)s/body; scgi_temp_path %(d)s/body;
  server {
    listen %(port)d;
    root %(d)s/html;
    index index.html;
    location / { try_files $uri $uri/ /index.html; }
%(dav)s
  }
}
''' % {'d': d, 'port': port, 'dav': dav}
    open(os.path.join(d, 'nginx.conf'), 'w').write(conf)
    subprocess.run([nginx, '-c', os.path.join(d, 'nginx.conf'), '-p', d, '-e', os.path.join(d, 'logs', 'error.log')], check=True)
    time.sleep(0.4)
    return d

def stop_nginx(d):
    try: subprocess.run(['kill', open(os.path.join(d, 'nginx.pid')).read().strip()])
    except Exception: pass

async def open_at(ctx, errs, url):
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(url)
    await pg.wait_for_function("window.__cgStarted === true", timeout=20000)
    await pg.wait_for_function("window.__cgServer && window.__cgServer().state !== 'checking' && window.__cgServer().state !== 'off' || !window.__cgServer", timeout=10000)
    await pg.wait_for_timeout(300)
    return pg

async def dlg_items(pg):
    await pg.wait_for_function("!document.querySelector('#srvList .srv-none') || !/Reading/.test(document.querySelector('#srvList').textContent)")
    await pg.wait_for_timeout(150)
    return await pg.evaluate("[...document.querySelectorAll('#srvList .srv-it .nm')].map(x => x.textContent)")

async def main():
    ip = own_ip(); port = 18000 + os.getpid() % 1000
    d = start_nginx(port)
    data = os.path.join(d, 'data')
    url = 'http://%s:%d/' % (ip, port)
    try:
        async with async_playwright() as p:
            errs = []
            b, ctx = await R.context(p)
            pg = await open_at(ctx, errs, url)
            st = await pg.evaluate("window.__cgServer()")
            check(st['state'] == 'ok' and st['root'] == url + 'dav/', 'the shared folder dav/ next to CalcGineer is found', st)
            check(await pg.evaluate("window.isSecureContext") is False, '(the page is on a plain http address, as on a school server)')
            await T.sheet(pg, '@40,40 p := 6 bar\n@40,80 F := p*2 cm^2 = N')

            # Save: the server dialog, into users/tobias, under a new name
            await pg.click('#btnSave'); await pg.wait_for_selector('#dlgServer[open]')
            check(await pg.text_content('#srvTitle') == 'Save on the server', 'Save opens the server’s save dialog')
            check(await dlg_items(pg) == ['users'], 'it lists the top folder', await dlg_items(pg))
            await pg.click('#srvList .srv-it[data-dir="users"]'); await dlg_items(pg)
            await pg.click('#srvList .srv-it[data-dir="tobias"]'); items = await dlg_items(pg)
            check(items == ['..'] and 'No sheets' in await pg.text_content('#srvList'), 'into users/tobias (empty)', items)
            check(await pg.evaluate("[...document.querySelectorAll('#srvPath button')].map(b => b.textContent).join('/')") == 'Server folder/users/tobias', 'the path is shown as buttons')
            await pg.fill('#srvName', 'Pump'); await pg.click('#srvGo')
            await pg.wait_for_function("!document.querySelector('#dlgServer[open]')")
            await pg.wait_for_timeout(300)
            f = os.path.join(data, 'users', 'tobias', 'Pump.cgcl')
            check(os.path.exists(f) and 'p := 6 bar' in open(f).read(), 'Pump.cgcl is written in the server folder', os.listdir(os.path.join(data, 'users', 'tobias')))
            tab = await pg.evaluate("[...document.querySelectorAll('.tab .tab-name')].map(t => t.textContent)")
            check('Pump' in tab, 'the tab takes the name', tab)
            check(await pg.text_content('#btnSave .lbl') == 'Save', 'the Save button says Save (no longer Save as)')

            # Ctrl+S: back into the same file, no dialog
            await T.sheet(pg, '@40,40 p := 7 bar\n@40,80 F := p*2 cm^2 = N')
            await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(700)
            check(not await pg.evaluate("!!document.querySelector('dialog[open]')"), 'Ctrl+S asks nothing')
            check('p := 7 bar' in open(f).read(), 'Ctrl+S writes the change back to Pump.cgcl')

            # someone else changes the file: asked before it is replaced
            time.sleep(1.1); old = open(f).read(); open(f, 'w').write(old.replace('7 bar', '9 bar'))
            await T.sheet(pg, '@40,40 p := 8 bar\n@40,80 F := p*2 cm^2 = N')
            await pg.keyboard.press('Control+s'); await pg.wait_for_selector('#dlgSrvConflict[open]', timeout=4000)
            check('9 bar' in open(f).read(), 'changed on the server meanwhile: asked first, nothing written yet')
            await pg.click('#scGo'); await pg.wait_for_timeout(700)
            check('p := 8 bar' in open(f).read(), 'Replace it: written')

            # the Save menu shows where, and offers this computer
            await pg.click('#btnSaveMore'); await pg.wait_for_timeout(200)
            note = await pg.text_content('#savePop .sp-note')
            check('users/tobias/Pump.cgcl' in note and await pg.is_visible('#savePop [data-save="local"]'), 'Save’s arrow: where it is saved, and Save on this computer', note)
            async with pg.expect_download(timeout=5000) as dl:
                await pg.click('#savePop [data-save="local"]')
                await pg.wait_for_selector('#dlgSaveAs[open]'); await pg.click('#saGo')
            check((await dl.value).suggested_filename == 'Pump.cgcl', 'Save on this computer: downloaded as before')
            await pg.wait_for_timeout(300)
            check(await pg.evaluate("window.__cgServer().state") == 'ok', '(still on the server)')

            # Save as: a new folder made in the dialog; a name already there is replaced only after a second click
            await pg.keyboard.press('Control+Shift+s'); await pg.wait_for_selector('#dlgServer[open]')
            items = await dlg_items(pg)
            check(await pg.evaluate("[...document.querySelectorAll('#srvPath button')].map(b => b.textContent).join('/')") == 'Server folder/users/tobias' and 'Pump.cgcl' in items, 'Save as starts in the folder last used, its sheets listed', items)
            await pg.click('#srvList .srv-it[data-file="Pump.cgcl"]')
            check(await pg.input_value('#srvName') == 'Pump', 'clicking a sheet takes its name')
            await pg.click('#srvGo'); await pg.wait_for_timeout(300)
            check('already in this folder' in await pg.text_content('#srvErr') and await pg.evaluate("!!document.querySelector('#dlgServer[open]')"), 'a name that is there: asked to click again')
            await pg.click('#srvNewDir'); await pg.fill('#srvNewName', 'Kurs 2'); await pg.keyboard.press('Enter')
            await pg.wait_for_function("[...document.querySelectorAll('#srvPath button')].pop().textContent === 'Kurs 2'")
            check(os.path.isdir(os.path.join(data, 'users', 'tobias', 'Kurs 2')), 'New folder: made on the server, and opened')
            await pg.fill('#srvName', 'Övning å'); await pg.keyboard.press('Enter')
            await pg.wait_for_function("!document.querySelector('#dlgServer[open]')")
            f2 = os.path.join(data, 'users', 'tobias', 'Kurs 2', 'Övning å.cgcl')
            check(os.path.exists(f2), 'saved in it, with å and ö and a space in the names', os.listdir(os.path.join(data, 'users', 'tobias', 'Kurs 2')))
            await pg.close()

            # a new visit: Open lists the server's sheets, opens one, and Save writes back to it
            pg = await open_at(ctx, errs, url)
            await pg.click('#btnOpen'); await pg.wait_for_selector('#dlgServer[open]')
            check(await pg.text_content('#srvTitle') == 'Open from the server', 'Open opens the server’s open dialog')
            items = await dlg_items(pg)
            check(await pg.evaluate("[...document.querySelectorAll('#srvPath button')].pop().textContent") == 'Kurs 2' and items == ['..', 'Övning å.cgcl'], 'it starts in the folder last used', items)
            await pg.click('#srvList .srv-it[data-up]'); await dlg_items(pg)
            await pg.dblclick('#srvList .srv-it[data-file="Pump.cgcl"]')
            await pg.wait_for_function("!document.querySelector('#dlgServer[open]')")
            await pg.wait_for_timeout(400)
            txt = await T.texts(pg)
            check('p := 8 bar' in txt, 'Pump.cgcl opened from the server', txt)
            await T.sheet(pg, '@40,40 p := 10 bar\n@40,80 F := p*2 cm^2 = N')
            await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(700)
            check('p := 10 bar' in open(f).read() and not await pg.evaluate("!!document.querySelector('dialog[open]')"), 'an opened sheet: Ctrl+S saves it back')
            # after a reload the tab still knows its file
            await pg.reload(); await pg.wait_for_function("window.__cgStarted === true")
            await pg.wait_for_function("window.__cgServer().state === 'ok'")
            await pg.wait_for_timeout(500)
            await T.sheet(pg, '@40,40 p := 11 bar\n@40,80 F := p*2 cm^2 = N')
            await pg.keyboard.press('Control+s'); await pg.wait_for_timeout(700)
            check('p := 11 bar' in open(f).read() and not await pg.evaluate("!!document.querySelector('dialog[open]')"), 'after a reload, Ctrl+S still goes to users/tobias/Pump.cgcl')

            # a folder the web server can't write to: a clear message, the dialog stays
            ro = os.path.join(data, 'locked'); os.makedirs(ro); os.chmod(ro, 0o555)
            await pg.keyboard.press('Control+Shift+s'); await pg.wait_for_selector('#dlgServer[open]')
            await pg.click('#srvPath button[data-d=""]'); await dlg_items(pg)
            await pg.click('#srvList .srv-it[data-dir="locked"]'); await dlg_items(pg)
            await pg.fill('#srvName', 'x'); await pg.click('#srvGo'); await pg.wait_for_timeout(600)
            msg = await pg.text_content('#srvErr')
            check(('403' in msg or '500' in msg or 'answered' in msg), 'a folder that can’t be written: the reason is shown', msg)
            check(await pg.evaluate("!!document.querySelector('#dlgServer[open]')"), 'and the dialog stays open')
            await pg.click('#srvLocal')
            check(await pg.evaluate("!!document.querySelector('#dlgSaveAs[open]')"), 'Save on this computer instead: the usual name dialog')
            await pg.keyboard.press('Escape')
            # Settings: section shown, switched off → Save downloads again
            await pg.evaluate("document.getElementById('btnSettings').click()"); await pg.wait_for_timeout(300)
            check(await pg.is_visible('#setSrvSec') and 'In use' in await pg.text_content('#setSrvState'), 'Settings → Server folder says it is in use')
            await pg.click('#setSrvOn'); await pg.wait_for_timeout(300)
            check(await pg.evaluate("window.__cgServer().state") == 'off', 'switched off in Settings')
            await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
            await pg.click('#btnOpen'); await pg.wait_for_timeout(300)
            check(not await pg.evaluate("!!document.querySelector('#dlgServer[open]')"), 'then Open doesn’t show the server')
            await pg.evaluate("(() => { const pr = JSON.parse(localStorage.getItem('calcgineer:prefs')); delete pr.server; localStorage.setItem('calcgineer:prefs', JSON.stringify(pr)); })()")
            await pg.close()
            check(not errs, 'no page errors', errs)
            await b.close()
    finally:
        stop_nginx(d)

    # CalcGineer on a server without a shared folder (any address gives CalcGineer itself): Save works as before
    d2 = start_nginx(port + 1, with_dav=False)
    try:
        async with async_playwright() as p:
            errs = []
            b, ctx = await R.context(p)
            pg = await open_at(ctx, errs, 'http://%s:%d/' % (ip, port + 1))
            st = await pg.evaluate("window.__cgServer()")
            check(st['state'] == 'none', 'no shared folder: not used', st)
            await T.sheet(pg, '@40,40 a := 1')
            await pg.click('#btnSave'); await pg.wait_for_timeout(300)
            check(await pg.evaluate("!!document.querySelector('#dlgSaveAs[open]') && !document.querySelector('#dlgServer[open]')"), 'Save asks for a name and downloads, as before')
            check(not errs, 'no page errors', errs)
            await b.close()
    finally:
        stop_nginx(d2)
    # opened as a file: no server, nothing asked
    async with async_playwright() as p:
        errs = []
        b, ctx = await R.context(p)
        pg = await R.page(ctx, errs)
        check(await pg.evaluate("window.__cgServer().state") == 'off' and await pg.is_hidden('#setSrvSec'), 'opened as a file: no server folder, its setting hidden')
        await b.close()
    print('\nALL PASSED' if not bad else '\n%d FAILED' % bad)
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    asyncio.run(main())
