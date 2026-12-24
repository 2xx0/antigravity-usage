const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  fetchQuota: (args) => ipcRenderer.invoke('fetch-quota', args),
  addAccount: () => ipcRenderer.invoke('add-account'),
  cancelAddAccount: () => ipcRenderer.send('cancel-add-account'),
  onLoginProgress: (cb) => ipcRenderer.on('login-progress', (_e, payload) => cb(payload)),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  onMaximized: (cb) => ipcRenderer.on('window-maximized', (_e, val) => cb(val))
});
