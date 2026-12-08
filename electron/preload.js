// What the CalcGineer page may ask of the desktop program: file dialogs, and reading/writing the files picked in them
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('cgNative', {
  platform: process.platform,
  openDialog: kind => ipcRenderer.invoke('cg:open-dialog', kind),
  saveDialog: (name, kind, near) => ipcRenderer.invoke('cg:save-dialog', name, kind, near),
  // when a picked file last changed (to notice that someone else saved a shared library meanwhile)
  statFile: p => ipcRenderer.invoke('cg:stat', p),
  // formula library files opened or saved before (kept by the page); opening one makes it readable and writable
  libOpenRecent: p => ipcRenderer.invoke('cg:lib-open-recent', p),
  readFile: p => ipcRenderer.invoke('cg:read', p),
  writeFile: (p, text) => ipcRenderer.invoke('cg:write', p, text),
  onOpenFile: cb => ipcRenderer.on('open-file', (e, p) => cb(p)),
  // the sheets opened or saved last (newest first), and opening one of them
  recent: () => ipcRenderer.invoke('cg:recent'),
  showFolder: p => ipcRenderer.invoke('cg:show-folder', p),
  openRecent: p => ipcRenderer.invoke('cg:open-recent', p),
  clearRecent: () => ipcRenderer.invoke('cg:clear-recent'),
  // data files linked to a sheet (CSV, Excel, parameter files): picked once, then read again when they change
  dataDialog: () => ipcRenderer.invoke('cg:data-dialog'),
  readData: p => ipcRenderer.invoke('cg:data-read', p),
  statData: p => ipcRenderer.invoke('cg:data-stat', p),
  // told at once when a linked data file is saved (the folders of the files given are watched)
  watchData: paths => ipcRenderer.invoke('cg:data-watch', paths),
  onDataChanged: cb => ipcRenderer.on('cg:data-changed', (e, p) => cb(p)),
  // CalcGineer Dev: the page's heartbeat and lines for the Dev log (crashes and freezes)
  heartbeat: info => ipcRenderer.send('cg:heartbeat', info),
  devLog: line => ipcRenderer.send('cg:devlog', String(line))
});
