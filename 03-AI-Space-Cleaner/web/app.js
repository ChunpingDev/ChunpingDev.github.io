const $ = (id) => document.getElementById(id);
const riskNames = ['No Risk', 'Minimal', 'Low', 'Moderate', 'High', 'Critical', 'Protected'];
const groups = {
  all: 'All Scopes',
  ai: 'AI Tools',
  dev: 'Dev & Models',
  system: 'Windows System',
  apps: 'App Caches',
  personal: 'Personal & Large',
  protected: 'Protected'
};
const state = {
  info: null, scan: null, job: null, busy: false, view: 'categories', group: 'all', risk: null,
  page: 1, pageSize: 60, fileTotal: 0,
  selectedCategories: new Set(), selectedItems: new Set(), excludedItems: new Set(),
  itemCache: new Map(), plan: null, pollTimer: null, querySequence: 0
};

const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (number) => Number(number || 0).toLocaleString('en-US');
function bytes(value) {
  let n = Number(value || 0);
  const sign = n < 0 ? '-' : '';
  n = Math.abs(n);
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return sign + (i ? n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2) : Math.round(n)) + ' ' + units[i];
}
function riskBadge(risk) { return `<span class="risk-badge risk-${risk}"><i></i>${riskNames[risk]}</span>`; }
function toast(message, error = false) {
  $('toast').textContent = message;
  $('toast').className = 'toast' + (error ? ' toast-error' : '');
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { $('toast').hidden = true; }, error ? 8000 : 3500);
}
async function api(path, body) {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'X-Cleaner-Token': window.CLEANER_BOOT.token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  let data;
  try { data = await response.json(); } catch { throw new Error('Local server did not respond; check terminal'); }
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}
function safely(fn) { return async (...args) => { try { await fn(...args); } catch (error) { toast(error.message, true); } }; }
function clearSelection() {
  state.selectedCategories.clear(); state.selectedItems.clear(); state.excludedItems.clear();
  updateSelection(); renderCategories(); renderCurrentFileChecks();
}
function selectionPayload() {
  return { categories: [...state.selectedCategories], items: [...state.selectedItems], exclude_items: [...state.excludedItems] };
}
function selectionStats() {
  let count = 0, size = 0, maxRisk = -1;
  for (const category of state.scan?.categories || []) {
    if (state.selectedCategories.has(category.id)) {
      count += category.deletable_count; size += category.eligible_bytes;
      if (category.deletable_count) maxRisk = Math.max(maxRisk, category.risk);
    }
  }
  for (const id of state.selectedItems) {
    const item = state.itemCache.get(id);
    if (item?.deletable && !state.selectedCategories.has(item.category)) {
      count++; size += item.size; maxRisk = Math.max(maxRisk, item.risk);
    }
  }
  for (const id of state.excludedItems) {
    const item = state.itemCache.get(id);
    if (item?.deletable && state.selectedCategories.has(item.category)) { count--; size -= item.size; }
  }
  return { count: Math.max(0, count), size: Math.max(0, size), maxRisk };
}
function updateSelection() {
  const stats = selectionStats();
  $('selectedCount').textContent = fmt(stats.count);
  $('selectedSize').textContent = bytes(stats.size);
  $('selectedRisk').innerHTML = stats.maxRisk >= 0 ? riskBadge(stats.maxRisk) : '';
  const recycle = $('cleanupMethod').value === 'recycle';
  $('selectedHint').textContent = recycle
    ? 'Moving to Recycle Bin preserves recovery but does not free C: space until emptied'
    : stats.maxRisk >= 4 ? 'High-risk data selected; explicit confirmation required' : 'Protected items cannot be selected';
  $('previewButton').disabled = state.busy || !stats.count || Boolean(state.info?.read_only);
  $('cleanupMethod').disabled = state.busy;
}
function updateBusy(busy) {
  state.busy = busy;
  if (!busy) $('cancelButton').disabled = false;
  $('fastScanButton').disabled = busy;
  $('deepScanButton').disabled = busy;
  $('cancelButton').hidden = !busy;
  $('scanSettingsButton').disabled = busy;
  document.querySelectorAll('[data-preset]').forEach(b => { b.disabled = busy || !state.scan; });
  $('clearSelection').disabled = busy;
  $('exportButton').disabled = !state.scan || busy;
  $('exportJsonButton').disabled = !state.scan || busy;
  updateSelection();
}
function renderDisk() {
  const d = state.info?.disk;
  if (!d) return;
  $('diskPercent').textContent = d.percent + '%';
  $('diskRing').style.setProperty('--disk-percent', d.percent + '%');
  $('diskRing').classList.toggle('disk-low', d.percent >= 90);
  $('diskFree').textContent = bytes(d.free) + ' free';
  $('diskUsed').textContent = bytes(d.used);
  $('diskTotal').textContent = bytes(d.total);
  $('diskStatus').textContent = d.percent >= 95 ? 'Critical' : d.percent >= 85 ? 'Low Space' : 'Healthy';
  $('diskStatus').className = 'disk-status' + (d.percent >= 90 ? ' status-warning' : '');
  $('diskHint').textContent = state.info.demo
    ? 'Demo sandbox directory (C: drive untouched)'
    : d.percent >= 90 ? 'Prioritize AI runtimes, models, and old caches.' : 'Relocate large caches off C: to prevent buildup.';
  const home = state.info.paths.home;
  $('profileLabel').textContent = 'User · ' + home.split(/[\\/]/).filter(Boolean).pop();
  $('permissionLabel').textContent = state.info.admin ? 'Administrator · Full Temp Access' : 'Standard User · Restricted OS Paths Skipped';
  $('modeBadge').textContent = state.info.demo ? 'Demo Sandbox' : state.info.read_only ? 'Read-Only' : 'Local';
  $('demoBanner').hidden = !state.info.demo && !state.info.read_only;
  $('demoBanner').textContent = state.info.demo
    ? 'Demo Mode: operates strictly on synthetic files inside .runtime/demo-data.'
    : 'Read-Only Mode: scanning and export enabled; deletion is disabled.';
  if (state.info.demo) $('cleanupMethod').querySelector('[value="recycle"]').disabled = true;
  $('migrationPaths').textContent = state.info.paths.codex + ' · ' + state.info.paths.claude;
}
function riskFilters() {
  $('riskFilters').innerHTML = '<span class="control-label">Risk</span><button class="risk-filter ' + (state.risk === null ? 'active' : '') + '" data-risk="all">All</button>' +
    riskNames.map((name, risk) => `<button class="risk-filter risk-filter-${risk} ${state.risk === risk ? 'active' : ''}" data-risk="${risk}"><i></i>${name}</button>`).join('');
}
function currentCategories() {
  return (state.scan?.categories || []).filter(c => (state.group === 'all' || c.group === state.group) && (state.risk === null || c.risk === state.risk) && ($('showEmpty').checked || c.item_count));
}
function renderCategories() {
  if (!state.scan) {
    $('categoryList').innerHTML = '<div class="empty-state"><h3>Run a scan to inspect storage</h3><p>Caches, chat transcripts, worktrees, and model weights are grouped by risk tier.</p></div>';
    $('categoryCount').textContent = '0';
    return;
  }
  const categories = currentCategories().sort((a, b) => b.eligible_bytes - a.eligible_bytes || b.total_bytes - a.total_bytes);
  $('categoryCount').textContent = fmt(categories.length);
  $('navAllCount').textContent = fmt(state.scan.categories.filter(c => c.item_count).length);
  if (!categories.length) {
    $('categoryList').innerHTML = '<div class="empty-state compact"><h3>No matching categories</h3><p>Adjust risk filters or enable "Show empty categories".</p></div>';
    return;
  }
  $('categoryList').innerHTML = '<div class="category-table-head"><span>Category</span><span>Risk</span><span class="numeric">Eligible / Total</span><span></span></div>' + categories.map(c => {
    const disabled = state.busy || !c.deletable_count || c.risk === 6;
    const checked = state.selectedCategories.has(c.id);
    const roots = c.roots.length ? c.roots[0] + (c.roots.length > 1 ? ` (+${c.roots.length - 1} more)` : '') : 'Discovered via scan';
    const notes = [c.recent_bytes ? 'Retained ' + bytes(c.recent_bytes) : '', c.blocked_bytes ? 'Locked ' + bytes(c.blocked_bytes) : '', c.off_drive_roots.length ? 'Partially off-drive' : ''].filter(Boolean).join(' · ');
    return `<div class="category-row ${checked ? 'is-selected' : ''} ${c.risk === 6 ? 'protected-row' : ''}">
      <div class="category-main">
        <input class="category-checkbox" type="checkbox" data-category="${c.id}" aria-label="Select ${escapeHTML(c.label)}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
        <div class="category-copy">
          <div class="category-title">${escapeHTML(c.label)} ${c.mode === 'trees' ? '<span class="tree-label">Tree</span>' : ''}</div>
          <p>${escapeHTML(c.reason)}</p>
          <div class="category-path" title="${escapeHTML(roots)}">${escapeHTML(roots)}</div>
        </div>
      </div>
      <div class="category-risk">${riskBadge(c.risk)}</div>
      <div class="category-size">
        <strong class="${c.deletable_count ? '' : 'muted'}">${bytes(c.eligible_bytes)}</strong>
        <span>${bytes(c.total_bytes)} · ${fmt(c.item_count)} items</span>
        <small>${escapeHTML(notes)}</small>
      </div>
      <button class="category-details" data-browse="${c.id}" title="Browse files" aria-label="Browse ${escapeHTML(c.label)}">↗</button>
    </div>`;
  }).join('');
}
function renderUsage() {
  const usage = state.scan?.usage || [];
  const max = usage[0]?.bytes || 1;
  $('usageList').innerHTML = usage.length ? usage.map((u, i) => `
    <div class="usage-row">
      <div class="usage-order">${String(i + 1).padStart(2, '0')}</div>
      <div class="usage-body">
        <div class="usage-title"><span title="${escapeHTML(u.path)}">${escapeHTML(u.path)}</span><strong>${bytes(u.bytes)}</strong></div>
        <div class="usage-track"><div style="width:${Math.max(0.5, 100 * u.bytes / max)}%"></div></div>
      </div>
      <button class="text-button" data-copy-path="${escapeHTML(u.path)}" title="Copy path">Copy</button>
    </div>`).join('') : '<div class="empty-state compact"><h3>No directory data yet</h3><p>Run a scan to rank directories by logical size.</p></div>';
}
function renderScan() {
  if (!state.scan) return;
  $('scannedSize').textContent = bytes(state.scan.scanned_bytes);
  $('scanCount').textContent = fmt(state.scan.file_count) + ' files · ' + fmt(state.scan.dir_count) + ' dirs';
  $('eligibleSize').textContent = bytes(state.scan.eligible_bytes);
  renderCategories(); renderUsage(); updateSelection();
  const existing = $('fileCategory').value;
  $('fileCategory').innerHTML = '<option value="">All Categories</option>' + state.scan.categories.filter(c => c.item_count).map(c => `<option value="${c.id}">${escapeHTML(c.label)}</option>`).join('');
  $('fileCategory').value = existing;
}
function setView(view) {
  state.view = view;
  ['categories', 'files', 'usage', 'migration'].forEach(v => {
    $(v === 'categories' ? 'categoryView' : v === 'files' ? 'fileView' : v === 'usage' ? 'usageView' : 'migrationView').hidden = v !== view;
  });
  document.querySelectorAll('[data-view]').forEach(b => {
    const active = b.dataset.view === view;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  $('selectionControls').hidden = !['categories', 'files'].includes(view);
  $('riskFilters').hidden = !['categories', 'files'].includes(view);
  if (view === 'files') safely(loadFiles)();
  if (view === 'usage') renderUsage();
}
function itemSelected(item) { return !state.excludedItems.has(item.id) && (state.selectedItems.has(item.id) || state.selectedCategories.has(item.category)); }
function renderCurrentFileChecks() {
  document.querySelectorAll('[data-item-check]').forEach(box => {
    const item = state.itemCache.get(box.dataset.itemCheck);
    if (item) box.checked = itemSelected(item);
  });
  updateSelection();
}
function itemStatus(item) {
  return item.state === 'cleaned' ? 'Cleaned' : item.state === 'partial' ? 'Partial' : item.state === 'stale' ? 'Changed' : item.state === 'error' ? 'Failed' : item.deletable ? 'Eligible' : item.risk === 6 ? 'Protected' : item.recent ? 'Retained' : 'Locked';
}
async function loadFiles() {
  const sequence = ++state.querySequence;
  if (!state.scan) { $('fileRows').innerHTML = '<tr><td colspan="6" class="table-empty">Run a scan to inspect individual items</td></tr>'; return; }
  const params = new URLSearchParams({
    scan_id: state.scan.id, page: state.page, page_size: state.pageSize,
    category: $('fileCategory').value, search: $('fileSearch').value,
    group: state.group === 'all' ? '' : state.group, sort: $('fileSort').value
  });
  if (state.risk !== null) params.set('risk', state.risk);
  const result = await api('/api/items?' + params);
  if (sequence !== state.querySequence) return;
  state.fileTotal = result.total;
  for (const item of result.items) state.itemCache.set(item.id, item);
  $('fileTotal').textContent = fmt(result.total) + ' items';
  $('pageLabel').textContent = `Page ${state.page} / ${Math.max(1, Math.ceil(result.total / state.pageSize))}`;
  $('prevPage').disabled = state.page <= 1;
  $('nextPage').disabled = state.page * state.pageSize >= result.total;
  $('fileRows').innerHTML = result.items.length ? result.items.map(item => `
    <tr class="${itemSelected(item) ? 'file-selected' : ''}">
      <td><input type="checkbox" data-item-check="${item.id}" ${itemSelected(item) ? 'checked' : ''} ${!item.deletable || state.busy ? 'disabled' : ''} aria-label="Select ${escapeHTML(item.path)}"></td>
      <td>
        <div class="file-name" title="${escapeHTML(item.path)}">${escapeHTML(item.path.split(/[\\/]/).pop())}</div>
        <div class="file-path" title="${escapeHTML(item.path)}">${escapeHTML(item.path)}</div>
        ${item.reason ? `<div class="file-reason">${escapeHTML(item.reason)}</div>` : ''}
      </td>
      <td>${riskBadge(item.risk)}</td>
      <td class="numeric file-bytes">${bytes(item.size)}${item.action === 'tree' ? '<small>' + fmt(item.file_count) + ' files</small>' : ''}</td>
      <td><span class="item-state ${item.deletable ? 'state-ready' : ''}">${itemStatus(item)}</span></td>
      <td><button class="text-button" data-detail="${item.id}">Inspect</button></td>
    </tr>`).join('') : '<tr><td colspan="6" class="table-empty">No matching files. Adjust risk filters, search query, or retention days.</td></tr>';
}
function scanOptions(mode) {
  return {
    mode,
    cache_days: Number($('cacheDays').value),
    history_days: Number($('historyDays').value),
    large_mb: Number($('largeMb').value),
    max_files: Number($('maxFiles').value),
    include_system: $('includeSystem').checked,
    custom_paths: $('customPaths').value.split(/[\r\n;]/).map(p => p.trim()).filter(Boolean)
  };
}
async function startScan(mode) {
  if (state.busy) return;
  clearSelection(); state.itemCache.clear(); state.page = 1; state.plan = null;
  $('cleanupReport').hidden = true; $('resultNotice').hidden = true;
  const job = await api('/api/scan', scanOptions(mode));
  state.scan = job; state.job = job; updateBusy(true);
  $('progressArea').hidden = false; $('progressBar').className = 'progress-fill indeterminate'; $('progressBar').style.width = '';
  $('scanStatusTitle').textContent = mode === 'deep' ? 'Running deep scan on C: drive…' : 'Scanning AI data and package caches…';
  renderScan(); pollJob(job.id);
}
async function pollJob(id) {
  clearTimeout(state.pollTimer);
  try {
    const job = await api('/api/job?id=' + encodeURIComponent(id));
    state.job = job;
    if (job.type === 'scan') {
      state.scan = job; renderScan();
      $('progressCount').textContent = fmt(job.file_count) + ' files / ' + fmt(job.dir_count) + ' dirs';
      $('progressPath').textContent = job.current;
      $('scanStatusDetail').textContent = 'Reading metadata only; file contents are never read or uploaded.';
    } else {
      const percent = job.total ? Math.min(100, job.processed / job.total * 100) : 0;
      $('progressBar').className = 'progress-fill'; $('progressBar').style.width = percent + '%';
      $('progressCount').textContent = `Processed ${fmt(job.processed)} / ${fmt(job.total)} · Skipped ${fmt(job.failed + job.changed)}`;
      $('progressPath').textContent = job.current;
    }
    if (job.status === 'running') { updateBusy(true); state.pollTimer = setTimeout(() => pollJob(id), 650); return; }
    updateBusy(false); $('progressArea').hidden = true;
    if (job.type === 'scan') {
      const text = job.status === 'completed' ? 'Scan complete' : job.status === 'limited' ? 'Scan limit reached (partial results ready)' : job.status === 'cancelled' ? 'Scan stopped' : 'Scan completed with errors';
      $('scanStatusTitle').textContent = text;
      $('scanStatusDetail').textContent = `Found ${fmt(job.deletable_count)} eligible items (${bytes(job.eligible_bytes)}).`;
      if (job.skipped || job.truncated || job.error || job.processes.length) {
        $('resultNotice').hidden = false; $('resultNotice').className = 'banner';
        $('resultNotice').textContent = [
          job.skipped ? `${fmt(job.skipped)} items skipped due to permissions or reparse links.` : '',
          job.truncated ? 'File limit reached; increase max files in Settings for full coverage.' : '',
          job.error ? 'Scan error: ' + job.error : '',
          job.processes.length ? 'Running: ' + job.processes.join(', ') + '. In-use files will be skipped.' : ''
        ].filter(Boolean).join(' ');
      }
      if (state.view === 'files') await loadFiles();
    } else {
      clearSelection(); showCleanupReport(job);
      state.scan = await api('/api/job?id=' + encodeURIComponent(state.scan.id)); renderScan();
      state.info = await api('/api/info'); renderDisk();
      $('scanStatusTitle').textContent = job.status === 'cancelled' ? 'Cleanup stopped' : job.status === 'error' ? 'Cleanup encountered errors' : 'Cleanup complete';
      $('scanStatusDetail').textContent = 'Close locked apps and rescan to process any skipped items.';
      if (state.view === 'files') await loadFiles();
    }
  } catch (error) {
    updateBusy(false); toast(error.message, true);
    $('scanStatusTitle').textContent = 'Connection lost';
    $('scanStatusDetail').textContent = 'Reload the page or verify the local Python terminal is running.';
  }
}
function showCleanupReport(job) {
  $('cleanupReport').hidden = false;
  const delta = job.free_delta === null ? '—' : (job.free_delta >= 0 ? '+' : '') + bytes(job.free_delta);
  $('cleanupReport').innerHTML = `
    <div class="section-heading">
      <h3>${job.status === 'cancelled' ? 'Cleanup Stopped' : job.status === 'error' ? 'Cleanup Report (Errors)' : 'Cleanup Report'}</h3>
      <span class="mode-tag">${job.method === 'recycle' ? 'Recycle Bin' : 'Permanent Delete'}</span>
    </div>
    <div class="report-metrics">
      <div><small>Removed</small><strong>${fmt(job.removed)} items</strong></div>
      <div><small>Logical Size</small><strong>${bytes(job.removed_bytes)}</strong></div>
      <div><small>Free Space Delta</small><strong>${delta}</strong></div>
      <div><small>Failed / Changed</small><strong>${fmt(job.failed)} / ${fmt(job.changed)}</strong></div>
    </div>
    <p class="muted">${job.method === 'recycle' ? 'Items moved to Recycle Bin still occupy C: space until emptied.' : 'Measured disk delta reflects concurrent OS activity, hardlinks, and sparse files.'}</p>
    ${job.error ? '<div class="banner">' + escapeHTML(job.error) + '</div>' : ''}
    <details class="report-details"><summary>Audit Log · ${escapeHTML(job.log_path)}</summary>
      <div class="log-list">${job.logs.slice(-30).map(log => `<div><span class="log-status">${escapeHTML(log.status)}</span><code>${escapeHTML(log.path)}</code><span>${escapeHTML(log.reason)}</span></div>`).join('')}</div>
    </details>`;
}
async function showPreview() {
  const plan = await api('/api/preview', { scan_id: state.scan.id, selection: selectionPayload(), method: $('cleanupMethod').value });
  state.plan = plan;
  const recycle = plan.method === 'recycle';
  $('confirmTitle').textContent = recycle ? 'Move to Recycle Bin' : 'Confirm Permanent Delete';
  $('confirmBody').innerHTML = `
    <div class="confirm-total"><span>${bytes(plan.bytes)}</span><div>${fmt(plan.item_count)} items / ${fmt(plan.file_count)} files</div></div>
    <div class="confirm-risk-list">${Object.entries(plan.risks).map(([r, v]) => riskBadge(Number(r)) + ' <span>' + fmt(v.count) + '</span>').join('')}</div>
    <div class="banner ${plan.max_risk >= 4 ? 'danger-banner' : ''}">${recycle ? 'Recoverable from Recycle Bin; disk space freed when emptied.' : plan.max_risk >= 4 ? 'High-risk items included: chats, backups, source code, or uncommitted edits may be permanently lost.' : 'Selected items will be permanently deleted.'}</div>
    <div class="confirm-categories">${plan.categories.map(c => `<div><span>${escapeHTML(c.label)} <small>(${fmt(c.count)})</small></span><strong>${bytes(c.bytes)}</strong></div>`).join('')}</div>
    <details class="sample-paths"><summary>Largest ${plan.sample.length} items</summary>${plan.sample.map(i => `<div>${riskBadge(i.risk)} <code>${escapeHTML(i.path)}</code> <span>${bytes(i.size)}</span></div>`).join('')}</details>
    <p class="muted">Files modified or locked after scan are skipped automatically. Preview expires in 5 minutes.</p>`;
  $('highRiskAck').checked = false;
  $('highRiskAckLabel').hidden = plan.max_risk < 4;
  $('confirmCleanup').disabled = plan.max_risk >= 4;
  $('confirmCleanup').textContent = recycle ? 'Move to Recycle Bin' : 'Delete Permanently';
  $('confirmDialog').showModal();
}
async function confirmCleanup() {
  const plan = state.plan; if (!plan) return;
  $('confirmCleanup').disabled = true;
  try {
    const job = await api('/api/cleanup', { plan_id: plan.id, confirmed: true, ack_high_risk: $('highRiskAck').checked });
    $('confirmDialog').close(); state.job = job; state.plan = null; updateBusy(true);
    $('scanStatusTitle').textContent = 'Cleaning selected items…';
    $('scanStatusDetail').textContent = 'Verifying file boundaries and writing JSONL audit log.';
    $('progressArea').hidden = false; pollJob(job.id);
  } catch (error) { $('confirmCleanup').disabled = false; throw error; }
}
async function showDetail(id) {
  const data = await api('/api/detail?' + new URLSearchParams({ scan_id: state.scan.id, id }));
  const item = data.item;
  $('detailBody').innerHTML = `
    <div class="detail-meta">${riskBadge(item.risk)} <span>${bytes(item.size)} · ${fmt(item.file_count)} files</span> <span>${itemStatus(item)}</span></div>
    <code class="detail-path">${escapeHTML(item.path)}</code>
    <p>${escapeHTML(data.explanation)}</p>
    ${item.reason && item.reason !== data.explanation ? '<div class="banner">' + escapeHTML(item.reason) + '</div>' : ''}
    <div class="detail-actions">
      <button class="button button-outline small" data-copy-path="${escapeHTML(item.path)}">Copy Path</button>
      <button class="button button-outline small" data-reveal="${item.id}">Show in Explorer</button>
    </div>
    <div class="detail-children">${data.children.map(c => `<div><code>${escapeHTML(c.path)}</code><strong>${bytes(c.size)}</strong></div>`).join('')}${data.total_children > 120 ? '<p class="muted">Showing first 120 of ' + fmt(data.total_children) + ' files.</p>' : ''}</div>`;
  $('detailDialog').showModal();
}
async function copyText(text) { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
async function exportReport(format = 'csv') {
  if (!state.scan) return;
  const response = await fetch('/api/report?' + new URLSearchParams({ scan_id: state.scan.id, format }), { headers: { 'X-Cleaner-Token': window.CLEANER_BOOT.token } });
  if (!response.ok) throw new Error((await response.json()).error);
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement('a'); a.href = url; a.download = format === 'json' ? 'ai-space-scan.json' : 'ai-space-scan.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function renderCacheScript() {
  const destination = $('cacheDestination').value.trim();
  const root = destination.replace(/'/g, "''");
  $('cacheScript').textContent = `# Redirect future package & model caches off C: (does not move existing files)\n$Root = '${root}'\n$Caches = @{\n  NPM_CONFIG_CACHE = (Join-Path $Root 'npm')\n  PIP_CACHE_DIR    = (Join-Path $Root 'pip')\n  UV_CACHE_DIR     = (Join-Path $Root 'uv')\n  HF_HOME          = (Join-Path $Root 'huggingface')\n}\nforeach ($Entry in $Caches.GetEnumerator()) {\n  New-Item -ItemType Directory -Force -Path $Entry.Value | Out-Null\n  [Environment]::SetEnvironmentVariable($Entry.Key, $Entry.Value, 'User')\n}\nWrite-Host 'Done. Restart terminals and AI tools to apply.'`;
}
function riskGuide() {
  const descriptions = [
    'Empty directories inside recognized temp paths only. Root folders are preserved.',
    'Regenerable logs, download caches, and temp files.',
    'Browser/app UI caches or temp npx packages; re-downloads on next use.',
    'Plugins, previous runtimes, or local model weights; higher re-download cost.',
    'Chat transcripts, backups, downloads, or node_modules; not simple cache.',
    'Worktrees with source/uncommitted edits, active runtimes, or unverified large files.',
    'OS core directories, credentials, SSH keys, and active databases; blocked from deletion.'
  ];
  $('riskGuide').innerHTML = descriptions.map((d, risk) => `<div class="risk-guide-row">${riskBadge(risk)}<p>${d}</p></div>`).join('');
}
function bind() {
  $('fastScanButton').onclick = safely(() => startScan('fast'));
  $('deepScanButton').onclick = safely(() => startScan('deep'));
  $('cancelButton').onclick = safely(async () => { if (state.job) { await api('/api/cancel', { job_id: state.job.id }); $('cancelButton').disabled = true; toast('Cancellation requested'); } });
  $('scanSettingsButton').onclick = () => $('settingsDialog').showModal();
  $('refreshDisk').onclick = safely(async () => { state.info = await api('/api/info'); renderDisk(); toast('Drive stats refreshed'); });
  $('exitButton').onclick = safely(async () => {
    await api('/api/shutdown', {});
    $('scanStatusTitle').textContent = 'Server stopped';
    $('scanStatusDetail').textContent = 'Relaunch the tool to start a new local session.';
    document.querySelectorAll('button').forEach(b => { b.disabled = true; });
    toast('Local server stopped');
  });
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => $(b.dataset.close).close(); });
  document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => setView(b.dataset.view); });
  $('showEmpty').onchange = renderCategories;
  $('clearSelection').onclick = clearSelection;
  $('cleanupMethod').onchange = updateSelection;
  $('previewButton').onclick = safely(showPreview);
  $('confirmCleanup').onclick = safely(confirmCleanup);
  $('highRiskAck').onchange = () => { $('confirmCleanup').disabled = !$('highRiskAck').checked; };
  $('exportButton').onclick = safely(() => exportReport('csv'));
  $('exportJsonButton').onclick = safely(() => exportReport('json'));
  $('riskGuideButton').onclick = () => $('riskDialog').showModal();
  document.querySelectorAll('[data-group]').forEach(b => {
    b.onclick = () => {
      state.group = b.dataset.group; state.page = 1;
      $('scopeTitle').textContent = groups[state.group];
      document.querySelectorAll('[data-group]').forEach(n => n.classList.toggle('active', n === b));
      setView('categories'); renderCategories();
    };
  });
  document.querySelectorAll('[data-system]').forEach(b => { b.onclick = safely(() => api('/api/system-action', { action: b.dataset.system })); });
  document.querySelectorAll('[data-preset]').forEach(b => {
    b.onclick = () => {
      clearSelection();
      const max = Number(b.dataset.preset);
      for (const c of state.scan?.categories || []) {
        if (c.risk <= max && c.deletable_count && c.risk < 6 && (state.group === 'all' || c.group === state.group)) state.selectedCategories.add(c.id);
      }
      renderCategories(); renderCurrentFileChecks(); updateSelection();
    };
  });
  $('riskFilters').onclick = (event) => {
    const b = event.target.closest('[data-risk]'); if (!b) return;
    state.risk = b.dataset.risk === 'all' ? null : Number(b.dataset.risk); state.page = 1;
    riskFilters(); renderCategories(); if (state.view === 'files') safely(loadFiles)();
  };
  $('categoryList').onchange = (event) => {
    const box = event.target.closest('[data-category]'); if (!box || state.busy) return;
    const id = box.dataset.category;
    if (box.checked) { state.selectedCategories.add(id); } else {
      state.selectedCategories.delete(id);
      for (const itemId of state.selectedItems) if (state.itemCache.get(itemId)?.category === id) state.selectedItems.delete(itemId);
    }
    for (const itemId of state.excludedItems) if (state.itemCache.get(itemId)?.category === id) state.excludedItems.delete(itemId);
    renderCategories(); updateSelection();
  };
  $('categoryList').onclick = (event) => {
    const b = event.target.closest('[data-browse]'); if (!b) return;
    state.risk = null; riskFilters(); state.page = 1; $('fileCategory').value = b.dataset.browse; setView('files');
  };
  $('fileRows').onchange = (event) => {
    const box = event.target.closest('[data-item-check]'); if (!box || state.busy) return;
    const id = box.dataset.itemCheck; const item = state.itemCache.get(id); if (!item) return;
    if (box.checked) { state.excludedItems.delete(id); state.selectedItems.add(id); } else {
      state.selectedItems.delete(id);
      if (state.selectedCategories.has(item.category)) state.excludedItems.add(id);
    }
    box.closest('tr').classList.toggle('file-selected', box.checked); updateSelection();
  };
  document.addEventListener('click', safely(async (event) => {
    const detail = event.target.closest('[data-detail]');
    const copy = event.target.closest('[data-copy-path]');
    const reveal = event.target.closest('[data-reveal]');
    if (detail) await showDetail(detail.dataset.detail);
    if (copy) await copyText(copy.dataset.copyPath);
    if (reveal) await api('/api/reveal', { scan_id: state.scan.id, item_id: reveal.dataset.reveal });
  }));
  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      event.preventDefault(); setView('files'); $('fileSearch').focus();
    }
  });
  let timer;
  $('fileSearch').oninput = () => { clearTimeout(timer); state.page = 1; timer = setTimeout(safely(loadFiles), 250); };
  $('fileCategory').onchange = safely(async () => { state.page = 1; await loadFiles(); });
  $('fileSort').onchange = safely(async () => { state.page = 1; await loadFiles(); });
  $('prevPage').onclick = safely(async () => { state.page = Math.max(1, state.page - 1); await loadFiles(); });
  $('nextPage').onclick = safely(async () => { state.page++; await loadFiles(); });
  $('cacheDestination').oninput = renderCacheScript;
  $('copyCacheScript').onclick = safely(async () => {
    if (!/^[D-Z]:\\[^\r\n]*$/i.test($('cacheDestination').value.trim())) throw new Error('Enter an absolute non-C: path, e.g. D:\\AI-Cache');
    await copyText($('cacheScript').textContent);
  });
}
async function initialize() {
  bind(); riskFilters(); riskGuide(); renderCacheScript(); renderCategories(); updateBusy(false);
  state.info = await api('/api/info'); renderDisk();
  if (state.info.last_scan) {
    state.scan = await api('/api/job?id=' + encodeURIComponent(state.info.last_scan));
    renderScan();
    if (state.info.active_job) {
      state.job = { id: state.info.active_job.id }; updateBusy(true); $('progressArea').hidden = false; pollJob(state.job.id);
    } else { state.job = state.scan; pollJob(state.scan.id); }
  }
}
window.addEventListener('unhandledrejection', (event) => { toast(event.reason?.message || 'UI operation failed', true); });
safely(initialize)();
