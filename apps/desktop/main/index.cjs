const {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  dialog,
  shell,
  safeStorage,
  Notification,
  screen
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { WorkerPool } = require('./workerPool.cjs');
const { setupUpdater } = require('./updater.cjs');
const { createNotch } = require('./notch.cjs');

// app.getVersion() returns Electron's own version when running from source
const APP_VERSION = require('../../../package.json').version;

let mainWindow = null;
let notch = null;
let pendingScreen = '';
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// Ensure Windows Taskbar uses custom App User Model ID (required for notifications too)
if (process.platform === 'win32') {
  // Running from source needs its own id: Electron then adds an "Electron" shortcut carrying that id to the
  // Start menu, and with a shared id the taskbar would show the Electron icon for the installed app too.
  app.setAppUserModelId(app.isPackaged ? 'com.hpxlabs.desktop' : 'com.hpxlabs.desktop.dev');
}

// ---------------------------------------------------------------------------
// Single instance: a second launch (e.g. "Open with HPX labs") forwards its files
// ---------------------------------------------------------------------------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

function extractFileArgs(argv) {
  const args = app.isPackaged ? argv.slice(1) : argv.slice(2);
  return args.filter((a) => {
    if (!a || a.startsWith('-') || path.resolve(a) === __filename) return false;
    try {
      return path.isAbsolute(a) && fs.statSync(a).isFile();
    } catch (e) {
      return false;
    }
  });
}

let pendingOpenFiles = extractFileArgs(process.argv);

app.on('second-instance', (event, argv) => {
  openMain({ files: extractFileArgs(argv) });
});

/** Show the main window (creating it again if only the notch is running) and pass files or a screen to it. */
function openMain({ files, screen: target } = {}) {
  if (!app.isReady()) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    if (target) mainWindow.webContents.send('app:navigate', target);
    if (files?.length) mainWindow.webContents.send('app:open-files', files);
  } else {
    if (files?.length) pendingOpenFiles = files;
    pendingScreen = target || '';
    createWindow();
  }
}

// ---------------------------------------------------------------------------
// Persistence helpers
// ---------------------------------------------------------------------------
const userData = app.getPath('userData');
const historyPath = path.join(userData, 'history.json');
const settingsPath = path.join(userData, 'settings.json');
const secretsPath = path.join(userData, 'secrets.json');
const windowStatePath = path.join(userData, 'window-state.json');
const logFile = path.join(userData, 'renderer.log');
const HISTORY_LIMIT = 500;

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
    const tmp = `${p}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, p); // atomic replace: không làm hỏng tệp khi tắt máy đột ngột
  } catch (e) {}
}

let taskHistory = loadJson(historyPath, []);
if (!Array.isArray(taskHistory)) taskHistory = [];
// Tác vụ "running" còn sót lại từ lần chạy trước (ứng dụng bị tắt giữa chừng)
taskHistory = taskHistory.map((t) =>
  t && t.status === 'running' ? { ...t, status: 'failed', error: 'Ứng dụng đã đóng khi tác vụ đang chạy.' } : t
);

const defaultSettings = {
  theme: 'system',
  language: 'vi',
  defaultOutputDir: app.getPath('downloads'),
  maxParallelTasks: Math.max(1, Math.min(4, Math.floor((os.cpus()?.length || 4) / 2))),
  overwriteAction: 'rename',
  autoOpenFolder: true,
  notifyOnComplete: true,
  autoUpdate: true
};
let appSettings = { ...defaultSettings, ...loadJson(settingsPath, {}) };

let historySaveTimer = null;
function scheduleHistorySave() {
  clearTimeout(historySaveTimer);
  historySaveTimer = setTimeout(() => saveJson(historyPath, taskHistory.slice(0, HISTORY_LIMIT)), 400);
}

// Rotate renderer log if it grew too large
try {
  if (fs.existsSync(logFile) && fs.statSync(logFile).size > 5 * 1024 * 1024) {
    fs.renameSync(logFile, `${logFile}.old`);
  }
} catch (e) {}

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------
function loadWindowState() {
  const st = loadJson(windowStatePath, null);
  if (!st || typeof st.width !== 'number') return null;
  const visible = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return st.x >= a.x - 50 && st.y >= a.y - 50 && st.x < a.x + a.width && st.y < a.y + a.height;
  });
  return visible ? st : { width: st.width, height: st.height, isMaximized: st.isMaximized };
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const b = mainWindow.getNormalBounds();
  saveJson(windowStatePath, { ...b, isMaximized: mainWindow.isMaximized() });
}

const iconPath = fs.existsSync(path.join(__dirname, '../../../icon.ico'))
  ? path.join(__dirname, '../../../icon.ico')
  : fs.existsSync(path.join(__dirname, '../../renderer/public/icon.ico'))
  ? path.join(__dirname, '../../renderer/public/icon.ico')
  : path.join(__dirname, '../../renderer/public/icon.png');

/** Extra pages (the notch) come from the same place as the main one. */
function loadPage(win, page) {
  const file = path.join(__dirname, '../../../dist', page);
  if (isDev && process.env.VITE_DEV_SERVER_URL) win.loadURL(new URL(page, process.env.VITE_DEV_SERVER_URL).href);
  else if (fs.existsSync(file) || app.isPackaged) win.loadFile(file);
  else win.loadURL(`http://localhost:5173/${page}`);
}

function createWindow() {
  const state = loadWindowState();
  mainWindow = new BrowserWindow({
    width: state?.width || 1320,
    height: state?.height || 860,
    x: state?.x,
    y: state?.y,
    minWidth: 1024,
    minHeight: 680,
    frame: true,
    show: false,
    backgroundColor: appSettings.theme === 'light' ? '#ffffff' : '#0d0e0f',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    },
    title: 'HPX labs'
  });

  // An id no shortcut uses, so the taskbar takes the window icon when running from source
  if (process.platform === 'win32' && !app.isPackaged) mainWindow.setAppDetails({ appId: 'com.hpxlabs.desktop.dev.window' });
  if (state?.isMaximized) mainWindow.maximize();
  mainWindow.once('ready-to-show', () => mainWindow && mainWindow.show());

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
    try {
      fs.appendFileSync(logFile, `[DID FAIL LOAD] ${errorCode}: ${errorDescription} at ${validatedURL}\n`);
    } catch (e) {}
  });

  mainWindow.webContents.on('render-process-gone', (event, details) => {
    try {
      fs.appendFileSync(logFile, `[RENDER CRASH] ${JSON.stringify(details)}\n`);
    } catch (e) {}
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const indexPath = path.join(__dirname, '../../../dist/index.html');
    if (fs.existsSync(indexPath)) {
      mainWindow.loadFile(indexPath);
    } else if (!app.isPackaged) {
      // Running from source without a build: fall back to the Vite dev server
      mainWindow.loadURL('http://localhost:5173');
    } else {
      // A packaged build without its renderer is broken: say so instead of showing a blank window
      try {
        fs.appendFileSync(logFile, `[FATAL] Renderer bundle missing at ${indexPath}\n`);
      } catch (e) {}
      const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>HPX labs</title>
<style>body{font-family:Segoe UI,sans-serif;background:#0b0b10;color:#eee;display:grid;place-items:center;height:100vh;margin:0}
main{max-width:520px;padding:32px;border:1px solid #333;border-radius:16px;background:#121218}h1{font-size:20px;margin:0 0 12px}
p{color:#aaa;line-height:1.6;font-size:14px}code{background:#222;padding:2px 6px;border-radius:6px}</style></head>
<body><main><h1>Bản cài đặt bị thiếu giao diện</h1>
<p>Không tìm thấy tệp giao diện của ứng dụng (<code>dist/index.html</code>). Bản cài này được đóng gói lỗi.</p>
<p>Hãy tải bản mới nhất tại <code>github.com/hphuc193/hpx-labs/releases</code> và cài lại.</p></main></body></html>`;
      mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    }
  }

  mainWindow.on('close', () => {
    saveWindowState();
    if (!quitting && notch?.enabled() && !appSettings.notch?.trayHintShown) {
      saveNotch({ trayHintShown: true });
      const vi = appSettings.language !== 'en';
      if (Notification.isSupported())
        new Notification({
          title: vi ? 'HPX labs vẫn chạy cho vùng tai thỏ' : 'HPX labs keeps running for the notch',
          body: vi ? 'Muốn thoát hẳn: nhấp phải biểu tượng HPX ở khay hệ thống, chọn Thoát.' : 'To quit, right-click the HPX icon in the system tray.'
        }).show();
    }
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

if (gotLock) {
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    notch = createNotch({
      getSettings: () => appSettings,
      saveNotch,
      openMain,
      hasMain: () => !!mainWindow && !mainWindow.isDestroyed(),
      preload: path.join(__dirname, '../preload/index.cjs'),
      load: loadPage,
      icon: iconPath,
      userData,
      log: (line) => {
        try {
          fs.appendFileSync(logFile, `${line}\n`);
        } catch (e) {}
      }
    });
    // Started with Windows: only the notch, the main window opens on demand
    if (!(process.argv.includes('--notch') && notch.enabled())) createWindow();
    notch.apply();
    setupUpdater({
      version: APP_VERSION,
      send,
      getSettings: () => appSettings,
      log: (line) => {
        try {
          fs.appendFileSync(logFile, `${line}\n`);
        } catch (e) {}
      },
      confirmRestart
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

let quitting = false;
app.on('before-quit', () => {
  quitting = true;
  notch?.dispose();
  clearTimeout(historySaveTimer);
  saveJson(historyPath, taskHistory.slice(0, HISTORY_LIMIT));
  workerPool.dispose();
});

/** Restarting for an update stops running work: ask first. */
async function confirmRestart() {
  const busy = activeSnapshot().filter((t) => !t.silent).length;
  if (!busy || !mainWindow) return true;
  const vi = appSettings.language !== 'en';
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    title: vi ? 'Đang có tác vụ chạy' : 'Tasks are running',
    message: vi ? `${busy} tác vụ đang chạy sẽ bị dừng nếu khởi động lại bây giờ.` : `Restarting now stops ${busy} running task(s).`,
    detail: vi ? 'Bản cập nhật vẫn được giữ lại, bạn có thể khởi động lại sau.' : 'The update stays ready, you can restart later.',
    buttons: vi ? ['Để sau', 'Dừng và cập nhật'] : ['Later', 'Stop and update'],
    defaultId: 0,
    cancelId: 0,
    noLink: true
  });
  return response === 1;
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
  notch?.broadcast(channel, payload);
}

// ---------------------------------------------------------------------------
// Python worker pool & task orchestration
// ---------------------------------------------------------------------------
function resolveWorkerCommand() {
  const bundledWorkerExe = app.isPackaged
    ? path.join(process.resourcesPath, 'worker', 'worker.exe')
    : path.resolve(__dirname, '../../../build/worker/worker.exe');
  const bundledBinDir = app.isPackaged
    ? path.join(process.resourcesPath, 'bin')
    : path.resolve(__dirname, '../../../build/bin');
  const pythonScript = path.resolve(__dirname, '../../../services/python_worker/worker.py');

  const useBundledWorker = app.isPackaged && fs.existsSync(bundledWorkerExe);
  const hasBin = fs.existsSync(bundledBinDir);
  return {
    cmd: useBundledWorker ? bundledWorkerExe : process.env.HPX_PYTHON || 'python',
    args: useBundledWorker ? ['--serve'] : [pythonScript, '--serve'],
    env: {
      ...process.env,
      PATH: `${hasBin ? bundledBinDir + path.delimiter : ''}${process.env.PATH || ''}`,
      HPX_BIN_DIR: hasBin ? bundledBinDir : process.env.HPX_BIN_DIR || '',
      PYTHONUTF8: '1',
      PYTHONIOENCODING: 'utf-8',
      PYTHONUNBUFFERED: '1'
    }
  };
}

const workerPool = new WorkerPool({
  resolveCommand: resolveWorkerCommand,
  getMaxParallel: () => appSettings.maxParallelTasks || 2
});

/** Active (queued/running) tasks shown in the renderer Task Center */
const activeTasks = new Map();

function activeSnapshot() {
  return Array.from(activeTasks.values()).sort((a, b) => a.startTime - b.startTime);
}

function updateTaskbarProgress() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const list = activeSnapshot().filter((t) => !t.silent);
  if (list.length === 0) {
    mainWindow.setProgressBar(-1);
    return;
  }
  const running = list.filter((t) => t.status === 'running');
  const avg = running.length ? running.reduce((s, t) => s + (t.progress || 0), 0) / running.length : 0;
  mainWindow.setProgressBar(avg > 0 ? Math.min(0.99, avg / 100) : 2, { mode: avg > 0 ? 'normal' : 'indeterminate' });
}

let activeBroadcastTimer = null;
function broadcastActive() {
  if (activeBroadcastTimer) return;
  activeBroadcastTimer = setTimeout(() => {
    activeBroadcastTimer = null;
    send('task:active', activeSnapshot());
    updateTaskbarProgress();
  }, 80);
}

workerPool.on('started', (task) => {
  const rec = activeTasks.get(task.id);
  if (rec) {
    rec.status = 'running';
    rec.startedAt = Date.now();
    broadcastActive();
  }
});

workerPool.on('progress', (task) => {
  const rec = activeTasks.get(task.id);
  if (rec) {
    rec.progress = task.progress;
    rec.message = task.message;
    broadcastActive();
  }
  // Legacy channel used by existing screens (Audio transcription progress, etc.)
  send('task:progress', { taskId: task.id, action: task.action, progress: task.progress, message: task.message });
});

const sanitizeForHistory = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  const res = Array.isArray(obj) ? [] : {};
  for (const [k, v] of Object.entries(obj)) {
    if (/(api[_-]?key|password|token|secret)/i.test(k)) {
      res[k] = v ? '***REDACTED***' : '';
    } else if (typeof v === 'string' && v.length > 500) {
      res[k] = v.startsWith('data:image')
        ? `[Base64 Image: ${(v.length / 1024).toFixed(1)} KB]`
        : v.substring(0, 80) + `... [${(v.length / 1024).toFixed(1)} KB]`;
    } else if (v && typeof v === 'object') {
      res[k] = sanitizeForHistory(v);
    } else {
      res[k] = v;
    }
  }
  return res;
};

function collectOutputFiles(data) {
  const out = [];
  if (!data || typeof data !== 'object') return out;
  if (typeof data.output_path === 'string') out.push(data.output_path);
  if (Array.isArray(data.output_files)) out.push(...data.output_files.filter((f) => typeof f === 'string'));
  if (typeof data.extract_dir === 'string') out.push(data.extract_dir);
  return out.slice(0, 50);
}

function uniquePath(p) {
  if (!fs.existsSync(p)) return p;
  const dir = path.dirname(p);
  const ext = path.extname(p);
  const base = path.basename(p, ext);
  for (let n = 1; n < 10000; n++) {
    const candidate = path.join(dir, `${base} (${n})${ext}`);
    if (!fs.existsSync(candidate)) return candidate;
  }
  return path.join(dir, `${base}_${Date.now()}${ext}`);
}

const INPUT_KEYS = ['input_path', 'source_path', 'reference_path', 'zip_path', 'image_path', 'audio_path', 'subtitle_path', 'template_path', 'data_path'];
const INPUT_ARRAY_KEYS = ['file_list', 'image_paths', 'items', 'input_paths'];

/**
 * Bảo vệ tệp người dùng: không bao giờ ghi đè tệp nguồn; áp dụng chính sách
 * overwriteAction (rename | ask | overwrite) khi tệp đầu ra đã tồn tại.
 */
async function protectOutputPath(action, params, policy = appSettings.overwriteAction || 'rename') {
  if (!params || typeof params !== 'object') return { params };
  if (action === 'pipeline:run') {
    return { params: { ...params, overwrite: policy === 'overwrite' } };
  }
  const out = params.output_path;
  if (typeof out !== 'string' || !out) return { params };

  const norm = (p) => path.resolve(p).toLowerCase();
  const inputs = new Set();
  for (const k of INPUT_KEYS) if (typeof params[k] === 'string') inputs.add(norm(params[k]));
  for (const k of INPUT_ARRAY_KEYS) if (Array.isArray(params[k])) params[k].forEach((p) => typeof p === 'string' && inputs.add(norm(p)));

  if (inputs.has(norm(out))) {
    return { params: { ...params, output_path: uniquePath(out) } };
  }
  if (!fs.existsSync(out)) return { params };

  if (policy === 'overwrite') return { params };
  if (policy === 'ask' && mainWindow) {
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      title: 'Tệp đã tồn tại',
      message: `"${path.basename(out)}" đã tồn tại trong thư mục đích.`,
      detail: 'Bạn muốn giữ cả hai (tự đổi tên tệp mới), ghi đè tệp cũ, hay hủy tác vụ?',
      buttons: ['Giữ cả hai', 'Ghi đè', 'Hủy'],
      defaultId: 0,
      cancelId: 2,
      noLink: true
    });
    if (response === 2) return { params, cancelled: true };
    if (response === 1) return { params };
  }
  return { params: { ...params, output_path: uniquePath(out) } };
}

function pushHistory(record) {
  const idx = taskHistory.findIndex((t) => t.id === record.id);
  if (idx >= 0) taskHistory[idx] = record;
  else taskHistory.unshift(record);
  if (taskHistory.length > HISTORY_LIMIT) taskHistory.length = HISTORY_LIMIT;
  scheduleHistorySave();
  send('history:update', record);
}

function maybeNotify(record) {
  if (!appSettings.notifyOnComplete || !Notification.isSupported()) return;
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isFocused()) return;
  if ((record.durationMs || 0) < 8000 || record.status === 'cancelled') return;
  const ok = record.status === 'succeeded';
  const n = new Notification({
    title: ok ? 'HPX labs: Hoàn tất' : 'HPX labs: Tác vụ lỗi',
    body: `${record.label || record.action}${ok ? '' : `: ${String(record.error || '').slice(0, 120)}`}`,
    silent: false
  });
  n.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  n.show();
}

let taskCounter = 0;
ipcMain.handle('task:execute', async (event, payload) => {
  const { action, label } = payload || {};
  if (typeof action !== 'string' || !/^[a-z_]+:[a-z0-9_]+$/i.test(action)) {
    return { success: false, error: 'Hành động không hợp lệ.' };
  }
  const taskId =
    typeof payload.taskId === 'string' && /^[\w-]{4,64}$/.test(payload.taskId)
      ? payload.taskId
      : `task_${Date.now().toString(36)}_${(++taskCounter).toString(36)}`;

  // A quick drop never asks and never replaces a file
  const quick = !!notch?.isNotch(event.sender);
  const guarded = await protectOutputPath(action, payload.params || {}, quick ? 'rename' : undefined);
  const startTime = Date.now();
  const record = {
    id: taskId,
    action,
    label: typeof label === 'string' ? label.slice(0, 120) : undefined,
    params: sanitizeForHistory(guarded.params),
    status: 'running',
    startTime
  };

  if (guarded.cancelled) {
    pushHistory({ ...record, status: 'cancelled', endTime: Date.now(), durationMs: 0, error: 'Người dùng đã hủy (tệp đã tồn tại).' });
    return { success: false, cancelled: true, error: 'Đã hủy: tệp đầu ra đã tồn tại.', id: taskId };
  }

  // Lightweight/system calls are not recorded in history
  const silent = action === 'system:diagnostics' || action === 'pdf:thumbnails' || action.endsWith(':info') || action.startsWith('preview:') || payload.silent === true;

  activeTasks.set(taskId, {
    id: taskId,
    action,
    label: record.label,
    status: 'queued',
    progress: 0,
    message: '',
    startTime,
    silent
  });
  broadcastActive();

  const res = await workerPool.submit(taskId, action, guarded.params);

  activeTasks.delete(taskId);
  broadcastActive();

  record.endTime = Date.now();
  record.durationMs = record.endTime - startTime;
  record.status = res.success ? 'succeeded' : res.cancelled ? 'cancelled' : 'failed';
  if (!res.success) record.error = res.error;
  const outputs = collectOutputFiles(res.data);
  if (outputs.length) record.outputFiles = outputs;
  if (res.data && typeof res.data === 'object') {
    const d = res.data;
    // Older worker actions do not report sizes: measure them here so every result shows them
    if (res.success && !silent && typeof d.output_path === 'string') {
      const size = (p) => {
        try {
          const st = fs.statSync(p);
          return st.isFile() ? st.size : undefined;
        } catch (e) {
          return undefined;
        }
      };
      if (typeof d.output_size !== 'number') d.output_size = size(d.output_path);
      if (typeof d.input_size !== 'number' && typeof guarded.params.input_path === 'string') d.input_size = size(guarded.params.input_path);
    }
    if (typeof d.input_size === 'number') record.inputSize = d.input_size;
    if (typeof d.output_size === 'number') record.outputSize = d.output_size;
  }

  if (!silent) {
    pushHistory(record);
    if (!quick) maybeNotify(record);
  }
  return { ...res, id: taskId };
});

ipcMain.handle('task:cancel', (event, taskId) => {
  if (typeof taskId !== 'string') return false;
  return workerPool.cancel(taskId);
});

ipcMain.handle('task:cancel_all', () => {
  workerPool.cancelAll();
  return true;
});

ipcMain.handle('task:get_active', () => activeSnapshot());
ipcMain.handle('task:pool_stats', () => workerPool.stats());

// ---------------------------------------------------------------------------
// History & Settings
// ---------------------------------------------------------------------------
ipcMain.handle('task:get_history', () => taskHistory);
ipcMain.handle('task:clear_history', () => {
  taskHistory = [];
  saveJson(historyPath, []);
  return true;
});
ipcMain.handle('task:delete_history', (event, id) => {
  const before = taskHistory.length;
  taskHistory = taskHistory.filter((t) => t.id !== id);
  scheduleHistorySave();
  return taskHistory.length !== before;
});

ipcMain.handle('settings:get', () => appSettings);
ipcMain.handle('settings:save', (event, newSettings) => {
  if (!newSettings || typeof newSettings !== 'object') return appSettings;
  const allowed = ['theme', 'language', 'defaultOutputDir', 'maxParallelTasks', 'overwriteAction', 'autoOpenFolder', 'notifyOnComplete', 'autoUpdate', 'favorites', 'recentTools', 'zoomToCursor', 'snapToGrid', 'notch'];
  const clean = {};
  for (const k of allowed) if (k in newSettings) clean[k] = newSettings[k];
  if ('maxParallelTasks' in clean) clean.maxParallelTasks = Math.max(1, Math.min(8, Number(clean.maxParallelTasks) || 1));
  if ('notch' in clean) {
    if (!clean.notch || typeof clean.notch !== 'object' || JSON.stringify(clean.notch).length > 200000) delete clean.notch;
  }
  appSettings = { ...appSettings, ...clean };
  saveJson(settingsPath, appSettings);
  settingsChanged(event.sender, 'notch' in clean || 'language' in clean);
  return appSettings;
});

/** Keep both windows in step; the sender already has the new values. */
function settingsChanged(sender, notchToo) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents !== sender) mainWindow.webContents.send('settings:update', appSettings);
  if (notchToo) notch?.apply();
  if (!notch?.isNotch(sender)) notch?.broadcast('settings:update', appSettings);
}

function saveNotch(patch) {
  appSettings = { ...appSettings, notch: { ...appSettings.notch, ...patch } };
  saveJson(settingsPath, appSettings);
  settingsChanged(null, true);
}
ipcMain.handle('settings:reset', () => {
  appSettings = { ...defaultSettings };
  saveJson(settingsPath, appSettings);
  settingsChanged(null, true);
  return appSettings;
});

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------
ipcMain.handle('file:pick', async (event, options) => {
  const result = await dialog.showOpenDialog(...(mainWindow ? [mainWindow] : []), {
    title: options?.title || 'Chọn tệp tin',
    properties: options?.properties || ['openFile', 'multiSelections'],
    filters: options?.filters || []
  });
  return result;
});

ipcMain.handle('file:save_dialog', async (event, options) => {
  return dialog.showSaveDialog(...(mainWindow ? [mainWindow] : []), {
    title: options?.title || 'Lưu tệp',
    defaultPath: options?.defaultPath,
    filters: options?.filters || []
  });
});

ipcMain.handle('file:reveal', async (event, filePath) => {
  if (typeof filePath === 'string' && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
    return true;
  }
  return false;
});

ipcMain.handle('file:open', async (event, filePath) => {
  if (typeof filePath === 'string' && fs.existsSync(filePath)) {
    const err = await shell.openPath(filePath);
    return !err;
  }
  return false;
});

ipcMain.handle('file:stat', (event, paths) => {
  if (!Array.isArray(paths)) return [];
  return paths.slice(0, 2000).map((p) => {
    try {
      const st = fs.statSync(p);
      return { path: p, exists: true, size: st.size, isDirectory: st.isDirectory(), mtime: st.mtimeMs };
    } catch (e) {
      return { path: p, exists: false };
    }
  });
});

// Move files to the OS Recycle Bin (recoverable), never hard-deletes
ipcMain.handle('file:trash', async (event, paths) => {
  if (!Array.isArray(paths)) return { trashed: [], failed: [] };
  const trashed = [];
  const failed = [];
  for (const p of paths.slice(0, 5000)) {
    if (typeof p !== 'string' || !path.isAbsolute(p) || !fs.existsSync(p)) {
      failed.push({ path: p, error: 'Không tồn tại' });
      continue;
    }
    try {
      await shell.trashItem(p);
      trashed.push(p);
    } catch (e) {
      failed.push({ path: p, error: e.message });
    }
  }
  return { trashed, failed };
});

// ---------------------------------------------------------------------------
// App info, maintenance & launch files
// ---------------------------------------------------------------------------
ipcMain.handle('app:get_paths', () => ({
  downloads: app.getPath('downloads'),
  defaultOutputDir: appSettings.defaultOutputDir || app.getPath('downloads'),
  temp: os.tmpdir(),
  userData
}));

ipcMain.handle('app:get_info', () => ({
  version: APP_VERSION,
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  node: process.versions.node,
  platform: process.platform,
  arch: process.arch,
  osRelease: os.release(),
  cpus: os.cpus()?.length || 0,
  totalMemGb: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
  isPackaged: app.isPackaged,
  userData
}));

ipcMain.handle('app:get_pending_files', () => {
  const files = pendingOpenFiles;
  pendingOpenFiles = [];
  return files;
});

ipcMain.handle('app:get_pending_screen', () => {
  const target = pendingScreen;
  pendingScreen = '';
  return target;
});

function dirSize(p) {
  let total = 0;
  try {
    const st = fs.lstatSync(p);
    if (!st.isDirectory()) return st.size;
    for (const name of fs.readdirSync(p)) total += dirSize(path.join(p, name));
  } catch (e) {}
  return total;
}

ipcMain.handle('app:clean_temp', () => {
  const tmp = os.tmpdir();
  let removed = 0;
  let freedBytes = 0;
  try {
    for (const name of fs.readdirSync(tmp)) {
      if (!/^hpx[_-]/i.test(name)) continue;
      const full = path.join(tmp, name);
      try {
        const size = dirSize(full);
        fs.rmSync(full, { recursive: true, force: true });
        removed++;
        freedBytes += size;
      } catch (e) {}
    }
  } catch (e) {}
  for (const f of [`${logFile}.old`]) {
    try {
      if (fs.existsSync(f)) {
        freedBytes += fs.statSync(f).size;
        fs.rmSync(f, { force: true });
        removed++;
      }
    } catch (e) {}
  }
  return { removed, freedBytes };
});

ipcMain.handle('app:open_logs', () => {
  shell.openPath(userData);
  return true;
});

// ---------------------------------------------------------------------------
// Native Batch Rename Preview & Execute
// ---------------------------------------------------------------------------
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

    // Strip characters Windows does not allow in file names
    base = base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');

    const targetExt = rule.newExtension ? (rule.newExtension.startsWith('.') ? rule.newExtension : '.' + rule.newExtension) : ext;
    const finalNewName = base + targetExt;
    const newPath = path.join(dir, finalNewName);

    let conflict;
    if (!base.trim()) {
      conflict = 'Tên mới rỗng';
    } else if (generatedNames.has(newPath.toLowerCase())) {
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

let lastRenameUndo = [];
ipcMain.handle('batch:rename_execute', async (event, previews) => {
  let succeeded = 0;
  let failed = 0;
  const errors = [];
  const undo = [];

  for (const item of previews) {
    if (!item.isChanged) continue;
    if (item.conflict) {
      failed++;
      errors.push(`Bỏ qua ${item.originalName}: ${item.conflict}`);
      continue;
    }
    try {
      fs.renameSync(item.originalPath, item.newPath);
      undo.push({ from: item.newPath, to: item.originalPath });
      succeeded++;
    } catch (e) {
      failed++;
      errors.push(`Lỗi đổi tên ${item.originalName}: ${e.message}`);
    }
  }
  lastRenameUndo = undo;
  return { succeeded, failed, errors, canUndo: undo.length > 0 };
});

// Undo the most recent batch rename
ipcMain.handle('batch:rename_undo', async () => {
  let restored = 0;
  const errors = [];
  for (const u of lastRenameUndo.slice().reverse()) {
    try {
      if (fs.existsSync(u.to)) throw new Error('tên gốc đã bị chiếm');
      fs.renameSync(u.from, u.to);
      restored++;
    } catch (e) {
      errors.push(`${path.basename(u.from)}: ${e.message}`);
    }
  }
  lastRenameUndo = [];
  return { restored, errors };
});

// ---------------------------------------------------------------------------
// Encrypted Secret Storage (OS Keyring / DPAPI via safeStorage)
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Developer utilities
// ---------------------------------------------------------------------------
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
