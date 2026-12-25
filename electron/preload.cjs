const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  fetchQuota: (args) => ipcRenderer.invoke('fetch-quota', args),
  fetchOpenCodeUsage: (range) => ipcRenderer.invoke('fetch-opencode-usage', range),
  fetchClaudeUsage: (range) => ipcRenderer.invoke('fetch-claude-usage', range),
  fetchCodexUsage: (range) => ipcRenderer.invoke('fetch-codex-usage', range),
  switchAccount: (email) => ipcRenderer.invoke('switch-account', email),
  removeAccount: (email) => ipcRenderer.invoke('remove-account', email),
  refreshSingleAccount: (email) => ipcRenderer.invoke('refresh-single-account', email),
  addAccount: () => ipcRenderer.invoke('add-account'),
  cancelAddAccount: () => ipcRenderer.send('cancel-add-account'),
  onLoginProgress: (cb) => ipcRenderer.on('login-progress', (_e, payload) => cb(payload)),
  onTrayRefresh: (cb) => ipcRenderer.on('tray-refresh', () => cb()),
  notify: (title, body) => ipcRenderer.send('notify', { title, body }),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  onMaximized: (cb) => ipcRenderer.on('window-maximized', (_e, val) => cb(val))
});
