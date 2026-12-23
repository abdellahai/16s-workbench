const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
let pty;
try { pty = require('node-pty'); } catch (_) { pty = null; }

const IS_WIN = process.platform === 'win32';
const APP_ROOT = app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '..');
const DEFAULT_WORKSPACE = path.join(os.homedir(), 'MicrobiomeDays2026_Workspace');
let currentCwd = DEFAULT_WORKSPACE;
let mainWindow = null;
let ptyProc = null;
let activeR = null;
let activePy = null;

function ensureWorkspace(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
  for (const sub of ['data', 'scripts', 'results', 'plots']) {
    fs.mkdirSync(path.join(dirPath, sub), { recursive: true });
  }
  const bundledData = path.join(APP_ROOT, 'data');
  if (fs.existsSync(bundledData)) {
    for (const f of fs.readdirSync(bundledData)) {
      const dst = path.join(dirPath, 'data', f);
      if (!fs.existsSync(dst)) fs.copyFileSync(path.join(bundledData, f), dst);
    }
  }
}

function getRuntimeEnv() {
  const env = { ...process.env };
  const candidateEnvs = [
    path.join(APP_ROOT, 'runtime', 'microbiome2026'),
    path.join(APP_ROOT, 'runtime', 'micromamba_env')
  ];
  const bundledEnv = candidateEnvs.find((d) => fs.existsSync(d)) || candidateEnvs[0];
  const binDirs = IS_WIN
    ? [
        path.join(bundledEnv, 'Scripts'),
        path.join(bundledEnv, 'Library', 'bin'),
        path.join(bundledEnv, 'Library', 'usr', 'bin'),
        path.join(bundledEnv, 'lib', 'R', 'bin', 'x64'),
        path.join(bundledEnv, 'lib', 'R', 'bin'),
        bundledEnv
      ]
    : [path.join(bundledEnv, 'bin')];
  const existing = binDirs.filter((d) => fs.existsSync(d));
  if (existing.length) {
    env.PATH = existing.join(path.delimiter) + path.delimiter + (env.PATH || '');
    env.CONDA_PREFIX = bundledEnv;
    const rHome = path.join(bundledEnv, 'lib', 'R');
    if (fs.existsSync(rHome)) env.R_HOME = rHome;
  }
  env.WORKBENCH_CWD = currentCwd;
  return { env, runtimeBundled: existing.length > 0, bundledEnv };
}

function walkTree(baseDir, rel = '') {
  const full = path.join(baseDir, rel);
  if (!fs.existsSync(full)) return [];
  const entries = fs.readdirSync(full, { withFileTypes: true })
    .filter((e) => !e.name.startsWith('.'))
    .sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1));
  const out = [];
  for (const e of entries) {
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    out.push({ name: e.name, path: childRel, isDir: e.isDirectory() });
    if (e.isDirectory()) out.push(...walkTree(baseDir, childRel));
  }
  return out;
}

function createWindow() {
  ensureWorkspace(DEFAULT_WORKSPACE);
  mainWindow = new BrowserWindow({
    width: 1420, height: 880, minWidth: 980, minHeight: 640,
    title: 'Microbiome Days 2026 — 16S Linux + R + Python IDE Workbench',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('workbench:get-info', () => {
  const { runtimeBundled } = getRuntimeEnv();
  return { platform: process.platform, arch: process.arch, runtimeBundled, cwd: currentCwd };
});

ipcMain.handle('workbench:choose-cwd', async () => {
  const res = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory', 'createDirectory'] });
  if (!res.canceled && res.filePaths.length) {
    currentCwd = res.filePaths[0];
    if (ptyProc) ptyProc.write(`cd "${currentCwd.replace(/\\/g, '/')}"\r`);
  }
  return { cwd: currentCwd };
});

ipcMain.handle('workbench:set-cwd', (_ev, dirPath) => {
  const resolved = path.resolve(currentCwd, dirPath);
  if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
    currentCwd = resolved;
    if (ptyProc) ptyProc.write(`cd "${currentCwd.replace(/\\/g, '/')}"\r`);
    return { ok: true, cwd: currentCwd };
  }
  return { ok: false, error: 'Directory not found', cwd: currentCwd };
});

ipcMain.handle('workbench:list-tree', () => walkTree(currentCwd));

ipcMain.handle('workbench:mkdir', (_ev, relPath) => {
  const target = path.resolve(currentCwd, relPath);
  fs.mkdirSync(target, { recursive: true });
  return { ok: true };
});

ipcMain.handle('workbench:read-file', (_ev, relPath) => {
  const target = path.resolve(currentCwd, relPath);
  return fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
});

ipcMain.handle('workbench:write-file', (_ev, relPath, content) => {
  const target = path.resolve(currentCwd, relPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
  return { ok: true, path: relPath };
});

ipcMain.handle('workbench:import-to-folder', async (_ev, relFolder) => {
  const res = await dialog.showOpenDialog(mainWindow, { properties: ['openFile', 'multiSelections'] });
  const dstDir = path.resolve(currentCwd, relFolder || 'data');
  fs.mkdirSync(dstDir, { recursive: true });
  const imported = [];
  if (!res.canceled) {
    for (const src of res.filePaths) {
      const name = path.basename(src);
      fs.copyFileSync(src, path.join(dstDir, name));
      imported.push(name);
    }
  }
  return { imported };
});

ipcMain.handle('workbench:open-workspace', () => shell.openPath(currentCwd));

ipcMain.handle('workbench:list-plots', () => {
  const plots = [];
  for (const dirName of ['plots', 'results', '.']) {
    const d = path.resolve(currentCwd, dirName);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (/\.(png|jpg|jpeg|svg)$/i.test(f)) {
        const fp = path.join(d, f);
        const ext = path.extname(f).slice(1).toLowerCase();
        const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
        plots.push({ name: dirName === '.' ? f : `${dirName}/${f}`, dataUri: `data:${mime};base64,${fs.readFileSync(fp).toString('base64')}` });
      }
    }
  }
  return plots;
});

ipcMain.handle('terminal:start', () => {
  if (ptyProc) { try { ptyProc.kill(); } catch (_) {} }
  const { env, bundledEnv } = getRuntimeEnv();
  const bundledWinBash = path.join(bundledEnv, 'Library', 'usr', 'bin', 'bash.exe');
  const shellCmd = IS_WIN
    ? (fs.existsSync(bundledWinBash)
        ? bundledWinBash
        : (fs.existsSync('C:\\Program Files\\Git\\bin\\bash.exe') ? 'C:\\Program Files\\Git\\bin\\bash.exe' : 'cmd.exe'))
    : (process.env.SHELL || '/bin/bash');
  if (pty) {
    ptyProc = pty.spawn(shellCmd, [], { name: 'xterm-256color', cols: 100, rows: 24, cwd: currentCwd, env });
    ptyProc.onData((data) => mainWindow && mainWindow.webContents.send('terminal:data', data));
  }
  return { ok: true };
});
ipcMain.on('terminal:write', (_ev, data) => ptyProc && ptyProc.write(data));
ipcMain.on('terminal:resize', (_ev, cols, rows) => ptyProc && ptyProc.resize(cols, rows));

ipcMain.handle('r:run', (_ev, code) => new Promise((resolve) => {
  const { env } = getRuntimeEnv();
  const tmpFile = path.join(os.tmpdir(), `wb_r_${Date.now()}.R`);
  const wrapped = `setwd("${currentCwd.replace(/\\/g, '/')}")\n` + code + '\n';
  fs.writeFileSync(tmpFile, wrapped, 'utf8');
  activeR = spawn(IS_WIN ? 'Rscript.exe' : 'Rscript', [tmpFile], { cwd: currentCwd, env });
  activeR.stdout.on('data', (d) => mainWindow.webContents.send('r:output', { text: d.toString() }));
  activeR.stderr.on('data', (d) => mainWindow.webContents.send('r:output', { text: d.toString() }));
  activeR.on('close', (codeExit) => { activeR = null; resolve({ code: codeExit }); });
  activeR.on('error', (err) => { activeR = null; resolve({ code: -1, error: err.message }); });
}));
ipcMain.handle('r:stop', () => { if (activeR) { activeR.kill(); activeR = null; } return { ok: true }; });

ipcMain.handle('py:run', (_ev, code) => new Promise((resolve) => {
  const { env } = getRuntimeEnv();
  const tmpFile = path.join(os.tmpdir(), `wb_py_${Date.now()}.py`);
  fs.writeFileSync(tmpFile, code + '\n', 'utf8');
  activePy = spawn(IS_WIN ? 'python.exe' : 'python3', ['-u', tmpFile], { cwd: currentCwd, env });
  activePy.stdout.on('data', (d) => mainWindow.webContents.send('py:output', { text: d.toString() }));
  activePy.stderr.on('data', (d) => mainWindow.webContents.send('py:output', { text: d.toString() }));
  activePy.on('close', (codeExit) => { activePy = null; resolve({ code: codeExit }); });
  activePy.on('error', (err) => { activePy = null; resolve({ code: -1, error: err.message }); });
}));
ipcMain.handle('py:stop', () => { if (activePy) { activePy.kill(); activePy = null; } return { ok: true }; });
