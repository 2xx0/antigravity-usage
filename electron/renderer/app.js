const content = document.getElementById('content');
const refreshBtn = document.getElementById('refresh');
const addAccountBtn = document.getElementById('addAccountBtn');
const loginModal = document.getElementById('loginModal');
const loginModalText = document.getElementById('loginModalText');
const cancelLoginBtn = document.getElementById('cancelLoginBtn');
const openAuthUrlBtn = document.getElementById('openAuthUrlBtn');
let currentAuthUrl = null;
const allModelsChk = document.getElementById('allModels');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const filterPills = document.querySelectorAll('.pill');
const kpiTotal = document.getElementById('kpiTotal');
const kpiHealthy = document.getElementById('kpiHealthy');
const kpiLow = document.getElementById('kpiLow');
const kpiReset = document.getElementById('kpiReset');
const liveDot = document.getElementById('liveDot');
const statusText = document.getElementById('statusText');
const lastUpdated = document.getElementById('lastUpdated');
const toastEl = document.getElementById('toast');

// Tabs & OpenCode elements
const appTabs = document.querySelectorAll('.app-tab');
const ovTopbar = document.getElementById('ovTopbar');
const ovRefreshBtn = document.getElementById('ovRefresh');
const ovRangePills = document.querySelectorAll('#ovRangePills .pill');
const ovKpiTokens = document.getElementById('ovKpiTokens');
const ovKpiBest = document.getElementById('ovKpiBest');
const ovKpiMsgs = document.getElementById('ovKpiMsgs');
const ovKpiCost = document.getElementById('ovKpiCost');
const autoRefreshSelect = document.getElementById('autoRefreshSelect');
const agTopbar = document.getElementById('agTopbar');
const ocTopbar = document.getElementById('ocTopbar');
const ocRefreshBtn = document.getElementById('ocRefresh');
const ocRangePills = document.querySelectorAll('#ocRangePills .pill');
const ocKpiTokens = document.getElementById('ocKpiTokens');
const ocKpiMessages = document.getElementById('ocKpiMessages');
const ocKpiCost = document.getElementById('ocKpiCost');
const ocKpiTopModel = document.getElementById('ocKpiTopModel');
const ocSourceDot = document.getElementById('ocSourceDot');
const ocSourceLabel = document.getElementById('ocSourceLabel');
let activeTab = 'overview';
let ovRange = 'all';
let autoRefreshTimer = null;
const lastQuotaLevelByEmail = new Map();
const localRangeByTab = { opencode: 'all', claude: 'all', codex: 'all' };
const localDataByTab = { opencode: null, claude: null, codex: null };

const LOCAL_TAB_META = {
  opencode: { title: 'OpenCode', dotClass: 'oc', sourceLabel: 'Local SQLite', fetcher: (r) => window.api?.fetchOpenCodeUsage?.(r) },
  claude: { title: 'Claude Code', dotClass: 'cl', sourceLabel: 'Local JSONL', fetcher: (r) => window.api?.fetchClaudeUsage?.(r) },
  codex: { title: 'Codex', dotClass: 'cx', sourceLabel: 'Local JSONL', fetcher: (r) => window.api?.fetchCodexUsage?.(r) }
};

// Window controls (Electron frameless)
if (window.api) {
  document.getElementById('winMin')?.addEventListener('click', () => window.api.minimize?.());
  document.getElementById('winMax')?.addEventListener('click', () => window.api.maximize?.());
  document.getElementById('winClose')?.addEventListener('click', () => window.api.close?.());
}

let allData = [];
let activeFilter = 'all';
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

function formatTime(ms) {
  if (!ms || ms <= 0) return 'N/A';
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const mins = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function getLevel(pct, isExhausted) {
  if (isExhausted) return 'bad';
  if (pct === undefined || pct === null) return 'na';
  const p = pct * 100;
  if (p >= 65) return 'good';
  if (p >= 25) return 'warn';
  return 'bad';
}

function getVisibleModels(acc) {
  const models = acc.snapshot?.models || [];
  return allModelsChk.checked ? models : models.filter(m => !m.isAutocompleteOnly);
}

function getMinPct(acc) {
  const models = getVisibleModels(acc);
  const pcts = models
    .filter(m => m.remainingPercentage !== undefined && m.remainingPercentage !== null)
    .map(m => m.remainingPercentage);
  if (pcts.length > 0) return Math.min(...pcts);
  if (models.some(m => m.isExhausted)) return 0;
  return null;
}

function getMinReset(acc) {
  const models = getVisibleModels(acc);
  const times = models
    .filter(m => m.timeUntilResetMs && m.timeUntilResetMs > 0)
    .map(m => m.timeUntilResetMs);
  return times.length > 0 ? Math.min(...times) : Infinity;
}

function hashColor(str) {
  const gradients = [
    'linear-gradient(135deg, #3b82f6, #8b5cf6)',
    'linear-gradient(135deg, #10b981, #06b6d4)',
    'linear-gradient(135deg, #f59e0b, #ef4444)',
    'linear-gradient(135deg, #6366f1, #ec4899)',
    'linear-gradient(135deg, #14b8a6, #3b82f6)',
    'linear-gradient(135deg, #8b5cf6, #06b6d4)'
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return gradients[Math.abs(hash) % gradients.length];
}

function renderSkeleton() {
  content.innerHTML = `
    <div class="grid">
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    </div>
  `;
}

function updateKPIs(data) {
  const total = data.length;
  let healthy = 0;
  let low = 0;
  let soonest = Infinity;

  for (const acc of data) {
    const minP = getMinPct(acc);
    if (acc.status === 'error' || minP === null || minP < 0.25) low++;
    else healthy++;

    const r = getMinReset(acc);
    if (r < soonest) soonest = r;
  }

  kpiTotal.textContent = String(total);
  kpiHealthy.textContent = String(healthy);
  kpiLow.textContent = String(low);
  kpiReset.textContent = soonest === Infinity ? '—' : formatTime(soonest);
}

function getFilteredSortedData() {
  const q = searchInput.value.trim().toLowerCase();
  let list = allData.filter(acc => {
    if (q && !acc.email.toLowerCase().includes(q)) return false;
    const minP = getMinPct(acc);
    if (activeFilter === 'active') return acc.isActive;
    if (activeFilter === 'healthy') return minP !== null && minP >= 0.25;
    if (activeFilter === 'low') return acc.status === 'error' || minP === null || minP < 0.25;
    return true;
  });

  const sort = sortSelect.value;
  list = [...list].sort((a, b) => {
    if (sort === 'name') return a.email.localeCompare(b.email);
    if (sort === 'reset') return getMinReset(a) - getMinReset(b);
    // default: remaining (highest first, N/A last)
    const pa = getMinPct(a) ?? -1;
    const pb = getMinPct(b) ?? -1;
    return pb - pa;
  });

  return list;
}

function strokeColorForLevel(level) {
  if (level === 'good') return '#34d399';
  if (level === 'warn') return '#fbbf24';
  if (level === 'bad') return '#f87171';
  return '#64748b';
}

function render(data) {
  if (!Array.isArray(data) || data.length === 0) {
    content.innerHTML = `<div class="empty-state"><h3>No matching accounts</h3><p>Try adjusting your search or filter.</p></div>`;
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'grid';

  data.forEach((acc, idx) => {
    const card = document.createElement('div');
    card.className = `card${acc.isActive ? ' is-active' : ''}`;
    card.style.animationDelay = `${Math.min(idx * 65, 450)}ms`;

    // Mouse spotlight tracking
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });

    const models = getVisibleModels(acc);
    const minPct = getMinPct(acc);
    const overallLevel = acc.status === 'error' ? 'bad' : getLevel(minPct, minPct === 0);
    const pctNum = minPct !== null ? Math.round(minPct * 100) : null;
    const circumference = 2 * Math.PI * 19; // r=19
    const targetOffset = pctNum !== null ? circumference * (1 - minPct) : circumference * 0.72;
    const sourceLabel = acc.status === 'cached'
      ? `Cached${acc.cacheAge ? ` (${acc.cacheAge}s)` : ''}`
      : (acc.status === 'error' ? 'Error' : (acc.snapshot?.method?.toUpperCase() || 'GOOGLE'));
    const sourceClass = acc.status === 'cached' ? 'cached' : (acc.status === 'error' ? 'error' : 'google');
    const initial = (acc.email || '?')[0].toUpperCase();

    let bodyHtml = '';
    if (acc.status === 'error') {
      bodyHtml = `<div class="error-msg">${acc.error || 'Failed to fetch account data'}</div>`;
    } else if (models.length) {
      bodyHtml = `<div class="models-list">` + models.map(m => {
        const hasPct = m.remainingPercentage !== undefined && m.remainingPercentage !== null;
        const pct = hasPct ? Math.round(m.remainingPercentage * 100) : null;
        const lvl = getLevel(m.remainingPercentage, m.isExhausted);
        const pctText = m.isExhausted ? '0%' : (hasPct ? `${pct}%` : 'N/A');
        const widthTarget = m.isExhausted ? 0 : (hasPct ? Math.max(pct, 2) : 100);
        return `
          <div class="model-row">
            <div class="model-top">
              <span class="model-name" title="${m.label}">${m.label}</span>
              <div class="model-badges">
                <span class="pct-badge ${lvl}">${pctText}</span>
                <span class="reset-pill" title="Time until reset">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
                  ${formatTime(m.timeUntilResetMs)}
                </span>
              </div>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${lvl}" data-width="${widthTarget}%"></div>
            </div>
          </div>
        `;
      }).join('') + `</div>`;
    } else {
      bodyHtml = `<div class="empty-state" style="padding:24px 0;"><p>No model data available</p></div>`;
    }

    card.innerHTML = `
      <div class="card-header">
        <div class="avatar" style="background:${hashColor(acc.email)}">
          ${initial}
          <span class="avatar-dot ${overallLevel}"></span>
        </div>
        <div class="card-title-wrap">
          <div class="email-row">
            <span class="card-email" title="${acc.email}">${acc.email}</span>
            <button class="copy-btn" data-copy="${acc.email}" title="Copy email">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </button>
          </div>
          <div class="meta-row">
            ${acc.isActive ? '<span class="chip active">● Active</span>' : ''}
            <span class="chip ${sourceClass}">${sourceLabel}</span>
          </div>
        </div>
        <div class="gauge" title="Lowest remaining quota">
          <svg viewBox="0 0 46 46">
            <circle class="gauge-bg" cx="23" cy="23" r="19"/>
            <circle class="gauge-fg" cx="23" cy="23" r="19"
              stroke="${strokeColorForLevel(overallLevel)}"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${circumference}"
              data-offset="${targetOffset}"/>
          </svg>
          <span class="gauge-label" style="color:${strokeColorForLevel(overallLevel)}">${pctNum !== null ? pctNum + '%' : 'N/A'}</span>
        </div>
      </div>
      <div class="divider"></div>
      ${bodyHtml}
      <div class="card-actions">
        ${!acc.isActive ? `<button class="act-btn switch-btn" data-switch="${acc.email}" title="Switch active account">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg>
          Set Active
        </button>` : ''}
        <button class="act-btn single-refresh-btn" data-refresh-one="${acc.email}" title="Refresh this account">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          Refresh
        </button>
        <button class="act-btn remove-btn" data-remove="${acc.email}" title="Remove account">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          Remove
        </button>
      </div>
    `;

    card.querySelector('.copy-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      navigator.clipboard?.writeText(acc.email);
      showToast(`Copied: ${acc.email}`);
    });

    card.querySelector('.switch-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        await window.api?.switchAccount?.(acc.email);
        allData = allData.map(a => ({ ...a, isActive: a.email === acc.email }));
        render(getFilteredSortedData());
        showToast(`Switched active account to ${acc.email}`);
      } catch (err) {
        btn.disabled = false;
        showToast(`Switch failed: ${err.message}`);
      }
    });

    card.querySelector('.single-refresh-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const snapshot = await window.api?.refreshSingleAccount?.(acc.email);
        if (snapshot) {
          allData = allData.map(a => a.email === acc.email ? { ...a, status: 'success', snapshot, cacheAge: 0 } : a);
          checkQuotaNotifications(allData);
          updateKPIs(allData);
          render(getFilteredSortedData());
          showToast(`Refreshed ${acc.email}`);
        }
      } catch (err) {
        btn.disabled = false;
        showToast(`Refresh failed: ${err.message}`);
      }
    });

    card.querySelector('.remove-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (!confirm(`Remove account ${acc.email} from Antigravity Usage?`)) return;
      btn.disabled = true;
      try {
        await window.api?.removeAccount?.(acc.email);
        allData = allData.filter(a => a.email !== acc.email);
        updateKPIs(allData);
        render(getFilteredSortedData());
        showToast(`Removed ${acc.email}`);
      } catch (err) {
        btn.disabled = false;
        showToast(`Remove failed: ${err.message}`);
      }
    });

    grid.appendChild(card);
  });

  content.innerHTML = '';
  content.appendChild(grid);

  // Trigger smooth progress bar + gauge animations on next frame
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      content.querySelectorAll('.progress-fill[data-width]').forEach(el => {
        if (!el.classList.contains('na')) {
          el.style.width = el.dataset.width;
        }
      });
      content.querySelectorAll('.gauge-fg[data-offset]').forEach(el => {
        el.style.strokeDashoffset = el.dataset.offset;
      });
    });
  });
}

function setBusy(busy, text) {
  refreshBtn.disabled = busy;
  refreshBtn.classList.toggle('loading', busy);
  liveDot.classList.toggle('busy', busy);
  liveDot.classList.remove('err');
  statusText.textContent = text;
}

function checkQuotaNotifications(list) {
  if (!window.api?.notify || !Array.isArray(list)) return;
  for (const acc of list) {
    const minP = getMinPct(acc);
    if (minP === null) continue;
    const prev = lastQuotaLevelByEmail.get(acc.email);
    const pct = Math.round(minP * 100);
    if (pct < 15 && (prev === undefined || prev >= 15)) {
      if (prev !== undefined) {
        window.api.notify('Low Quota Alert', `${acc.email} is down to ${pct}% remaining.`);
      }
    } else if (prev !== undefined && prev < 25 && pct >= 90) {
      window.api.notify('Quota Reset!', `${acc.email} has reset to ${pct}% remaining.`);
    }
    lastQuotaLevelByEmail.set(acc.email, pct);
  }
}

async function load(refresh = false) {
  setBusy(true, refresh ? 'Refreshing quotas from Google...' : 'Loading accounts...');
  if (activeTab === 'antigravity' && !allData.length) renderSkeleton();

  try {
    const args = ['all'];
    if (refresh) args.push('--refresh');
    if (allModelsChk.checked) args.push('--all-models');

    let data;
    if (window.api && window.api.fetchQuota) {
      data = await window.api.fetchQuota(args);
    } else {
      const url = refresh ? '/api/quota?refresh=true' : '/api/quota';
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    }

    allData = Array.isArray(data) ? data : [];
    checkQuotaNotifications(allData);
    updateKPIs(allData);
    if (activeTab === 'antigravity') {
      render(getFilteredSortedData());
    } else if (activeTab === 'overview') {
      renderOverview();
    }

    const now = new Date();
    lastUpdated.textContent = `Last updated: ${now.toLocaleTimeString('en-US', { hour12: true })}`;
    setBusy(false, `Loaded ${allData.length} account(s)`);
    if (refresh) showToast('All accounts refreshed ✓');
  } catch (e) {
    liveDot.classList.remove('busy');
    liveDot.classList.add('err');
    refreshBtn.disabled = false;
    refreshBtn.classList.remove('loading');
    statusText.textContent = 'Refresh failed';
    if (activeTab === 'antigravity') {
      content.innerHTML = `<div class="error-msg">Error: ${e.message}</div>`;
    }
    showToast('Failed to refresh accounts');
  }
}

if (window.api?.onLoginProgress) {
  window.api.onLoginProgress(({ message, url }) => {
    if (message) loginModalText.textContent = message;
    if (url) {
      currentAuthUrl = url;
      openAuthUrlBtn.style.display = 'inline-block';
    }
  });
}

addAccountBtn?.addEventListener('click', async () => {
  if (!window.api?.addAccount) {
    showToast('Add Account is only available in the desktop app');
    return;
  }

  currentAuthUrl = null;
  openAuthUrlBtn.style.display = 'none';
  loginModalText.textContent = 'Opening browser to complete Google sign-in...';
  loginModal.classList.add('open');
  addAccountBtn.disabled = true;

  try {
    const res = await window.api.addAccount();
    loginModal.classList.remove('open');
    showToast(res?.email ? `Added account: ${res.email}` : 'Account added successfully ✓');
    await load(true);
  } catch (e) {
    loginModal.classList.remove('open');
    if (e.message === 'CANCELLED') {
      showToast('Account login cancelled');
    } else {
      showToast(`Login failed: ${e.message}`);
    }
  } finally {
    addAccountBtn.disabled = false;
  }
});

openAuthUrlBtn?.addEventListener('click', () => {
  if (currentAuthUrl) window.api?.openExternal?.(currentAuthUrl);
});

cancelLoginBtn?.addEventListener('click', () => {
  window.api?.cancelAddAccount?.();
  loginModal.classList.remove('open');
  addAccountBtn.disabled = false;
});

refreshBtn.addEventListener('click', () => load(true));
allModelsChk.addEventListener('change', () => {
  if (allData.length) {
    updateKPIs(allData);
    render(getFilteredSortedData());
  } else {
    load(false);
  }
});
searchInput.addEventListener('input', () => render(getFilteredSortedData()));
sortSelect.addEventListener('change', () => render(getFilteredSortedData()));
filterPills.forEach(pill => {
  pill.addEventListener('click', () => {
    filterPills.forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    activeFilter = pill.dataset.filter;
    render(getFilteredSortedData());
  });
});

function formatTokens(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function formatCost(c) {
  const num = Number(c || 0);
  if (num === 0) return '$0.00';
  if (num < 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(2)}`;
}

function renderOpenCode(data, tabKey = activeTab) {
  const meta = LOCAL_TAB_META[tabKey] || LOCAL_TAB_META.opencode;
  ocSourceDot.className = `tab-dot ${meta.dotClass}`;
  ocSourceLabel.textContent = meta.sourceLabel;

  if (!data || !data.found) {
    ocKpiTokens.textContent = '—';
    ocKpiMessages.textContent = '—';
    ocKpiCost.textContent = '—';
    ocKpiTopModel.textContent = '—';
    content.innerHTML = `
      <div class="empty-state">
        <h3>${meta.title} data not found</h3>
        <p>${data?.reason || `Install and use ${meta.title} locally to see usage stats here.`}</p>
      </div>
    `;
    return;
  }

  const t = data.totals;
  const topModel = data.models?.[0];
  ocKpiTokens.textContent = formatTokens(t.totalTokens);
  ocKpiMessages.textContent = t.messages.toLocaleString('en-US');
  ocKpiCost.textContent = formatCost(t.cost);
  ocKpiTopModel.textContent = topModel ? topModel.id : '—';

  const days = data.recentDays || [];
  const maxDayTokens = Math.max(...days.map(d => d.totalTokens), 1);

  const chartHtml = days.length
    ? `
      <div class="oc-chart-card">
        <div class="oc-chart-head">
          <span class="oc-chart-title">Daily Token Activity</span>
          <span class="oc-chart-sub">${days.length} active day(s) · ${t.sessions} session(s)</span>
        </div>
        <div class="oc-bars">
          ${days.map(d => {
            const pct = Math.max(Math.round((d.totalTokens / maxDayTokens) * 100), d.totalTokens > 0 ? 4 : 0);
            const label = d.date.slice(5);
            return `
              <div class="oc-bar-col" title="${d.date}: ${formatTokens(d.totalTokens)} tokens (${d.messages} msgs)">
                <div class="oc-bar-track">
                  <div class="oc-bar-fill" data-height="${pct}%"></div>
                </div>
                <span class="oc-bar-label">${label}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `
    : '';

  const modelsHtml = data.models?.length
    ? `<div class="grid">` + data.models.map((m, idx) => {
        const share = t.totalTokens > 0 ? Math.round((m.totalTokens / t.totalTokens) * 100) : 0;
        const initial = (m.id || '?')[0].toUpperCase();
        return `
          <div class="card" style="animation-delay:${Math.min(idx * 65, 450)}ms">
            <div class="card-header">
              <div class="avatar" style="background:${hashColor(m.providerID + m.id)}">${initial}</div>
              <div class="card-title-wrap">
                <span class="card-email" title="${m.id}">${m.id}</span>
                <div class="oc-meta-badges">
                  <span class="chip google">${m.providerID}</span>
                  <span class="chip active">${m.messages.toLocaleString('en-US')} msgs</span>
                  <span class="chip cached">${formatCost(m.cost)}</span>
                </div>
              </div>
              <div class="kpi-value mono" style="font-size:15px;">${formatTokens(m.totalTokens)}</div>
            </div>
            <div class="divider"></div>
            <div class="oc-share-wrap">
              <div class="oc-share-head">
                <span>Share of total usage</span>
                <span class="mono" style="font-size:11px;">${share}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill good" data-width="${Math.max(share, 2)}%"></div>
              </div>
            </div>
            <div class="oc-token-grid">
              <div class="oc-stat"><span class="oc-stat-label">Input</span><span class="oc-stat-val">${formatTokens(m.input)}</span></div>
              <div class="oc-stat"><span class="oc-stat-label">Output</span><span class="oc-stat-val">${formatTokens(m.output)}</span></div>
              <div class="oc-stat"><span class="oc-stat-label">Reasoning</span><span class="oc-stat-val">${formatTokens(m.reasoning)}</span></div>
              <div class="oc-stat"><span class="oc-stat-label">Cache Read</span><span class="oc-stat-val">${formatTokens(m.cacheRead)}</span></div>
            </div>
          </div>
        `;
      }).join('') + `</div>`
    : `<div class="empty-state"><h3>No usage in this period</h3><p>Try switching to a wider time range like 30 Days or All Time.</p></div>`;

  content.innerHTML = `<div class="oc-section">${chartHtml}${modelsHtml}</div>`;

  content.querySelectorAll('.card').forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      content.querySelectorAll('.oc-bar-fill[data-height]').forEach(el => {
        el.style.height = el.dataset.height;
      });
      content.querySelectorAll('.progress-fill[data-width]').forEach(el => {
        el.style.width = el.dataset.width;
      });
    });
  });
}

async function loadLocalUsage(tabKey = activeTab, forceToast = false) {
  const meta = LOCAL_TAB_META[tabKey];
  if (!meta || !meta.fetcher) return;

  ocRefreshBtn.disabled = true;
  ocRefreshBtn.classList.add('loading');
  liveDot.classList.add('busy');
  liveDot.classList.remove('err');
  statusText.textContent = `Reading local ${meta.title} usage...`;
  renderSkeleton();

  try {
    const data = await meta.fetcher(localRangeByTab[tabKey] || 'all');
    if (!data) {
      throw new Error(`${meta.title} reader is only available in the desktop app.`);
    }
    localDataByTab[tabKey] = data;
    if (activeTab === tabKey) {
      renderOpenCode(data, tabKey);
    }
    const now = new Date();
    lastUpdated.textContent = `Last updated: ${now.toLocaleTimeString('en-US', { hour12: true })}`;
    statusText.textContent = data.found
      ? `${meta.title}: ${data.totals.messages.toLocaleString('en-US')} record(s) loaded`
      : `${meta.title} logs not found`;
    if (forceToast && data.found) showToast(`${meta.title} usage refreshed ✓`);
  } catch (e) {
    liveDot.classList.add('err');
    statusText.textContent = `Failed to read ${meta.title} data`;
    content.innerHTML = `<div class="error-msg">Error: ${e.message}</div>`;
  } finally {
    ocRefreshBtn.disabled = false;
    ocRefreshBtn.classList.remove('loading');
    liveDot.classList.remove('busy');
  }
}

function getBestAntigravityAccount() {
  let best = null;
  let bestPct = -1;
  for (const acc of allData) {
    const p = getMinPct(acc);
    if (p !== null && p > bestPct) {
      bestPct = p;
      best = { acc, pct: Math.round(p * 100) };
    }
  }
  return best;
}

function renderOverview() {
  const tools = ['opencode', 'claude', 'codex'].map(key => ({
    key,
    meta: LOCAL_TAB_META[key],
    data: localDataByTab[key]
  }));

  let totalTokens = 0;
  let totalMsgs = 0;
  let totalCost = 0;
  const dayTotals = new Map();

  for (const t of tools) {
    if (!t.data?.found) continue;
    totalTokens += t.data.totals.totalTokens || 0;
    totalMsgs += t.data.totals.messages || 0;
    totalCost += t.data.totals.cost || 0;
    for (const d of t.data.recentDays || []) {
      const prev = dayTotals.get(d.date) || { date: d.date, totalTokens: 0, messages: 0 };
      prev.totalTokens += d.totalTokens || 0;
      prev.messages += d.messages || 0;
      dayTotals.set(d.date, prev);
    }
  }

  const best = getBestAntigravityAccount();
  ovKpiTokens.textContent = formatTokens(totalTokens);
  ovKpiMsgs.textContent = totalMsgs.toLocaleString('en-US');
  ovKpiCost.textContent = formatCost(totalCost);
  ovKpiBest.textContent = best ? `${best.pct}% · ${best.acc.email.split('@')[0]}` : (allData.length ? 'N/A' : '—');

  const combinedDays = [...dayTotals.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  const maxDay = Math.max(...combinedDays.map(d => d.totalTokens), 1);

  const toolCardsHtml = tools.map(({ key, meta, data }) => {
    const tokens = data?.found ? data.totals.totalTokens : 0;
    const msgs = data?.found ? data.totals.messages : 0;
    const cost = data?.found ? data.totals.cost : 0;
    const share = totalTokens > 0 ? Math.round((tokens / totalTokens) * 100) : 0;
    return `
      <div class="ov-tool-card" data-jump="${key}">
        <div class="ov-tool-top">
          <span class="ov-tool-name"><span class="tab-dot ${meta.dotClass}"></span>${meta.title}</span>
          <span class="chip ${data?.found ? 'active' : 'cached'}">${data?.found ? `${share}%` : 'Not found'}</span>
        </div>
        <div class="ov-tool-val">${formatTokens(tokens)}</div>
        <div class="progress-track">
          <div class="progress-fill ${data?.found ? 'good' : 'na'}" data-width="${data?.found ? Math.max(share, 2) : 100}%"></div>
        </div>
        <div class="ov-tool-meta">
          <span>${msgs.toLocaleString('en-US')} msgs</span>
          <span>${formatCost(cost)}</span>
        </div>
      </div>
    `;
  }).join('');

  const chartHtml = combinedDays.length
    ? `
      <div class="oc-chart-card">
        <div class="oc-chart-head">
          <span class="oc-chart-title">Combined Daily Activity (OpenCode + Claude + Codex)</span>
          <span class="oc-chart-sub">${combinedDays.length} active day(s)</span>
        </div>
        <div class="oc-bars">
          ${combinedDays.map(d => {
            const pct = Math.max(Math.round((d.totalTokens / maxDay) * 100), d.totalTokens > 0 ? 4 : 0);
            return `
              <div class="oc-bar-col" title="${d.date}: ${formatTokens(d.totalTokens)} tokens (${d.messages} msgs)">
                <div class="oc-bar-track">
                  <div class="oc-bar-fill" data-height="${pct}%"></div>
                </div>
                <span class="oc-bar-label">${d.date.slice(5)}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `
    : '';

  const agCardHtml = best
    ? `
      <div class="oc-chart-card" style="display:flex;align-items:center;justify-content:space-between;gap:14px;">
        <div>
          <div class="oc-chart-title">Recommended Antigravity Account</div>
          <div class="oc-chart-sub" style="margin-top:4px;">${best.acc.email} — ${best.pct}% remaining quota (${allData.length} accounts total)</div>
        </div>
        <button class="add-btn" id="ovJumpAg">Open Antigravity</button>
      </div>
    `
    : '';

  content.innerHTML = `<div class="oc-section"><div class="ov-tool-row">${toolCardsHtml}</div>${chartHtml}${agCardHtml}</div>`;

  content.querySelectorAll('.ov-tool-card[data-jump]').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelector(`.app-tab[data-tab="${card.dataset.jump}"]`)?.click();
    });
  });
  document.getElementById('ovJumpAg')?.addEventListener('click', () => {
    document.querySelector('.app-tab[data-tab="antigravity"]')?.click();
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      content.querySelectorAll('.oc-bar-fill[data-height]').forEach(el => {
        el.style.height = el.dataset.height;
      });
      content.querySelectorAll('.progress-fill[data-width]').forEach(el => {
        if (!el.classList.contains('na')) el.style.width = el.dataset.width;
      });
    });
  });
}

async function loadOverview(forceRefresh = false) {
  ovRefreshBtn.disabled = true;
  ovRefreshBtn.classList.add('loading');
  liveDot.classList.add('busy');
  statusText.textContent = 'Loading unified overview...';
  renderSkeleton();

  try {
    const tasks = [
      (async () => {
        if (!allData.length || forceRefresh) await load(forceRefresh);
      })(),
      ...['opencode', 'claude', 'codex'].map(async (key) => {
        const meta = LOCAL_TAB_META[key];
        localRangeByTab[key] = ovRange;
        if (meta.fetcher) {
          try { localDataByTab[key] = await meta.fetcher(ovRange); } catch {}
        }
      })
    ];
    await Promise.all(tasks);
    if (activeTab === 'overview') renderOverview();
    const now = new Date();
    lastUpdated.textContent = `Last updated: ${now.toLocaleTimeString('en-US', { hour12: true })}`;
    statusText.textContent = 'Overview up to date';
    if (forceRefresh) showToast('All sources refreshed ✓');
  } finally {
    ovRefreshBtn.disabled = false;
    ovRefreshBtn.classList.remove('loading');
    liveDot.classList.remove('busy');
  }
}

function syncRangePillsForTab(tabKey) {
  const activeRange = localRangeByTab[tabKey] || 'all';
  ocRangePills.forEach(p => p.classList.toggle('active', p.dataset.range === activeRange));
}

appTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const next = tab.dataset.tab;
    if (next === activeTab) return;
    activeTab = next;
    appTabs.forEach(t => {
      const isAct = t === tab;
      t.classList.toggle('active', isAct);
      t.setAttribute('aria-selected', String(isAct));
    });

    ovTopbar.style.display = 'none';
    agTopbar.style.display = 'none';
    ocTopbar.style.display = 'none';

    if (activeTab === 'overview') {
      ovTopbar.style.display = 'flex';
      renderOverview();
    } else if (LOCAL_TAB_META[activeTab]) {
      ocTopbar.style.display = 'flex';
      syncRangePillsForTab(activeTab);
      const cached = localDataByTab[activeTab];
      if (cached) renderOpenCode(cached, activeTab);
      else loadLocalUsage(activeTab, false);
    } else {
      agTopbar.style.display = 'flex';
      if (allData.length) {
        updateKPIs(allData);
        render(getFilteredSortedData());
      } else {
        load(false);
      }
    }
  });
});

ovRangePills.forEach(pill => {
  pill.addEventListener('click', () => {
    ovRangePills.forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    ovRange = pill.dataset.range;
    loadOverview(false);
  });
});

ovRefreshBtn?.addEventListener('click', () => loadOverview(true));

autoRefreshSelect?.addEventListener('change', () => {
  clearInterval(autoRefreshTimer);
  autoRefreshTimer = null;
  const mins = Number(autoRefreshSelect.value || 0);
  if (mins > 0) {
    autoRefreshTimer = setInterval(() => load(true), mins * 60 * 1000);
    showToast(`Auto-refresh enabled every ${mins}m`);
  } else {
    showToast('Auto-refresh disabled');
  }
});

window.api?.onTrayRefresh?.(() => loadOverview(true));

ocRangePills.forEach(pill => {
  pill.addEventListener('click', () => {
    if (!LOCAL_TAB_META[activeTab]) return;
    ocRangePills.forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    localRangeByTab[activeTab] = pill.dataset.range;
    loadLocalUsage(activeTab, false);
  });
});

ocRefreshBtn?.addEventListener('click', () => {
  if (LOCAL_TAB_META[activeTab]) loadLocalUsage(activeTab, true);
});

loadOverview(false);
