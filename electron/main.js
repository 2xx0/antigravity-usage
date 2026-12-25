import electron from 'electron';
const { app, BrowserWindow, ipcMain, shell, Tray, Menu, Notification, nativeImage } = electron;
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
let tray = null;
let isQuitting = false;

function getIconPath() {
  if (app.isPackaged) {
    return path.join(app.getAppPath(), 'images', 'icon.png');
  }
  return path.join(path.dirname(__dirname), 'images', 'icon.png');
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  if (tray) return;
  const iconPath = getIconPath();
  let icon;
  try {
    icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  } catch {
    icon = nativeImage.createEmpty();
  }
  tray = new Tray(icon);
  tray.setToolTip('Antigravity Quota');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Open Dashboard', click: () => showMainWindow() },
    {
      label: 'Refresh All',
      click: () => {
        showMainWindow();
        mainWindow?.webContents.send('tray-refresh');
      }
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (!mainWindow) showMainWindow();
    else if (mainWindow.isVisible()) mainWindow.hide();
    else showMainWindow();
  });
}

function createWindow() {
  const iconPath = getIconPath();
  mainWindow = new BrowserWindow({
    width: 1260,
    height: 850,
    minWidth: 920,
    minHeight: 640,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#090b10',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window-maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window-maximized', false);
  });
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.2xx0.antigravity-usage');
  }
  createWindow();
  createTray();
});
app.on('before-quit', () => { isQuitting = true; });
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) app.quit();
});

ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

function getCliInvocation(cmdArgs) {
  if (app.isPackaged) {
    const unpackedRoot = app.getAppPath().replace(/app\.asar$/, 'app.asar.unpacked');
    const cli = path.join(unpackedRoot, 'dist', 'index.js');
    return {
      command: process.execPath,
      args: [cli, ...cmdArgs],
      options: {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        windowsHide: true,
        cwd: unpackedRoot
      }
    };
  }
  const projectRoot = path.dirname(__dirname);
  const cli = path.join(projectRoot, 'dist', 'index.js');
  return {
    command: 'node',
    args: [cli, ...cmdArgs],
    options: {
      env: process.env,
      windowsHide: true,
      cwd: projectRoot
    }
  };
}

let activeLoginProc = null;

ipcMain.on('open-external', (_event, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    shell.openExternal(url);
  }
});

ipcMain.on('cancel-add-account', () => {
  if (activeLoginProc) {
    try { activeLoginProc.kill(); } catch {}
    activeLoginProc = null;
  }
});

ipcMain.handle('add-account', async (event) => {
  if (activeLoginProc) {
    try { activeLoginProc.kill(); } catch {}
    activeLoginProc = null;
  }

  return new Promise((resolve, reject) => {
    const { command, args: spawnArgs, options } = getCliInvocation(['login']);
    const proc = spawn(command, spawnArgs, options);
    activeLoginProc = proc;

    let stdout = '';
    let stderr = '';
    let email = null;
    let foundUrl = null;
    let settled = false;

    const sendProgress = (msg, url = null) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send('login-progress', { message: msg, url });
      }
    };

    const handleChunk = (text) => {
      const urlMatch = text.match(/https:\/\/accounts\.google\.com\S+/);
      if (urlMatch && urlMatch[0] !== foundUrl) {
        foundUrl = urlMatch[0];
        sendProgress('Browser opened — complete Google sign-in to continue', foundUrl);
      }
      const emailMatch = text.match(/Logged in successfully as ([^\s!]+)/i);
      if (emailMatch) {
        email = emailMatch[1];
      }
    };

    proc.stdout.on('data', d => {
      const text = d.toString();
      stdout += text;
      handleChunk(text);
    });

    proc.stderr.on('data', d => {
      const text = d.toString();
      stderr += text;
      handleChunk(text);
    });

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { proc.kill(); } catch {}
        activeLoginProc = null;
        reject(new Error('Login timed out (3 minutes)'));
      }
    }, 180000);

    proc.on('close', (code, signal) => {
      clearTimeout(timeout);
      activeLoginProc = null;
      if (settled) return;
      settled = true;

      if (signal === 'SIGTERM' || signal === 'SIGKILL') {
        return reject(new Error('CANCELLED'));
      }
      if (code === 0) {
        resolve({ ok: true, email });
      } else {
        const cleanErr = (stderr || stdout).trim().split('\n').pop() || `Login failed (exit code ${code})`;
        reject(new Error(cleanErr));
      }
    });
  });
});

async function readOpenCodeUsage(range = 'all') {
  const dbPath = path.join(os.homedir(), '.local', 'share', 'opencode', 'opencode.db');
  if (!fs.existsSync(dbPath)) {
    return { found: false, dbPath, reason: 'OpenCode database not found on this machine.' };
  }

  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch (e) {
    return { found: false, dbPath, reason: 'SQLite module unavailable in this runtime.' };
  }

  const now = Date.now();
  let sinceMs = 0;
  if (range === 'today') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    sinceMs = start.getTime();
  } else if (range === '7d') {
    sinceMs = now - 7 * 24 * 60 * 60 * 1000;
  } else if (range === '30d') {
    sinceMs = now - 30 * 24 * 60 * 60 * 1000;
  }

  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name);
    const hasV2 = tables.includes('session_message');
    const hasV1 = tables.includes('message');
    if (!hasV2 && !hasV1) {
      return { found: false, dbPath, reason: 'No supported message table found in opencode.db.' };
    }

    const query = hasV2
      ? `SELECT session_id, time_created, data FROM session_message WHERE type = 'assistant' AND time_created >= ? ORDER BY time_created ASC`
      : `SELECT session_id, time_created, data FROM message WHERE json_extract(data, '$.role') = 'assistant' AND time_created >= ? ORDER BY time_created ASC`;

    const rows = db.prepare(query).all(sinceMs);

    const totals = {
      messages: 0,
      sessions: 0,
      cost: 0,
      input: 0,
      output: 0,
      reasoning: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0
    };
    const sessionSet = new Set();
    const modelMap = new Map();
    const providerMap = new Map();
    const dayMap = new Map();

    for (const row of rows) {
      let data;
      try {
        data = JSON.parse(row.data);
      } catch {
        continue;
      }

      const tokens = data.tokens || {};
      const input = Number(tokens.input || 0);
      const output = Number(tokens.output || 0);
      const reasoning = Number(tokens.reasoning || 0);
      const cacheRead = Number(tokens.cache?.read || 0);
      const cacheWrite = Number(tokens.cache?.write || 0);
      const totalTokens = input + output + reasoning + cacheRead + cacheWrite;
      const cost = Number(data.cost || 0);

      const modelID = (typeof data.model === 'object' ? data.model?.id : null) || data.modelID || 'unknown';
      const providerID = (typeof data.model === 'object' ? data.model?.providerID : null) || data.providerID || 'unknown';

      totals.messages += 1;
      totals.cost += cost;
      totals.input += input;
      totals.output += output;
      totals.reasoning += reasoning;
      totals.cacheRead += cacheRead;
      totals.cacheWrite += cacheWrite;
      totals.totalTokens += totalTokens;
      if (row.session_id) sessionSet.add(row.session_id);

      const modelKey = `${providerID}::${modelID}`;
      if (!modelMap.has(modelKey)) {
        modelMap.set(modelKey, {
          id: modelID,
          providerID,
          messages: 0,
          cost: 0,
          input: 0,
          output: 0,
          reasoning: 0,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 0
        });
      }
      const m = modelMap.get(modelKey);
      m.messages += 1;
      m.cost += cost;
      m.input += input;
      m.output += output;
      m.reasoning += reasoning;
      m.cacheRead += cacheRead;
      m.cacheWrite += cacheWrite;
      m.totalTokens += totalTokens;

      if (!providerMap.has(providerID)) {
        providerMap.set(providerID, { providerID, messages: 0, cost: 0, totalTokens: 0 });
      }
      const p = providerMap.get(providerID);
      p.messages += 1;
      p.cost += cost;
      p.totalTokens += totalTokens;

      const d = new Date(Number(row.time_created || 0));
      if (!Number.isNaN(d.getTime())) {
        const key = d.toISOString().slice(0, 10);
        if (!dayMap.has(key)) {
          dayMap.set(key, { date: key, messages: 0, input: 0, output: 0, totalTokens: 0, cost: 0 });
        }
        const day = dayMap.get(key);
        day.messages += 1;
        day.input += input;
        day.output += output;
        day.totalTokens += totalTokens;
        day.cost += cost;
      }
    }

    totals.sessions = sessionSet.size;
    const models = [...modelMap.values()].sort((a, b) => b.totalTokens - a.totalTokens);
    const providers = [...providerMap.values()].sort((a, b) => b.totalTokens - a.totalTokens);
    const recentDays = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-14);

    return { found: true, dbPath, range, totals, models, providers, recentDays };
  } finally {
    db.close();
  }
}

function walkJsonlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJsonlFiles(full));
    else if (entry.name.endsWith('.jsonl')) out.push(full);
  }
  return out;
}

function getRangeSinceMs(range = 'all') {
  const now = Date.now();
  if (range === 'today') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  if (range === '7d') return now - 7 * 24 * 60 * 60 * 1000;
  if (range === '30d') return now - 30 * 24 * 60 * 60 * 1000;
  return 0;
}

function createUsageAggregator() {
  const totals = {
    messages: 0,
    sessions: 0,
    cost: 0,
    input: 0,
    output: 0,
    reasoning: 0,
    cacheRead: 0,
    cacheWrite: 0,
    totalTokens: 0
  };
  const sessionSet = new Set();
  const modelMap = new Map();
  const providerMap = new Map();
  const dayMap = new Map();

  return {
    add({ sessionId, timestampMs, modelID, providerID, input = 0, output = 0, reasoning = 0, cacheRead = 0, cacheWrite = 0, cost = 0, totalOverride = null }) {
      const totalTokens = totalOverride !== null
        ? totalOverride
        : (input + output + reasoning + cacheRead + cacheWrite);
      if (totalTokens <= 0 && cost <= 0) return;

      totals.messages += 1;
      totals.cost += cost;
      totals.input += input;
      totals.output += output;
      totals.reasoning += reasoning;
      totals.cacheRead += cacheRead;
      totals.cacheWrite += cacheWrite;
      totals.totalTokens += totalTokens;
      if (sessionId) sessionSet.add(sessionId);

      const modelKey = `${providerID}::${modelID}`;
      if (!modelMap.has(modelKey)) {
        modelMap.set(modelKey, {
          id: modelID,
          providerID,
          messages: 0,
          cost: 0,
          input: 0,
          output: 0,
          reasoning: 0,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 0
        });
      }
      const m = modelMap.get(modelKey);
      m.messages += 1;
      m.cost += cost;
      m.input += input;
      m.output += output;
      m.reasoning += reasoning;
      m.cacheRead += cacheRead;
      m.cacheWrite += cacheWrite;
      m.totalTokens += totalTokens;

      if (!providerMap.has(providerID)) {
        providerMap.set(providerID, { providerID, messages: 0, cost: 0, totalTokens: 0 });
      }
      const p = providerMap.get(providerID);
      p.messages += 1;
      p.cost += cost;
      p.totalTokens += totalTokens;

      const d = new Date(Number(timestampMs || 0));
      if (!Number.isNaN(d.getTime())) {
        const key = d.toISOString().slice(0, 10);
        if (!dayMap.has(key)) {
          dayMap.set(key, { date: key, messages: 0, input: 0, output: 0, totalTokens: 0, cost: 0 });
        }
        const day = dayMap.get(key);
        day.messages += 1;
        day.input += input;
        day.output += output;
        day.totalTokens += totalTokens;
        day.cost += cost;
      }
    },
    finish(extra) {
      totals.sessions = sessionSet.size;
      return {
        found: true,
        ...extra,
        totals,
        models: [...modelMap.values()].sort((a, b) => b.totalTokens - a.totalTokens),
        providers: [...providerMap.values()].sort((a, b) => b.totalTokens - a.totalTokens),
        recentDays: [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-14)
      };
    }
  };
}

function readClaudeUsage(range = 'all') {
  const candidates = [
    path.join(os.homedir(), '.claude', 'projects'),
    path.join(os.homedir(), '.config', 'claude', 'projects')
  ];
  const rootDir = candidates.find(d => fs.existsSync(d));
  if (!rootDir) {
    return { found: false, sourcePath: candidates[0], reason: 'Claude Code logs directory not found on this machine.' };
  }

  const sinceMs = getRangeSinceMs(range);
  const files = walkJsonlFiles(rootDir);
  const deduped = new Map();

  for (const file of files) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const fallbackSession = path.basename(file, '.jsonl');
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || !line.includes('"usage"')) continue;
      let obj;
      try { obj = JSON.parse(line); } catch { continue; }
      const usage = obj.message?.usage;
      const model = obj.message?.model;
      if (!usage || !model || model === '<synthetic>') continue;
      const ts = obj.timestamp ? Date.parse(obj.timestamp) : 0;
      if (sinceMs > 0 && (!ts || ts < sinceMs)) continue;

      const msgId = obj.message?.id || obj.uuid || `${file}:${i}`;
      const input = Number(usage.input_tokens || 0);
      const output = Number(usage.output_tokens || 0);
      const reasoning = Number(usage.output_tokens_details?.thinking_tokens || 0);
      const cacheRead = Number(usage.cache_read_input_tokens || 0);
      const cacheWrite = Number(usage.cache_creation_input_tokens || 0);
      const score = input + output + reasoning + cacheRead + cacheWrite;

      const prev = deduped.get(msgId);
      if (!prev || score >= prev.score) {
        deduped.set(msgId, {
          score,
          sessionId: obj.sessionId || fallbackSession,
          timestampMs: ts,
          modelID: model,
          providerID: 'anthropic',
          input,
          output,
          reasoning,
          cacheRead,
          cacheWrite,
          cost: Number(obj.costUSD || 0)
        });
      }
    }
  }

  const agg = createUsageAggregator();
  for (const entry of deduped.values()) agg.add(entry);
  return agg.finish({ sourcePath: rootDir, range });
}

function readCodexUsage(range = 'all') {
  const dirs = [
    path.join(os.homedir(), '.codex', 'sessions'),
    path.join(os.homedir(), '.codex', 'archived_sessions')
  ].filter(d => fs.existsSync(d));

  if (!dirs.length) {
    return {
      found: false,
      sourcePath: path.join(os.homedir(), '.codex', 'sessions'),
      reason: 'Codex sessions directory not found on this machine.'
    };
  }

  const sinceMs = getRangeSinceMs(range);
  const agg = createUsageAggregator();

  for (const dir of dirs) {
    const files = walkJsonlFiles(dir);
    for (const file of files) {
      let text;
      try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
      const sessionId = path.basename(file, '.jsonl');
      let currentModel = 'codex';
      let lastTotalSig = '';

      for (const line of text.split(/\r?\n/)) {
        if (!line) continue;
        if (!line.includes('"turn_context"') && !line.includes('"token_count"')) continue;
        let obj;
        try { obj = JSON.parse(line); } catch { continue; }

        if (obj.type === 'turn_context' && obj.payload?.model) {
          currentModel = String(obj.payload.model);
          continue;
        }

        if (obj.type === 'event_msg' && obj.payload?.type === 'token_count' && obj.payload?.info) {
          const info = obj.payload.info;
          const total = info.total_token_usage;
          const last = info.last_token_usage;
          if (!last) continue;

          if (total) {
            const sig = `${total.input_tokens}:${total.output_tokens}:${total.reasoning_output_tokens || 0}:${total.cached_input_tokens || 0}:${total.total_tokens || 0}`;
            if (sig === lastTotalSig) continue;
            lastTotalSig = sig;
          }

          const ts = obj.timestamp ? Date.parse(obj.timestamp) : 0;
          if (sinceMs > 0 && (!ts || ts < sinceMs)) continue;

          agg.add({
            sessionId,
            timestampMs: ts,
            modelID: currentModel,
            providerID: 'openai',
            input: Number(last.input_tokens || 0),
            output: Number(last.output_tokens || 0),
            reasoning: Number(last.reasoning_output_tokens || 0),
            cacheRead: Number(last.cached_input_tokens || 0),
            cacheWrite: Number(last.cache_write_input_tokens || 0),
            cost: 0
          });
        }
      }
    }
  }

  return agg.finish({ sourcePath: dirs[0], range });
}

ipcMain.handle('fetch-opencode-usage', async (_event, range) => {
  return readOpenCodeUsage(range || 'all');
});

ipcMain.handle('fetch-claude-usage', async (_event, range) => {
  return readClaudeUsage(range || 'all');
});

ipcMain.handle('fetch-codex-usage', async (_event, range) => {
  return readCodexUsage(range || 'all');
});

function runCliSimple(cmdArgs, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const { command, args: spawnArgs, options } = getCliInvocation(cmdArgs);
    const proc = spawn(command, spawnArgs, options);
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', d => { stdout += d.toString(); });
    proc.stderr.on('data', d => { stderr += d.toString(); });
    const timeout = setTimeout(() => {
      try { proc.kill(); } catch {}
      reject(new Error(`CLI request timed out (${Math.round(timeoutMs / 1000)}s)`));
    }, timeoutMs);
    proc.on('close', code => {
      clearTimeout(timeout);
      if (code === 0) resolve(stdout);
      else reject(new Error((stderr || stdout).trim() || `CLI exited with code ${code}`));
    });
  });
}

ipcMain.handle('switch-account', async (_event, email) => {
  if (!email) throw new Error('Account email is required');
  await runCliSimple(['accounts', 'switch', email]);
  return { ok: true, email };
});

ipcMain.handle('remove-account', async (_event, email) => {
  if (!email) throw new Error('Account email is required');
  await runCliSimple(['accounts', 'remove', email, '--force']);
  return { ok: true, email };
});

ipcMain.handle('refresh-single-account', async (_event, email) => {
  if (!email) throw new Error('Account email is required');
  const stdout = await runCliSimple(['quota', '-a', email, '--refresh', '--json'], 20000);
  const jsonMatch = stdout.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No valid JSON found for account refresh');
  return JSON.parse(jsonMatch[0]);
});

ipcMain.on('notify', (_event, payload) => {
  if (!Notification.isSupported()) return;
  const title = payload?.title || 'Antigravity Quota';
  const body = payload?.body || '';
  if (!body) return;
  const n = new Notification({ title, body, silent: false });
  n.on('click', () => showMainWindow());
  n.show();
});

ipcMain.handle('fetch-quota', async (_event, args) => {
  return new Promise((resolve, reject) => {
    const cmdArgs = ['quota', ...(args || []), '--json'];
    const { command, args: spawnArgs, options } = getCliInvocation(cmdArgs);

    const proc = spawn(command, spawnArgs, options);

    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', d => { stdout += d.toString(); });
    proc.stderr.on('data', d => { stderr += d.toString(); });

    const timeout = setTimeout(() => {
      proc.kill();
      reject(new Error('CLI request timed out (15s)'));
    }, 15000);

    proc.on('close', code => {
      clearTimeout(timeout);
      if (code !== 0 && !stdout.trim()) {
        return reject(new Error(stderr || `CLI exited with code ${code}`));
      }
      try {
        const jsonMatch = stdout.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
        if (!jsonMatch) {
          return reject(new Error('No valid JSON found in CLI output'));
        }
        resolve(JSON.parse(jsonMatch[0]));
      } catch (e) {
        reject(new Error('Failed to parse JSON: ' + e.message));
      }
    });
  });
});
