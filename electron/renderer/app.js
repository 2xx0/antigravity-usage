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
    `;

    card.querySelector('.copy-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      navigator.clipboard?.writeText(acc.email);
      showToast(`Copied: ${acc.email}`);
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

async function load(refresh = false) {
  setBusy(true, refresh ? 'Refreshing quotas from Google...' : 'Loading accounts...');
  if (!allData.length) renderSkeleton();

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
    updateKPIs(allData);
    render(getFilteredSortedData());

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
    content.innerHTML = `<div class="error-msg">Error: ${e.message}</div>`;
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

load(false);
