(async function () {
  const api = window.workbenchAPI;
  const info = await api.getInfo();
  const cwdInput = document.getElementById('cwd-input');
  const outConsole = document.getElementById('out-console');
  const outPlots = document.getElementById('out-plots');
  const treeEl = document.getElementById('file-tree');
  const rEditor = document.getElementById('r-editor');
  const pyEditor = document.getElementById('py-editor');
  const rFile = document.getElementById('r-filename');
  const pyFile = document.getElementById('py-filename');
  const tblSearch = document.getElementById('tbl-search');
  const tblMeta = document.getElementById('tbl-meta');
  const tblWrap = document.getElementById('tbl-wrap');

  let activeTable = { name: '', headers: [], rows: [], sortCol: -1, sortAsc: true };

  cwdInput.value = info.cwd;
  document.getElementById('runtime-badge').textContent = info.runtimeBundled ? 'Offline Runtime Ready' : `${info.platform} Connected`;
  const log = (txt) => { outConsole.textContent += txt; outConsole.scrollTop = outConsole.scrollHeight; };

  function switchTab(id) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === id));
    document.querySelectorAll('.pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + id));
    if (id === 'cli' && fitAddon) setTimeout(() => { fitAddon.fit(); api.resizeTerminal(term.cols, term.rows); }, 30);
  }
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  function switchOutTab(id) {
    document.querySelectorAll('.out-tab').forEach(t => t.classList.toggle('active', t.dataset.out === id));
    document.querySelectorAll('.out-pane').forEach(p => p.classList.toggle('active', p.id === `out-${id}-pane`));
  }
  document.querySelectorAll('.out-tab').forEach(t => t.addEventListener('click', () => switchOutTab(t.dataset.out)));

  function parseDelimited(text, sep = ',') {
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    if (!lines.length) return { headers: [], rows: [] };
    const headers = lines[0].split(sep).map(s => s.trim().replace(/^"|"$/g, ''));
    const rows = lines.slice(1).map(l => l.split(sep).map(s => s.trim().replace(/^"|"$/g, '')));
    return { headers, rows };
  }

  function renderDataTable() {
    const q = tblSearch.value.trim().toLowerCase();
    let rows = activeTable.rows;
    if (q) rows = rows.filter(r => r.some(c => c.toLowerCase().includes(q)));
    if (activeTable.sortCol >= 0) {
      const col = activeTable.sortCol, asc = activeTable.sortAsc ? 1 : -1;
      rows = rows.slice().sort((a, b) => {
        const na = Number(a[col]), nb = Number(b[col]);
        if (!Number.isNaN(na) && !Number.isNaN(nb) && a[col] !== '' && b[col] !== '') return (na - nb) * asc;
        return String(a[col] || '').localeCompare(String(b[col] || '')) * asc;
      });
    }
    tblMeta.textContent = `${activeTable.name} · ${rows.length}/${activeTable.rows.length} rows × ${activeTable.headers.length} cols`;
    const th = '<thead><tr><th>#</th>' + activeTable.headers.map((h, i) => {
      const arrow = activeTable.sortCol === i ? (activeTable.sortAsc ? ' ▲' : ' ▼') : '';
      return `<th data-col="${i}">${h}${arrow}</th>`;
    }).join('') + '</tr></thead>';
    const tb = '<tbody>' + rows.slice(0, 500).map((r, idx) => `<tr><td style="color:#64748B;">${idx + 1}</td>` + r.map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody>';
    tblWrap.innerHTML = `<table class="data-grid">${th}${tb}</table>`;
    tblWrap.querySelectorAll('th[data-col]').forEach(el => {
      el.addEventListener('click', () => {
        const ci = parseInt(el.dataset.col, 10);
        if (activeTable.sortCol === ci) activeTable.sortAsc = !activeTable.sortAsc;
        else { activeTable.sortCol = ci; activeTable.sortAsc = true; }
        renderDataTable();
      });
    });
  }
  tblSearch.addEventListener('input', renderDataTable);

  function showTableText(name, txt) {
    const sep = name.endsWith('.tsv') ? '\t' : ',';
    const parsed = parseDelimited(txt, sep);
    activeTable = { name, headers: parsed.headers, rows: parsed.rows, sortCol: -1, sortAsc: true };
    tblSearch.value = '';
    renderDataTable();
    switchOutTab('table');
  }

  async function refreshTree() {
    const items = await api.listTree();
    treeEl.innerHTML = items.map(it => {
      const depth = it.path.split('/').length - 1;
      return `<div class="tree-item ${it.isDir ? 'dir' : ''}" data-path="${it.path}" data-dir="${it.isDir}" style="padding-left:${6 + depth * 14}px">${it.isDir ? '📁 ' : '📄 '}${it.name}</div>`;
    }).join('');
    treeEl.querySelectorAll('.tree-item').forEach(el => {
      el.addEventListener('click', async () => {
        if (el.dataset.dir === 'true') return;
        const p = el.dataset.path;
        if (p.endsWith('.png') || p.endsWith('.svg')) { await refreshPlots(); switchOutTab('plots'); return; }
        const txt = await api.readFile(p);
        if (p.endsWith('.R') || p.endsWith('.r')) { rFile.value = p; rEditor.value = txt; switchTab('r'); }
        else if (p.endsWith('.py')) { pyFile.value = p; pyEditor.value = txt; switchTab('py'); }
        else if (p.endsWith('.csv') || p.endsWith('.tsv')) { showTableText(p, txt); }
        else { outConsole.textContent = `--- ${p} ---\n` + txt.slice(0, 4000); switchOutTab('console'); }
      });
    });
  }

  async function refreshPlots() {
    const plots = await api.listPlots();
    document.getElementById('plot-count').textContent = String(plots.length);
    outPlots.innerHTML = plots.length
      ? plots.map(p => `<div class="plot-card"><img src="${p.dataUri}" alt="${p.name}"><div class="plot-name"><span>${p.name}</span><a href="${p.dataUri}" download="${p.name.split('/').pop()}" style="color:#0F766E;text-decoration:none;">Save PNG</a></div></div>`).join('')
      : '<div style="font-size:0.8rem;color:#94A3B8;">Plots from plot(), ggplot(), ggsave(), or plt.savefig() appear here automatically.</div>';
  }

  document.getElementById('btn-browse-cwd').addEventListener('click', async () => { const res = await api.chooseWorkingDir(); cwdInput.value = res.cwd; await refreshTree(); await refreshPlots(); });
  document.getElementById('btn-set-cwd').addEventListener('click', async () => { const res = await api.setWorkingDir(cwdInput.value); cwdInput.value = res.cwd; await refreshTree(); await refreshPlots(); });
  document.getElementById('btn-new-dir').addEventListener('click', async () => { const name = prompt('New folder path:'); if (name) { await api.mkdir(name); await refreshTree(); } });
  document.getElementById('btn-import').addEventListener('click', async () => { const folder = prompt('Destination folder:', 'data'); if (folder !== null) { await api.importToFolder(folder); await refreshTree(); } });
  document.getElementById('btn-refresh-tree').addEventListener('click', refreshTree);
  document.getElementById('btn-refresh-plots').addEventListener('click', refreshPlots);
  document.getElementById('btn-clear-out').addEventListener('click', () => { outConsole.textContent = ''; });

  const term = new window.Terminal({ cursorBlink: true, fontSize: 13, fontFamily: 'monospace', theme: { background: '#0B1020', foreground: '#E2E8F0' } });
  const fitAddon = new window.FitAddon.FitAddon();
  term.loadAddon(fitAddon);
  term.open(document.getElementById('xterm-container'));
  fitAddon.fit();
  await api.startTerminal();
  api.onTerminalData(d => term.write(d));
  term.onData(d => { api.writeTerminal(d); if (d === '\r') setTimeout(() => { refreshTree(); refreshPlots(); }, 700); });

  function getSelectedOrLine(ed) {
    if (ed.selectionStart !== ed.selectionEnd) return ed.value.slice(ed.selectionStart, ed.selectionEnd);
    const lines = ed.value.split('\n');
    return lines[ed.value.slice(0, ed.selectionStart).split('\n').length - 1] || '';
  }

  async function handleEngineText(txt) {
    if (txt.includes('__WB_VIEW__:')) {
      const csv = await api.readFile('.workbench_view.csv');
      if (csv) showTableText('View()', csv);
    }
    log(txt.replace(/__WB_VIEW__:[^\n]+\n?/g, ''));
  }
  api.onROutput(m => handleEngineText(m.text));
  api.onPyOutput(m => handleEngineText(m.text));

  async function execR(code) { if (!code.trim()) return; log(`\n[R] > ${code.split('\n')[0]}\n`); await api.runR(code); await refreshTree(); await refreshPlots(); }
  async function execPy(code) { if (!code.trim()) return; log(`\n[Py] > ${code.split('\n')[0]}\n`); await api.runPy(code); await refreshTree(); await refreshPlots(); }

  document.getElementById('btn-r-save').addEventListener('click', async () => { await api.writeFile(rFile.value, rEditor.value); log(`\n[Saved ${rFile.value}]\n`); await refreshTree(); });
  document.getElementById('btn-r-run-sel').addEventListener('click', () => execR(getSelectedOrLine(rEditor)));
  document.getElementById('btn-r-run-all').addEventListener('click', () => execR(rEditor.value));
  document.getElementById('btn-r-stop').addEventListener('click', () => api.stopR());
  rEditor.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); execR(getSelectedOrLine(rEditor)); } });

  document.getElementById('btn-py-save').addEventListener('click', async () => { await api.writeFile(pyFile.value, pyEditor.value); log(`\n[Saved ${pyFile.value}]\n`); await refreshTree(); });
  document.getElementById('btn-py-run-sel').addEventListener('click', () => execPy(getSelectedOrLine(pyEditor)));
  document.getElementById('btn-py-run-all').addEventListener('click', () => execPy(pyEditor.value));
  document.getElementById('btn-py-stop').addEventListener('click', () => api.stopPy());
  pyEditor.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); execPy(getSelectedOrLine(pyEditor)); } });

  await refreshTree(); await refreshPlots();
})();
