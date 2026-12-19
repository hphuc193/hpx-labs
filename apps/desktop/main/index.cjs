const { app, BrowserWindow, Menu, ipcMain, dialog, shell, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

let mainWindow = null;
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// Ensure Windows Taskbar uses custom App User Model ID
if (process.platform === 'win32') {
  app.setAppUserModelId('com.hpxlabs.desktop');
}

// App Data and history persistence
const appDataPath = path.join(app.getPath('userData'), 'history.json');
const settingsPath = path.join(app.getPath('userData'), 'settings.json');
const secretsPath = path.join(app.getPath('userData'), 'secrets.json');

function loadJson(p, fallback) {
  try {
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8'));
    }
  } catch (e) {}
  return fallback;
}

function saveJson(p, data) {
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {}
}

let taskHistory = loadJson(appDataPath, []);
let appSettings = loadJson(settingsPath, {
  theme: 'system',
  language: 'vi',
  defaultOutputDir: app.getPath('downloads'),
  maxParallelTasks: 3,
  overwriteAction: 'rename'
});

function createWindow() {
  const iconPath = fs.existsSync(path.join(__dirname, '../../../icon.ico'))
    ? path.join(__dirname, '../../../icon.ico')
    : fs.existsSync(path.join(__dirname, '../../renderer/public/icon.ico'))
    ? path.join(__dirname, '../../renderer/public/icon.ico')
    : path.join(__dirname, '../../renderer/public/icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    frame: true,
    backgroundColor: '#0F172A',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    },
    title: 'HPX labs'
  });

  // Restrict external links to HTTPS in OS default browser and prevent arbitrary navigation
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') {
        shell.openExternal(url);
      }
    } catch (e) {}
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsed = new URL(navigationUrl);
      const isLocalDev = isDev && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
      const isLocalFile = parsed.protocol === 'file:';
      if (!isLocalDev && !isLocalFile) {
        event.preventDefault();
      }
    } catch (e) {
      event.preventDefault();
    }
  });

  const logFile = path.join(app.getPath('userData'), 'renderer.log');
  mainWindow.webContents.on('console-message', (event, ...args) => {
    let logLine = '';
    if (typeof args[0] === 'object' && args[0] !== null && args[0].message) {
      logLine = `[RENDERER ${args[0].level}] ${args[0].message} (${args[0].sourceId}:${args[0].lineNumber})\n`;
    } else {
      logLine = `[RENDERER ${args[0]}] ${args[1]} (${args[3]}:${args[2]})\n`;
    }
    try {
      fs.appendFileSync(logFile, logLine);
    } catch (e) {}
  });

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    const failLine = `[DID FAIL LOAD] ${errorCode}: ${errorDescription} at ${validatedURL}\n`;
    try {
      fs.appendFileSync(logFile, failLine);
    } catch (e) {}
  });

  mainWindow.webContents.on('render-process-gone', (event, details) => {
    const crashLine = `[RENDER CRASH] ${JSON.stringify(details)}\n`;
    try {
      fs.appendFileSync(logFile, crashLine);
    } catch (e) {}
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const indexPath = path.join(__dirname, '../../../dist/index.html');
    if (fs.existsSync(indexPath)) {
      mainWindow.loadFile(indexPath);
    } else {
      mainWindow.loadURL('http://localhost:5173');
    }
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handler: File Picker
ipcMain.handle('file:pick', async (event, options) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: options?.title || 'Chọn tệp tin',
    properties: options?.properties || ['openFile', 'multiSelections'],
    filters: options?.filters || []
  });
  return result;
});

// IPC Handler: Open Folder / Reveal in File Explorer
ipcMain.handle('file:reveal', async (event, filePath) => {
  if (fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
    return true;
  }
  return false;
});

// IPC Handler: Execute Task via Python Worker
ipcMain.handle('task:execute', async (event, payload) => {
  const { action, params } = payload;
  const taskId = 'task_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  
  const startTime = Date.now();

  const sanitizeForHistory = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    const res = Array.isArray(obj) ? [] : {};
    for (const [k, v] of Object.entries(obj)) {
      if (/(api[_-]?key|password|token|secret)/i.test(k)) {
        res[k] = v ? '***REDACTED***' : '';
      } else if (typeof v === 'string' && v.length > 500) {
        if (v.startsWith('data:image')) {
          res[k] = `[Base64 Image: ${(v.length / 1024).toFixed(1)} KB]`;
        } else {
          res[k] = v.substring(0, 80) + `... [${(v.length / 1024).toFixed(1)} KB]`;
        }
      } else if (v && typeof v === 'object') {
        res[k] = sanitizeForHistory(v);
      } else {
        res[k] = v;
      }
    }
    return res;
  };

  const taskRecord = {
    id: taskId,
    action,
    params: sanitizeForHistory(params),
    status: 'running',
    startTime
  };

  return new Promise((resolve) => {
    const reqJson = JSON.stringify({ id: taskId, action, params });

    // Resolve bundled binaries (PyInstaller worker & bundled FFmpeg) when packaged
    const bundledWorkerExe = app.isPackaged
      ? path.join(process.resourcesPath, 'worker', 'worker.exe')
      : path.resolve(__dirname, '../../../build/worker/worker.exe');
    const bundledBinDir = app.isPackaged
      ? path.join(process.resourcesPath, 'bin')
      : path.resolve(__dirname, '../../../build/bin');
    const pythonScript = path.resolve(__dirname, '../../../services/python_worker/worker.py');

    const useBundledWorker = app.isPackaged && fs.existsSync(bundledWorkerExe);
    const execCmd = useBundledWorker ? bundledWorkerExe : 'python';
    const execArgs = useBundledWorker ? ['--stdin'] : [pythonScript, '--stdin'];

    const extraPath = fs.existsSync(bundledBinDir) ? `${bundledBinDir}${path.delimiter}` : '';
    const proc = spawn(execCmd, execArgs, {
      windowsHide: true,
      env: {
        ...process.env,
        PATH: `${extraPath}${process.env.PATH || ''}`,
        HPX_BIN_DIR: fs.existsSync(bundledBinDir) ? bundledBinDir : (process.env.HPX_BIN_DIR || ''),
        PYTHONUTF8: '1',
        PYTHONIOENCODING: 'utf-8'
      }
    });

    try {
      proc.stdin.write(reqJson + '\n', 'utf-8');
      proc.stdin.end();
    } catch (e) {}

    let stdout = '';
    let stderr = '';
    let lineBuffer = '';

    proc.stdout.setEncoding('utf-8');
    proc.stderr.setEncoding('utf-8');

    proc.stdout.on('data', (d) => {
      stdout += d;
      lineBuffer += d;
      const lines = lineBuffer.split('\n');
      lineBuffer = lines.pop(); // keep last incomplete line
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('PROGRESS:')) {
          try {
            const prog = JSON.parse(trimmed.substring(9));
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('task:progress', {
                taskId,
                action,
                progress: prog.progress,
                message: prog.message
              });
            }
          } catch (e) {}
        }
      }
    });
    proc.stderr.on('data', (d) => { stderr += d; });

    proc.on('close', (code) => {
      taskRecord.endTime = Date.now();
      taskRecord.durationMs = taskRecord.endTime - startTime;

      if (code !== 0) {
        taskRecord.status = 'failed';
        taskRecord.error = stderr || `Lỗi thực thi (Code ${code})`;
        taskHistory.unshift(taskRecord);
        saveJson(appDataPath, taskHistory.slice(0, 300));
        return resolve({ success: false, error: taskRecord.error, id: taskId });
      }

      try {
        const lines = stdout.trim().split('\n').filter(l => !l.trim().startsWith('PROGRESS:'));
        const lastLine = lines[lines.length - 1];
        const res = JSON.parse(lastLine);

        taskRecord.status = res.success ? 'succeeded' : 'failed';
        if (!res.success) taskRecord.error = res.error;
        if (res.data?.output_path) taskRecord.outputFiles = [res.data.output_path];

        taskHistory.unshift(taskRecord);
        saveJson(appDataPath, taskHistory.slice(0, 300));
        resolve(res);
      } catch (e) {
        taskRecord.status = 'failed';
        taskRecord.error = `Lỗi JSON: ${e.message}. Raw: ${stdout}`;
        taskHistory.unshift(taskRecord);
        saveJson(appDataPath, taskHistory.slice(0, 300));
        resolve({ success: false, error: taskRecord.error, id: taskId });
      }
    });

    proc.on('error', (err) => {
      taskRecord.status = 'failed';
      taskRecord.error = err.message;
      taskHistory.unshift(taskRecord);
      saveJson(appDataPath, taskHistory.slice(0, 300));
      resolve({ success: false, error: err.message, id: taskId });
    });
  });
});

// IPC Handler: History & Settings
ipcMain.handle('task:get_history', () => taskHistory);
ipcMain.handle('task:clear_history', () => {
  taskHistory = [];
  saveJson(appDataPath, []);
  return true;
});

ipcMain.handle('settings:get', () => appSettings);
ipcMain.handle('settings:save', (event, newSettings) => {
  appSettings = { ...appSettings, ...newSettings };
  saveJson(settingsPath, appSettings);
  return appSettings;
});

// IPC Handler: Native Batch Rename Preview & Execute
ipcMain.handle('batch:rename_preview', async (event, { filePaths, rule }) => {
  const generatedNames = new Set();
  const previews = filePaths.map((fp, index) => {
    const dir = path.dirname(fp);
    const ext = path.extname(fp);
    let base = path.basename(fp, ext);

    if (rule.mode === 'replace' && rule.findText) {
      if (rule.isRegex) {
        try {
          const reg = new RegExp(rule.findText, rule.matchCase ? 'g' : 'gi');
          base = base.replace(reg, rule.replaceText || '');
        } catch (e) {}
      } else {
        base = base.split(rule.findText).join(rule.replaceText || '');
      }
    } else if (rule.mode === 'numbering') {
      const start = rule.numberStart ?? 1;
      const step = rule.numberStep ?? 1;
      const pad = rule.numberPadding ?? 3;
      const numStr = String(start + index * step).padStart(pad, '0');
      base = `${rule.prefix || ''}${numStr}${rule.suffix || ''}`;
    } else if (rule.mode === 'pattern') {
      base = `${rule.prefix || ''}${base}${rule.suffix || ''}`;
    } else if (rule.mode === 'case') {
      if (rule.caseType === 'lowercase') base = base.toLowerCase();
      else if (rule.caseType === 'uppercase') base = base.toUpperCase();
      else if (rule.caseType === 'titlecase') {
        base = base.replace(/\w\S*/g, (t) => t.charAt(0).toUpperCase() + t.substr(1).toLowerCase());
      }
    }

    const targetExt = rule.newExtension ? (rule.newExtension.startsWith('.') ? rule.newExtension : '.' + rule.newExtension) : ext;
    const finalNewName = base + targetExt;
    const newPath = path.join(dir, finalNewName);

    let conflict;
    if (generatedNames.has(newPath.toLowerCase())) {
      conflict = 'Trùng tên trong hàng đợi';
    } else if (newPath.toLowerCase() !== fp.toLowerCase() && fs.existsSync(newPath)) {
      conflict = 'Tệp đã tồn tại';
    }
    generatedNames.add(newPath.toLowerCase());

    return {
      originalPath: fp,
      originalName: path.basename(fp),
      newName: finalNewName,
      newPath,
      isChanged: finalNewName !== path.basename(fp),
      conflict
    };
  });

  return previews;
});

ipcMain.handle('batch:rename_execute', async (event, previews) => {
  let succeeded = 0;
  let failed = 0;
  const errors = [];

  for (const item of previews) {
    if (!item.isChanged) continue;
    if (item.conflict) {
      failed++;
      errors.push(`Bỏ qua ${item.originalName}: ${item.conflict}`);
      continue;
    }
    try {
      fs.renameSync(item.originalPath, item.newPath);
      succeeded++;
    } catch (e) {
      failed++;
      errors.push(`Lỗi đổi tên ${item.originalName}: ${e.message}`);
    }
  }

  return { succeeded, failed, errors };
});

// IPC Handler: Encrypted Secret Storage (OS Keyring / DPAPI via safeStorage)
ipcMain.handle('secrets:get', (event, key) => {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9_.-]+$/.test(key)) return '';
  try {
    const store = loadJson(secretsPath, {});
    const entry = store[key];
    if (!entry) return '';
    if (entry.encrypted && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(entry.data, 'base64'));
    }
    return typeof entry.data === 'string' ? entry.data : '';
  } catch (e) {
    return '';
  }
});

ipcMain.handle('secrets:set', (event, { key, value }) => {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9_.-]+$/.test(key)) return false;
  try {
    const store = loadJson(secretsPath, {});
    if (!value || typeof value !== 'string') {
      delete store[key];
    } else if (safeStorage.isEncryptionAvailable()) {
      const cipher = safeStorage.encryptString(value);
      store[key] = { encrypted: true, data: cipher.toString('base64') };
    } else {
      store[key] = { encrypted: false, data: value };
    }
    saveJson(secretsPath, store);
    return true;
  } catch (e) {
    return false;
  }
});

ipcMain.handle('secrets:delete', (event, key) => {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9_.-]+$/.test(key)) return false;
  try {
    const store = loadJson(secretsPath, {});
    delete store[key];
    saveJson(secretsPath, store);
    return true;
  } catch (e) {
    return false;
  }
});

// IPC Handler: Standard Runtime Paths
ipcMain.handle('app:get_paths', () => ({
  downloads: app.getPath('downloads'),
  defaultOutputDir: appSettings.defaultOutputDir || app.getPath('downloads'),
  temp: os.tmpdir(),
  userData: app.getPath('userData')
}));

// IPC Handler: Developer utilities (JWT, diff, etc.)
ipcMain.handle('dev:jwt_decode', (event, token) => {
  if (typeof token !== 'string') return { success: false, error: 'JWT không hợp lệ' };
  try {
    const parts = token.trim().split('.');
    if (parts.length < 2) return { success: false, error: 'JWT không hợp lệ' };
    const b64Decode = (str) => {
      let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      return Buffer.from(b64, 'base64').toString('utf-8');
    };
    return {
      success: true,
      header: JSON.parse(b64Decode(parts[0])),
      payload: JSON.parse(b64Decode(parts[1])),
      warning: 'LƯU Ý: Thao tác này chỉ giải mã cục bộ và KHÔNG xác thực tính hợp lệ của chữ ký.'
    };
  } catch (e) {
    return { success: false, error: e.message };
  }
});
