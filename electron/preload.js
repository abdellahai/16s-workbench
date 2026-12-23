const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workbenchAPI', {
  getInfo: () => ipcRenderer.invoke('workbench:get-info'),
  chooseWorkingDir: () => ipcRenderer.invoke('workbench:choose-cwd'),
  setWorkingDir: (dirPath) => ipcRenderer.invoke('workbench:set-cwd', dirPath),
  listTree: () => ipcRenderer.invoke('workbench:list-tree'),
  mkdir: (relPath) => ipcRenderer.invoke('workbench:mkdir', relPath),
  readFile: (relPath) => ipcRenderer.invoke('workbench:read-file', relPath),
  writeFile: (relPath, content) => ipcRenderer.invoke('workbench:write-file', relPath, content),
  importToFolder: (relFolder) => ipcRenderer.invoke('workbench:import-to-folder', relFolder),
  listPlots: () => ipcRenderer.invoke('workbench:list-plots'),
  openWorkspace: () => ipcRenderer.invoke('workbench:open-workspace'),
  startTerminal: () => ipcRenderer.invoke('terminal:start'),
  writeTerminal: (data) => ipcRenderer.send('terminal:write', data),
  resizeTerminal: (cols, rows) => ipcRenderer.send('terminal:resize', cols, rows),
  onTerminalData: (cb) => ipcRenderer.on('terminal:data', (_ev, d) => cb(d)),
  runR: (code) => ipcRenderer.invoke('r:run', code),
  stopR: () => ipcRenderer.invoke('r:stop'),
  onROutput: (cb) => ipcRenderer.on('r:output', (_ev, msg) => cb(msg)),
  runPy: (code) => ipcRenderer.invoke('py:run', code),
  stopPy: () => ipcRenderer.invoke('py:stop'),
  onPyOutput: (cb) => ipcRenderer.on('py:output', (_ev, msg) => cb(msg))
});
