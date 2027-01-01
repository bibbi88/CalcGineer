// CalcGineer as a desktop program (Electron). The app itself is the same page as calcgineer.html,
// served from app://calcgineer/ so it has a fixed address (its data is kept) and can read the CoolProp file next to it.
const T0 = Date.now();
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, shell, net } = require('electron');
// How long each step of starting took, written to startup-log.txt in the app's data folder (to find out why a start is slow)
// (the first line: how long Windows/Electron took before this program's own code ran — virus scanning, Electron starting)
const steps = [['before the program code: ' + (process.uptime()).toFixed(2) + ' s', 0], ['electron loaded', Date.now() - T0]];
let logReady = false;
const step = name => {
  steps.push([name, Date.now() - T0]);
  if (name === 'page loaded') logReady = true;
  // written once the page has loaded, and again for every step after that (first paint, window shown …)
  if (logReady) try { require('fs').writeFileSync(require('path').join(app.getPath('userData'), 'startup-log.txt'), new Date(Date.now() - (Date.now() - T0)).toISOString() + '\n' + steps.map(([n, t]) => (t / 1000).toFixed(2) + ' s  ' + n).join('\n') + '\n'); } catch (e) {}
};
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// ---- Dev log (CalcGineer Dev only): crashes and freezes, kept across restarts, for bug reports ----
// dev-log.txt in the data folder (dev-log.old.txt is the one before, from 400 KB on). It has what happens around a crash
// or a freeze: sleep and wake, screen lock, the page stopping or not answering, the page's heartbeat missing, the main
// process being held up, errors, drags that never end — and whether the run before ended normally.
const DEV = /-dev\./.test(app.getVersion());
let devLogFile = null;
function devLog(line) {
  if (!DEV) return;
  try {
    if (!devLogFile) devLogFile = path.join(app.getPath('userData'), 'dev-log.txt');
    const t = new Date(), ts = t.toISOString().replace('T', ' ').slice(0, 23);
    try { if (fs.statSync(devLogFile).size > 400 * 1024) fs.renameSync(devLogFile, devLogFile.replace(/\.txt$/, '.old.txt')); } catch (e) {}
    fs.appendFileSync(devLogFile, ts + '  ' + String(line).replace(/\s*\n\s*/g, ' ⏎ ').slice(0, 2000) + '\n');
  } catch (e) {}
}
function devLogText() {
  try { return fs.readFileSync(path.join(app.getPath('userData'), 'dev-log.txt'), 'utf8'); } catch (e) { return '(no Dev log yet)'; }
}

const APP_DIR = path.join(__dirname, 'app');

// Graphics acceleration: off by default on Linux, where a slow or stuck graphics driver can hold the window back
// for many seconds (the sheet doesn't need it). View → "Use graphics acceleration" turns it on (after a restart).
function prefsNow() { try { return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'prefs.json'), 'utf8')); } catch (e) { return {}; } }
const useGpu = prefsNow().gpu === undefined ? process.platform !== 'linux' : !!prefsNow().gpu;
if (!useGpu) app.disableHardwareAcceleration();
steps.push(['graphics acceleration ' + (useGpu ? 'on' : 'off'), Date.now() - T0]);
app.on('child-process-gone', (e, d) => { step(d.type + ' process stopped: ' + d.reason); devLog('PROCESS STOPPED: ' + d.type + ' (' + d.reason + ', exit code ' + d.exitCode + ')' + (d.name ? ' ' + d.name : '')); });
// An error in the desktop program itself is written to the log; it doesn't close the window
process.on('uncaughtException', err => { try { step('error: ' + (err && err.stack || err)); devLog('MAIN ERROR: ' + (err && err.stack || err)); } catch (e) {} });
process.on('unhandledRejection', err => { try { step('error (promise): ' + (err && err.stack || err)); devLog('MAIN ERROR (promise): ' + (err && err.stack || err)); } catch (e) {} });
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

let win = null;
const pending = [];                       // .cgcl files to open once the window is ready
// sheets (.cgcl, older .json), formula libraries (.cgfl) and sketch libraries (.cgsl) double-clicked or given on the command line
const isSheet = p => typeof p === 'string' && /\.(cgcl|cgfl|cgsl|json)$/i.test(p) && fs.existsSync(p);
function sendOpen(p) { if (win && win.webContents && !win.webContents.isLoading()) win.webContents.send('open-file', p); else pending.push(p); }

// One CalcGineer at a time: double-clicking another file opens it in the running one
if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', (e, argv) => {
  argv.filter(isSheet).forEach(sendOpen);
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
app.on('open-file', (e, p) => { e.preventDefault(); sendOpen(p); });   // macOS
process.argv.slice(1).filter(isSheet).forEach(p => pending.push(p));      // Windows/Linux: the file it was started with

// Menu bar: hidden by default (Alt shows it); View → "Always show menu bar" keeps it, remembered in prefs.json
const prefsFile = () => path.join(app.getPath('userData'), 'prefs.json');
function readPrefs() { try { return JSON.parse(require('fs').readFileSync(prefsFile(), 'utf8')); } catch (e) { return {}; } }
function writePrefs(p) { try { require('fs').writeFileSync(prefsFile(), JSON.stringify(p)); } catch (e) {} }
function setMenuShown(on) {
  const p = readPrefs(); p.showMenu = on; writePrefs(p);
  if (win) { win.setAutoHideMenuBar(!on); win.setMenuBarVisibility(on); }
}

// The startup window (logo, version): made first of all, from a plain file (it doesn't wait for the app:// files),
// and shown as soon as it is drawn (or after 150 ms regardless); the large main window is started only after it
let splash = null;
function createSplash(then) {
  let done = false;
  const go = () => { if (done) return; done = true; then(); };
  try {
    const theme = readPrefs().theme || '';
    splash = new BrowserWindow({ width: 460, height: 340, frame: false, resizable: false, movable: true, show: false, center: true,
      skipTaskbar: false, alwaysOnTop: false, transparent: false, backgroundColor: theme === 'dark' || theme === 'graphite' ? '#111713' : '#F3F6EE',
      icon: path.join(__dirname, 'build', 'icon.png'), title: 'CalcGineer', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    step('startup window made');
    const show = () => { if (splash && !splash.isDestroyed() && !splash.isVisible() && !(win && win.isVisible())) { splash.show(); step('startup window shown'); } go(); };
    splash.once('ready-to-show', show);
    setTimeout(show, 150);
    splash.on('closed', () => { splash = null; });
    splash.loadFile(path.join(APP_DIR, 'splash.html'), theme ? { query: { theme } } : undefined);
  } catch (e) { splash = null; go(); }
}
function createWindow() {
  const showMenu = !!readPrefs().showMenu;
  win = new BrowserWindow({
    autoHideMenuBar: !showMenu,
    width: 1440, height: 900, minWidth: 800, minHeight: 500, title: 'CalcGineer',
    icon: path.join(__dirname, 'build', 'icon.png'), backgroundColor: '#f2f6f2', show: false, 
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  step('window created');
  const t0 = T0;
  const reveal = () => {
    if (!win || win.isDestroyed() || win._cgShown) return;
    win._cgShown = true;
    step('sheet ready');
    win.show();
    if (splash && !splash.isDestroyed()) splash.close();
    // the theme chosen in the page, kept for the next startup window
    win.webContents.executeJavaScript('document.documentElement.getAttribute("data-theme") || ""', true)
      .then(t => { const p = readPrefs(); if ((p.theme || '') !== (t || '')) { p.theme = t || ''; writePrefs(p); } }).catch(() => {});
  };
  const whenReady = () => {
    if (!win || win.isDestroyed() || win._cgShown) return;
    win.webContents.executeJavaScript('!!window.__cgStarted', true).then(ok => {
      if (ok) setTimeout(reveal, Math.max(0, 2000 - (Date.now() - t0)));
      else setTimeout(whenReady, 80);
    }).catch(() => setTimeout(whenReady, 200));
  };
  win.webContents.once('did-finish-load', whenReady);
  setTimeout(reveal, 20000);   // never kept hidden: shown anyway if the page doesn't say it is ready
  win.webContents.on('render-process-gone', () => reveal());
  win.webContents.once('dom-ready', () => step('page parsed'));
  win.webContents.once('did-finish-load', () => step('page loaded'));
  win.once('ready-to-show', () => step('first paint'));
  win.once('show', () => step('window shown'));
  win.loadURL('app://calcgineer/index.html');
  win.webContents.on('did-finish-load', () => { while (pending.length) win.webContents.send('open-file', pending.shift()); });
  // the help's "Open in new tab" opens in a window of its own; web links go to the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow', overrideBrowserWindowOptions: { width: 1100, height: 800, autoHideMenuBar: true, icon: path.join(__dirname, 'build', 'icon.png') } };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  // closing with unsaved changes (when the documents aren't kept): ask, as a browser would
  win.webContents.on('will-prevent-unload', e => {
    const r = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Save…', 'Don’t save', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true, title: 'CalcGineer',
      message: 'Save your changes before closing?', detail: 'The sheet or the formula library has changes that aren’t saved. If you don’t save, they are lost.' });
    if (r === 1) e.preventDefault();   // close without saving
    else if (r === 0) {
      // stay open, save (Save as when the sheet has no file yet), then close once it is saved
      win.webContents.executeJavaScript('window.__cgSaveForClose ? window.__cgSaveForClose() : false', true)
        .then(ok => { if (ok && win) win.close(); }).catch(() => {});
    }
  });
  // The page stopped (crashed, or ran out of memory): it is loaded again, and offers the work it saved automatically
  win.webContents.on('render-process-gone', (e, d) => {
    step('page stopped: ' + d.reason);
    devLog('PAGE STOPPED: ' + d.reason + ' (exit code ' + d.exitCode + ')');
    if (d.reason === 'clean-exit' || !win) return;
    if (win._cgReload) { win._cgReload = false; win.webContents.reload(); return; }   // stopped on purpose after it hung
    const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Reload CalcGineer', 'Close'], defaultId: 0, cancelId: 1, noLink: true, title: 'CalcGineer',
      message: 'CalcGineer stopped working (' + d.reason + ').', detail: 'CalcGineer took backups of your work while it ran. Reload, and it offers to restore one.' });
    if (r === 0 && win) win.webContents.reload(); else if (win) win.destroy();
  });
  // The page is stuck (something takes very long): wait, or stop it and reload (the autosave is offered then)
  let askingHung = false;
  win.on('unresponsive', () => {
    devLog('NOT RESPONDING (Electron noticed the page is stuck)');
    if (askingHung || !win) return;
    askingHung = true;
    dialog.showMessageBox(win, { type: 'warning', buttons: ['Wait', 'Stop and reload'], defaultId: 0, cancelId: 0, noLink: true, title: 'CalcGineer',
      message: 'CalcGineer isn’t responding.', detail: 'Something on the sheet is taking very long, such as a heavy graph. You can wait, or stop it and reload: CalcGineer then offers its backups of your work.' })
      .then(({ response }) => { askingHung = false; if (response === 1 && win) { win._cgReload = true; try { win.webContents.forcefullyCrashRenderer(); } catch (e) { win._cgReload = false; win.webContents.reload(); } } })
      .catch(() => { askingHung = false; });
  });
  win.on('responsive', () => { askingHung = false; devLog('responding again'); });
  if (DEV) {
    ['minimize', 'restore', 'hide', 'show'].forEach(ev => win.on(ev, () => devLog('window ' + ev)));
    win.webContents.on('did-finish-load', () => devLog('page loaded'));
    // (not MathLive's note about where its sounds and fonts are, which comes at every start and means nothing here)
    win.webContents.on('console-message', (e, level, message, line, source) => { if (level >= 3 && !/relative paths to specify assets|^\s*at [\w$]+ \(<anonymous>/.test(message)) devLog('PAGE CONSOLE ERROR: ' + message + ' (' + String(source || '').split('/').pop() + ':' + line + ')'); });
  }
  win.on('closed', () => { win = null; });
}

// Menu: the same commands as the toolbar
const click = (id, opts) => () => win && win.webContents.executeJavaScript(
  opts ? `document.getElementById(${JSON.stringify(id)}).dispatchEvent(new MouseEvent('click', ${JSON.stringify(opts)}))` : `document.getElementById(${JSON.stringify(id)}).click()`);
function buildMenu() {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: 'File', submenu: [
      { label: 'New sheet', click: click('btnNew') },
      { label: 'Open…', click: click('btnOpen') },
      { label: 'Open recent', submenu: (() => { const r = recentList(); return r.length
        ? r.map(p => ({ label: path.basename(p) + '   (' + path.dirname(p) + ')', click: () => openRecent(p) })).concat([{ type: 'separator' }, { label: 'Clear the list', click: () => { const pr = readPrefs(); pr.recent = []; writePrefs(pr); try { app.clearRecentDocuments(); } catch (e) {} buildMenu(); } }])
        : [{ label: 'No recent sheets yet', enabled: false }]; })() },
      { label: 'Save', click: click('btnSave') },
      { label: 'Save as…', click: click('btnSave', { bubbles: true, shiftKey: true }) },
      { label: 'Restore a backup…', click: () => win && win.webContents.executeJavaScript('window.__cgBackups && window.__cgBackups()') },
      { type: 'separator' },
      { label: 'Export PDF…', click: click('btnPdf') },
      { type: 'separator' },
      { label: 'Settings…', click: click('btnSettings') },
      { type: 'separator' },
      mac ? { role: 'close' } : { role: 'quit', label: 'Exit' }
    ] },
    { label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'resetZoom', label: 'Actual size (window)' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }, { label: 'Always show menu bar', type: 'checkbox', checked: !!readPrefs().showMenu, click: it => setMenuShown(it.checked) }, { label: 'Use graphics acceleration (after a restart)', type: 'checkbox', checked: useGpu, click: it => { const p = readPrefs(); p.gpu = it.checked; writePrefs(p); dialog.showMessageBox(win, { message: 'CalcGineer uses this the next time it starts.', buttons: ['OK'] }); } }, { type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }] },
    { label: 'Help', submenu: [
      { label: 'CalcGineer help', click: click('btnHelp') },
      { label: 'Terms of use', click: click('btnTerms') },
      { type: 'separator' },
      ...updateMenuItems(),
      { type: 'separator' },
      { label: 'About CalcGineer and licences', click: click('btnAbout') }
    ].concat(DEV ? [
      { type: 'separator' },
      { label: 'Copy the Dev log (for a bug report)', click: () => { require('electron').clipboard.writeText(devLogReport()); dialog.showMessageBox(win, { message: 'The Dev log is on the clipboard.', detail: 'Paste it into your bug report. It has no formulas or file contents, only what happened (and file names in errors).', buttons: ['OK'] }); } },
      { label: 'Show the Dev log file', click: () => { devLog('(log file shown)'); shell.showItemInFolder(path.join(app.getPath('userData'), 'dev-log.txt')); } }
    ] : []) }
  ]));
}

// Files for the page: dialogs, reading and writing (only .cgcl/.json sheets the user picked or double-clicked)
const allowed = new Set();
// The folder last opened from or saved to (the dialogs start there), and the sheets used last (File → Open recent)
const RECENT_MAX = 10;
function startDir() {
  const d = readPrefs().lastDir;
  try { if (d && fs.statSync(d).isDirectory()) return d; } catch (e) {}
  return app.getPath('documents');
}
function recentList() { return (readPrefs().recent || []).filter(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }); }
function remember(p) {
  if (!p) return;
  const pr = readPrefs();
  pr.lastDir = path.dirname(p);
  pr.recent = [p].concat((pr.recent || []).filter(x => x !== p)).slice(0, RECENT_MAX);
  writePrefs(pr);
  try { app.addRecentDocument(p); } catch (e) {}
  buildMenu();
}
function openRecent(p) { if (!recentList().includes(p)) return; allowed.add(p); remember(p); sendOpen(p); }
// Formula libraries (.cgfl) have their own dialogs, folder and list (the page shows them; any library picked before
// may be opened again)
function libDir() { const d = readPrefs().libDir; try { if (d && fs.statSync(d).isDirectory()) return d; } catch (e) {} return startDir(); }
function rememberLib(p) {
  const pr = readPrefs();
  pr.libDir = path.dirname(p);
  pr.libFiles = [p].concat((pr.libFiles || []).filter(x => x !== p)).slice(0, 30);
  writePrefs(pr);
}
ipcMain.handle('cg:open-dialog', async (e, kind) => {
  const lib = kind === 'library' || kind === 'sketchlib';
  const r = await dialog.showOpenDialog(win, kind === 'sketchlib'
    ? { title: 'Open a sketch library', defaultPath: libDir(), properties: ['openFile'], filters: [{ name: 'CalcGineer sketch library', extensions: ['cgsl', 'json'] }] }
    : lib
    ? { title: 'Open a formula library', defaultPath: libDir(), properties: ['openFile'], filters: [{ name: 'CalcGineer formula library', extensions: ['cgfl', 'json'] }] }
    : { title: 'Open a sheet', defaultPath: startDir(), properties: ['openFile'], filters: [{ name: 'CalcGineer sheet', extensions: ['cgcl', 'json'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  allowed.add(r.filePaths[0]); if (lib) rememberLib(r.filePaths[0]); else remember(r.filePaths[0]); return r.filePaths[0];
});
ipcMain.handle('cg:save-dialog', async (e, suggested, kind, near) => {
  // another kind of file (a picture, a web page): its own filter, and not in the recent sheets
  if (kind && typeof kind === 'object' && /^[a-z0-9]{1,8}$/i.test(String(kind.ext || ''))) {
    const r = await dialog.showSaveDialog(win, { title: 'Save', defaultPath: path.join(startDir(), path.basename(String(suggested || ('file.' + kind.ext)))), filters: [{ name: String(kind.name || kind.ext).slice(0, 60), extensions: [kind.ext] }] });
    if (r.canceled || !r.filePath) return null;
    allowed.add(r.filePath); return r.filePath;
  }
  const lib = kind === 'library' || kind === 'sketchlib';
  // near: a file already open (a renamed sheet is saved beside its old file)
  const sheetDir = typeof near === 'string' && allowed.has(near) ? path.dirname(near) : startDir();
  const r = await dialog.showSaveDialog(win, kind === 'sketchlib'
    ? { title: 'Save the sketch library', defaultPath: path.join(libDir(), path.basename(String(suggested || 'sketch-library.cgsl'))), filters: [{ name: 'CalcGineer sketch library', extensions: ['cgsl'] }] }
    : lib
    ? { title: 'Save the formula library', defaultPath: path.join(libDir(), path.basename(String(suggested || 'formula-library.cgfl'))), filters: [{ name: 'CalcGineer formula library', extensions: ['cgfl'] }] }
    : { title: 'Save the sheet', defaultPath: path.join(sheetDir, path.basename(String(suggested || 'sheet.cgcl'))), filters: [{ name: 'CalcGineer sheet', extensions: ['cgcl'] }] });
  if (r.canceled || !r.filePath) return null;
  allowed.add(r.filePath); if (lib) rememberLib(r.filePath); else remember(r.filePath); return r.filePath;
});
ipcMain.handle('cg:lib-open-recent', async (e, p) => {
  if (!(readPrefs().libFiles || []).includes(p)) return null;
  try { if (!fs.statSync(p).isFile()) return null; } catch (er) { return null; }
  allowed.add(p); rememberLib(p); return p;
});
ipcMain.handle('cg:stat', async (e, p) => { if (!allowed.has(p)) return null; try { return (await fs.promises.stat(p)).mtimeMs; } catch (er) { return null; } });
ipcMain.handle('cg:read', async (e, p) => { if (!allowed.has(p)) throw new Error('not allowed'); return fs.promises.readFile(p, 'utf8'); });
ipcMain.handle('cg:write', async (e, p, text) => { if (!allowed.has(p)) throw new Error('not allowed'); if (text instanceof Uint8Array) await fs.promises.writeFile(p, Buffer.from(text)); else await fs.promises.writeFile(p, String(text), 'utf8'); if (/\.(cgfl|cgsl)$/i.test(p)) rememberLib(p); else if (/\.(cgcl|json)$/i.test(p)) remember(p); return true; });
// the recent sheets for the page's Open ▾ list; opening one makes it readable and writable like a picked file
ipcMain.handle('cg:recent', async () => recentList());
// the folder a sheet or library in the recent lists is in, in the file manager (Windows and macOS: with the file picked
// out; Linux: the folder opened, which also works from the Flatpak, through the desktop's portal)
ipcMain.handle('cg:show-folder', async (e, p) => {
  if (!(recentList().includes(p) || (readPrefs().libFiles || []).includes(p) || allowed.has(p))) return 'not allowed';
  try {
    // (not waited for longer than 4 s: the file manager may be slow to answer, and the menu shouldn't hang on it)
    if (process.platform === 'linux') return await Promise.race([shell.openPath(path.dirname(p)), new Promise(r => setTimeout(() => r(''), 4000))]);
    shell.showItemInFolder(p); return '';
  } catch (er) { return er.message || 'failed'; }
});
ipcMain.handle('cg:open-recent', async (e, p) => { if (!recentList().includes(p)) return null; allowed.add(p); remember(p); return p; });
ipcMain.handle('cg:clear-recent', async () => { const pr = readPrefs(); pr.recent = []; writePrefs(pr); try { app.clearRecentDocuments(); } catch (e) {} buildMenu(); return true; });
const allowOpen = p => { allowed.add(p); if (/\.(cgfl|cgsl)$/i.test(p)) rememberLib(p); else remember(p); return p; };
// Data files: one picked in the dialog is remembered (prefs.dataFiles); a data file in the folder of a sheet that was
// opened (or a folder below it) may be read too, so a sheet and its parameter files can be moved together
const DATA_EXT = /\.(csv|tsv|txt|dat|prn|json|ini|cfg|par|params|xlsx|xlsm|xls|ods)$/i;
function dataAllowed(p) {
  if (typeof p !== 'string' || !path.isAbsolute(p) || !DATA_EXT.test(p)) return false;
  const r = path.resolve(p);
  if ((readPrefs().dataFiles || []).includes(r)) return true;
  for (const s of allowed) { const d = path.dirname(path.resolve(s)) + path.sep; if (r.startsWith(d)) return true; }
  return false;
}
async function dataOut(p) {
  const st = await fs.promises.stat(p);
  const buf = await fs.promises.readFile(p);
  return { path: p, name: path.basename(p), b64: buf.toString('base64'), mtime: st.mtimeMs };
}
ipcMain.handle('cg:data-dialog', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a data file', defaultPath: startDir(), properties: ['openFile'], filters: [{ name: 'Data and parameter files', extensions: ['csv', 'tsv', 'txt', 'dat', 'json', 'ini', 'xlsx', 'xlsm', 'xls', 'ods'] }, { name: 'All files', extensions: ['*'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = path.resolve(r.filePaths[0]);
  const pr = readPrefs(); pr.dataFiles = [p].concat((pr.dataFiles || []).filter(x => x !== p)).slice(0, 200); writePrefs(pr);
  return dataOut(p);
});
ipcMain.handle('cg:data-read', async (e, p) => { if (!dataAllowed(p)) throw new Error('not allowed'); return dataOut(path.resolve(p)); });
// Linked data files are watched by their folders (an editor often saves by replacing the file, which a watch on the
// file itself would lose); the page is told, and reads the file again
const dataWatch = new Map();   // folder → { w: FSWatcher, names: Set }
ipcMain.handle('cg:data-watch', (e, paths) => {
  const want = new Map();
  (Array.isArray(paths) ? paths : []).filter(dataAllowed).slice(0, 200).forEach(p => { const r = path.resolve(p), d = path.dirname(r); if (!want.has(d)) want.set(d, new Set()); want.get(d).add(path.basename(r)); });
  for (const [d, o] of dataWatch) if (!want.has(d)) { try { o.w.close(); } catch (er) {} dataWatch.delete(d); }
  for (const [d, names] of want) {
    const o = dataWatch.get(d);
    if (o) { o.names = names; continue; }
    try {
      const rec = { names, w: null, t: null };
      rec.w = fs.watch(d, (ev, file) => {
        if (file && !rec.names.has(String(file))) return;
        clearTimeout(rec.t);
        rec.t = setTimeout(() => { try { if (win && !win.isDestroyed()) win.webContents.send('cg:data-changed', file ? path.join(d, String(file)) : d); } catch (er) {} }, 150);
      });
      rec.w.on('error', () => { try { rec.w.close(); } catch (er) {} dataWatch.delete(d); });
      dataWatch.set(d, rec);
    } catch (er) { /* the folder can't be watched: the page still checks now and then */ }
  }
  return dataWatch.size;
});
ipcMain.handle('cg:data-stat', async (e, p) => { if (!dataAllowed(p)) return null; try { return (await fs.promises.stat(path.resolve(p))).mtimeMs; } catch (er) { return null; } });


// ---------- Updates from GitHub Releases ----------
// The installed Windows program and the AppImage update themselves (electron-updater), but only when asked to: a
// question comes first, then it downloads, and asks to restart (else it installs when CalcGineer closes). The portable .exe and the Flatpak can't replace
// themselves: they say a new version is out and open its download page.
const UPDATE_REPO = 'bibbi88/CalcGineer';
const IS_PORTABLE = !!process.env.PORTABLE_EXECUTABLE_DIR;
const IS_FLATPAK = !!process.env.FLATPAK_ID;
const SELF_UPDATE = app.isPackaged && ((process.platform === 'win32' && !IS_PORTABLE) || (process.platform === 'linux' && !!process.env.APPIMAGE));
const updDlg = o => (win && !win.isDestroyed()) ? dialog.showMessageBox(win, o) : dialog.showMessageBox(o);
const updatesOn = () => readPrefs().autoUpdate !== false;
let updater = null, updBusy = false, updManual = false, updReady = null, updLater = null;
const newer = (a, b) => { const x = String(a).replace(/^v/, '').split('.').map(Number), y = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
function updTell(message, detail) { return updDlg({ type: 'info', buttons: ['OK'], noLink: true, title: 'CalcGineer', message, detail }); }
function setupUpdater() {
  if (!SELF_UPDATE || updater) return;
  try { updater = require('electron-updater').autoUpdater; } catch (e) { step('updater missing: ' + e.message); return; }
  // CalcGineer Dev (version x.y.z-dev.n) follows the dev builds, published as GitHub prereleases; the normal program
  // only sees normal releases
  // (its channel, dev, is in its app-update.yml; setting updater.channel here would also allow downgrades)
  if (/-dev\./.test(app.getVersion())) updater.allowPrerelease = true;
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  updater.on('update-available', async i => {
    const pr = readPrefs();
    if (!updManual && (pr.skipVersion === i.version || updLater === i.version)) { updBusy = false; return; }
    const r = await updDlg({ type: 'info', buttons: ['Download and update', 'Not now', 'Skip this version'], defaultId: 0, cancelId: 1, noLink: true, title: 'CalcGineer',
      message: 'CalcGineer ' + i.version + ' is out (you have ' + app.getVersion() + ').', detail: 'It downloads while you work, and you’re asked before CalcGineer restarts. To go back later: Help → Earlier versions….' });
    if (r.response === 0) { updater.downloadUpdate().catch(e => { updBusy = false; step('update download: ' + e.message); updTell('CalcGineer ' + i.version + ' couldn’t be downloaded.', 'Check the internet connection and try again with Help → Check for updates….'); }); return; }
    updBusy = false; updManual = false;
    if (r.response === 2) { const p = readPrefs(); p.skipVersion = i.version; writePrefs(p); } else updLater = i.version;
  });
  updater.on('update-not-available', () => { updBusy = false; if (updManual) updTell('You have the newest CalcGineer (' + app.getVersion() + ').'); updManual = false; });
  updater.on('error', e => { updBusy = false; step('update error: ' + (e && e.message)); if (updManual) updTell('CalcGineer couldn’t check for updates.', 'Check the internet connection and try again later.\n\n' + String(e && e.message || e).slice(0, 300)); updManual = false; });
  updater.on('update-downloaded', i => {
    updBusy = false; updManual = false; updReady = i.version; buildMenu();
    updDlg({ type: 'info', buttons: ['Restart and update', 'Later'], defaultId: 0, cancelId: 1, noLink: true, title: 'CalcGineer',
      message: 'CalcGineer ' + i.version + ' is ready to install.',
      detail: 'Restart now to update (CalcGineer asks about unsaved sheets first), or keep working: it is installed when you close CalcGineer.' })
      .then(r => { if (r.response === 0) updater.quitAndInstall(false, true); });
  });
}
// portable .exe, Flatpak: look at the newest release and offer its download page
async function checkReleaseOnly(manual) {
  try {
    const r = await net.fetch('https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'CalcGineer' } });
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const rel = await r.json(), v = String(rel.tag_name || '').replace(/^v/, '');
    const pr = readPrefs();
    if (!newer(v, app.getVersion())) { if (manual) updTell('You have the newest CalcGineer (' + app.getVersion() + ').'); return; }
    if (!manual && pr.skipVersion === v) return;
    const what = IS_PORTABLE ? 'Download the new portable .exe and use it instead of this one.' : IS_FLATPAK ? 'Download the new .flatpak and install it over this one (flatpak install --user …).' : 'Download it from the release page.';
    const res = await updDlg({ type: 'info', buttons: ['Open the download page', 'Not now', 'Skip this version'], defaultId: 0, cancelId: 1, noLink: true, title: 'CalcGineer',
      message: 'CalcGineer ' + v + ' is out (you have ' + app.getVersion() + ').', detail: what });
    if (res.response === 0) shell.openExternal(rel.html_url || ('https://github.com/' + UPDATE_REPO + '/releases/latest'));
    else if (res.response === 2) { pr.skipVersion = v; writePrefs(pr); }
  } catch (e) { step('release check: ' + e.message); if (manual) updTell('CalcGineer couldn’t check for updates.', 'Check the internet connection and try again later.'); }
}
function checkForUpdates(manual) {
  if (!app.isPackaged) { if (manual) updTell('Updates are checked only in the installed program.'); return; }
  if (!manual && !updatesOn()) return;
  if (SELF_UPDATE) {
    if (updReady) { if (manual) updater.quitAndInstall(false, true); return; }
    setupUpdater(); if (!updater || updBusy) return;
    updBusy = true; updManual = !!manual;
    updater.checkForUpdates().catch(e => { updBusy = false; step('update check: ' + e.message); });
  } else checkReleaseOnly(!!manual);
}
// the two versions before this one, as they are on GitHub: their download pages (installing one goes back to it)
async function earlierVersions() {
  try {
    const r = await net.fetch('https://api.github.com/repos/' + UPDATE_REPO + '/releases?per_page=100', { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'CalcGineer' } });
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const l = (await r.json()).filter(x => !x.draft && !x.prerelease && newer(app.getVersion(), x.tag_name)).sort((a, b) => newer(a.tag_name, b.tag_name) ? -1 : 1).slice(0, 2);
    if (!l.length) { updTell('There is no earlier version to go back to.'); return; }
    const q = await updDlg({ type: 'question', buttons: l.map(x => String(x.tag_name).replace(/^v/, '')).concat('Cancel'), cancelId: l.length, defaultId: l.length, noLink: true, title: 'CalcGineer',
      message: 'Go back to an earlier version?', detail: 'You have ' + app.getVersion() + '. The version’s download page opens: close CalcGineer and install that one over this. Your documents and libraries stay, but a sheet made in a newer version can hold something an older one doesn’t know, so save a copy of important work first.\n\nCalcGineer then offers the newer version again; choose Skip this version to stay.' });
    if (l[q.response]) shell.openExternal(l[q.response].html_url);
  } catch (e) { step('earlier versions: ' + e.message); updTell('CalcGineer couldn’t look for earlier versions.', 'Check the internet connection and try again later.'); }
}
function updateMenuItems() {
  return [
    { label: updReady ? 'Restart and install CalcGineer ' + updReady : 'Check for updates…', click: () => checkForUpdates(true) },
    { label: 'Check for updates automatically', type: 'checkbox', checked: updatesOn(), click: it => { const p = readPrefs(); p.autoUpdate = it.checked; writePrefs(p); if (it.checked) checkForUpdates(false); } },
    { label: 'Earlier versions…', click: () => earlierVersions() }
  ];
}
// first look 20 s after start (the program is up and calm by then), then every 6 hours
function scheduleUpdateChecks() {
  setTimeout(() => checkForUpdates(false), 20000);
  setInterval(() => checkForUpdates(false), 6 * 3600 * 1000);
}

// what Copy the Dev log puts on the clipboard: the computer, then the last 300 lines
function devLogReport() {
  const os = require('os');
  const head = ['CalcGineer ' + app.getVersion() + ' (Electron ' + process.versions.electron + ', Chrome ' + process.versions.chrome + ')',
    os.platform() + ' ' + os.release() + ' ' + os.arch() + (process.env.FLATPAK_ID ? ' · Flatpak ' + process.env.FLATPAK_ID : '') + (process.env.APPIMAGE ? ' · AppImage' : ''),
    'session: ' + (process.env.XDG_SESSION_TYPE || '?') + (process.env.WAYLAND_DISPLAY ? ' (Wayland)' : '') + ' · desktop: ' + (process.env.XDG_CURRENT_DESKTOP || '?') + ' · graphics acceleration ' + (useGpu ? 'on' : 'off'),
    'memory: ' + Math.round(os.totalmem() / 1048576) + ' MB, free ' + Math.round(os.freemem() / 1048576) + ' MB', ''];
  return head.join('\n') + devLogText().split('\n').slice(-300).join('\n');
}
if (DEV) {
  // the run before: did it end normally? (its last line is "quit" when it did)
  try {
    const prev = devLogText().trim().split('\n').filter(Boolean).pop() || '';
    if (prev && !/\bquit\b/.test(prev) && !/^\(no Dev log/.test(prev)) devLog('!! THE RUN BEFORE DID NOT END NORMALLY (it was killed, crashed or the computer stopped). Its last line: ' + prev.slice(0, 300));
  } catch (e) {}
  devLog('==== start: CalcGineer ' + app.getVersion() + ' · ' + process.platform + ' · ' + (process.env.XDG_SESSION_TYPE || '') + (process.env.FLATPAK_ID ? ' · Flatpak' : '') + ' · graphics ' + (useGpu ? 'on' : 'off'));
  app.on('will-quit', () => devLog('quit'));
  // the main process held up (its timer late): something blocked it
  let tick = Date.now();
  setInterval(() => { const late = Date.now() - tick - 5000; if (late > 3000) devLog('MAIN PROCESS HELD UP for ' + (late / 1000).toFixed(1) + ' s (or the computer slept)'); tick = Date.now(); }, 5000).unref();
  // a watcher on a thread of its own: it writes to the log while the main process is stuck (the lines above only come
  // when it is free again, so a program killed while stuck left nothing)
  try {
    const { Worker } = require('worker_threads');
    const beat = new Int32Array(new SharedArrayBuffer(8));   // [seconds since start of the main's last beat, page beat]
    const t0 = Date.now(), now = () => Math.floor((Date.now() - t0) / 1000);
    setInterval(() => Atomics.store(beat, 0, now()), 1000).unref();
    global.__cgPageBeat = () => Atomics.store(beat, 1, now());
    const src = `
      const { workerData: { beat, t0, file } } = require('worker_threads'); const fs = require('fs');
      let stuckSince = 0, written = -100;
      const log = l => { try { const d = new Date(); const p = n => String(n).padStart(2, '0');
        fs.appendFileSync(file, d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + '.' + String(d.getMilliseconds()).padStart(3, '0') + '  ' + l + '\\n'); } catch (e) {} };
      setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000), late = s - Atomics.load(beat, 0), page = s - Atomics.load(beat, 1);
        if (late >= 5) {
          if (!stuckSince) stuckSince = s - late;
          if (s - written >= 10) { written = s; log('MAIN PROCESS STUCK for ' + late + ' s (the window can’t react) · the page last said it was alive ' + page + ' s ago'); }
        } else if (stuckSince) { log('main process free again after ' + (s - stuckSince) + ' s'); stuckSince = 0; written = -100; }
      }, 2000);`;
    const w = new Worker(src, { eval: true, workerData: { beat, t0, file: path.join(app.getPath('userData'), 'dev-log.txt') } });
    w.unref();
  } catch (e) { devLog('watcher not started: ' + e.message); }
}
// the page says it is alive every 5 s (Dev): a gap of 20 s or more is written when it comes back, and while it lasts
let hbLast = 0, hbGapLogged = false;
ipcMain.on('cg:heartbeat', (e, info) => {
  const now = Date.now();
  if (hbLast && now - hbLast > 20000) devLog('PAGE WAS SILENT for ' + ((now - hbLast) / 1000).toFixed(0) + ' s (frozen, or the computer slept) — back now' + (info ? ' · ' + info : ''));
  hbLast = now; hbGapLogged = false;
  try { if (global.__cgPageBeat) global.__cgPageBeat(); } catch (e2) {}
});
ipcMain.on('cg:devlog', (e, line) => devLog('page: ' + String(line).slice(0, 1500)));
if (DEV) setInterval(() => {
  if (hbLast && !hbGapLogged && Date.now() - hbLast > 30000 && win && !win.isDestroyed() && win.isVisible()) {
    hbGapLogged = true;
    devLog('PAGE SILENT for ' + ((Date.now() - hbLast) / 1000).toFixed(0) + ' s while the window is shown (frozen?) · focused: ' + win.isFocused() + ' · minimized: ' + win.isMinimized());
  }
}, 10000).unref();

app.whenReady().then(() => {
  if (DEV) try {
    const { powerMonitor } = require('electron');
    ['suspend', 'resume', 'lock-screen', 'unlock-screen', 'shutdown', 'user-did-become-active', 'user-did-resign-active'].forEach(ev => powerMonitor.on(ev, () => devLog('computer: ' + ev)));
  } catch (e) { devLog('powerMonitor not available: ' + e.message); }
  step('electron ready');
  // app://calcgineer/… are the files in app/
  protocol.handle('app', req => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  pending.forEach(allowOpen);
  createSplash(() => { buildMenu(); createWindow(); scheduleUpdateChecks(); });
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
// files that arrive later are allowed too
app.on('second-instance', (e, argv) => argv.filter(isSheet).forEach(allowOpen));
app.on('open-file', (e, p) => allowOpen(p));
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
