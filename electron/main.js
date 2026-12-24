import electron from 'electron';
const { app, BrowserWindow, ipcMain, shell } = electron;
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#090b10',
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

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window-maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window-maximized', false);
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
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
