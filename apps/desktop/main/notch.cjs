/**
 * The notch: a small always-on-top area at the top edge of the screen.
 *
 * The window is always as large as the open panel but lets the mouse through. A light
 * cursor check decides when it should react: over the visible shape, or when a button is
 * held (something is being dragged) close to it. The renderer animates inside the window,
 * so the window itself never has to be resized while the panel opens.
 */
const { app, BrowserWindow, Tray, Menu, Notification, clipboard, globalShortcut, ipcMain, nativeImage, powerSaveBlocker, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const native = require('./native.cjs');

const PAD = 40; // room for the shadow and the spring overshoot
const HEIGHT = 520;
const STASH_DAYS = 7;

const clamp = (v, min, max, def) => (Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : def);
const isPath = (p) => typeof p === 'string' && path.isAbsolute(p);

function createNotch({ getSettings, saveNotch, openMain, hasMain, preload, load, icon, userData, log }) {
  let win = null;
  let tray = null;
  let timer = null;
  let interactive = false;
  let inside = false;
  let open = false;
  let wasDown = false;
  let pressInside = false;
  let passDrag = false;
  let draggingOut = false;
  let hidden = false;
  let shown = false;
  let hwnd = 0; // native window handle
  let lastFullscreenCheck = 0;
  let lastDesktopCheck = 0;
  let desktop = false; // only the desktop is showing and the notch should stay out of the way
  let tucked = false; // the renderer has slid the notch off the screen
  let otherDisplay = { id: 0, since: 0 };
  let displayId = 0;
  let hotkey = '';
  let hit = null;
  let awake = -1;
  let snipping = false;

  const stash = path.join(userData, 'notch-files');
  const shelfFile = path.join(userData, 'notch-shelf.json');
  let shelf = [];
  try {
    shelf = JSON.parse(fs.readFileSync(shelfFile, 'utf-8')).filter(isPath);
  } catch (e) {}

  const cfg = () => {
    const s = getSettings().notch || {};
    return {
      raw: s,
      enabled: s.enabled === true,
      display: s.display === 'cursor' ? 'cursor' : 'primary',
      offset: clamp(s.offset, -40, 40, 0),
      reach: clamp(s.reach, 20, 200, 90),
      panelWidth: clamp(s.panelWidth, 480, 860, 640),
      hideFullscreen: s.hideFullscreen !== false,
      hideOnDesktop: s.hideOnDesktop === true,
      hotkey: typeof s.hotkey === 'string' ? s.hotkey : '',
      launchAtLogin: s.launchAtLogin === true
    };
  };
  const vi = () => getSettings().language !== 'en';

  function broadcast(channel, payload) {
    if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  }

  // ------------------------------------------------------------------ window
  function targetDisplay() {
    if (cfg().display === 'cursor') return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    return screen.getPrimaryDisplay();
  }

  function place(display = targetDisplay()) {
    if (!win || win.isDestroyed()) return;
    const c = cfg();
    const w = Math.min(display.bounds.width, c.panelWidth + PAD * 2);
    const center = display.bounds.x + display.bounds.width / 2 + (display.bounds.width * c.offset) / 100;
    const x = Math.max(display.bounds.x, Math.min(display.bounds.x + display.bounds.width - w, center - w / 2));
    displayId = display.id;
    // workArea.y keeps it below a taskbar docked at the top
    win.setBounds({ x: Math.round(x), y: display.workArea.y, width: Math.round(w), height: Math.min(HEIGHT, display.workArea.height) });
  }

  function createWindow() {
    interactive = inside = open = hidden = shown = tucked = false;
    hit = null;
    win = new BrowserWindow({
      width: 720,
      height: HEIGHT,
      show: false,
      frame: false,
      transparent: true,
      hasShadow: false,
      type: 'toolbar',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      title: 'HPX labs Notch',
      icon,
      webPreferences: { preload, nodeIntegration: false, contextIsolation: true, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setIgnoreMouseEvents(true);
    const raw = win.getNativeWindowHandle();
    hwnd = raw.length === 8 ? Number(raw.readBigInt64LE()) : raw.readInt32LE();
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.on('render-process-gone', (e, d) => {
      log(`[NOTCH CRASH] ${JSON.stringify(d)}`);
      const w = win;
      win = null;
      if (w && !w.isDestroyed()) w.destroy();
      if (d.reason !== 'clean-exit') setTimeout(() => cfg().enabled && !win && createWindow(), 2000);
    });
    win.on('blur', () => broadcast('notch:blur'));
    win.on('closed', () => {
      win = null;
    });
    win.once('ready-to-show', () => {
      if (!win) return;
      place();
      win.showInactive();
      shown = true;
    });
    load(win, 'notch.html');
    clearTimeout(timer);
    tick();
  }

  // ------------------------------------------------------------------ cursor check
  function setInteractive(v) {
    if (v === interactive || !win) return;
    interactive = v;
    win.setIgnoreMouseEvents(!v);
  }

  function tick() {
    let next = 120;
    try {
      if (!win || win.isDestroyed()) return;
      const now = Date.now();
      const c = cfg();
      if (now - lastFullscreenCheck > 1200) {
        lastFullscreenCheck = now;
        // Windows reports the bare desktop as a full-screen app too
        const hide = c.hideFullscreen && !open && native.fullscreenBusy() && !native.desktopShowing(hwnd);
        if (hide !== hidden) {
          hidden = hide;
          if (hide) win.hide();
          else {
            win.showInactive();
            win.setAlwaysOnTop(true, 'screen-saver');
          }
        }
      }
      if (hidden || !shown) {
        next = 400;
        return;
      }
      native.keepShown(hwnd);
      if (now - lastDesktopCheck > 500) {
        lastDesktopCheck = now;
        const v = c.hideOnDesktop && native.desktopShowing(hwnd);
        if (v !== desktop) {
          desktop = v;
          broadcast('notch:desktop', v);
        }
      }
      const p = screen.getCursorScreenPoint();
      if (c.display === 'cursor' && !open) {
        const d = screen.getDisplayNearestPoint(p);
        if (d.id === displayId) otherDisplay.id = 0;
        else if (otherDisplay.id !== d.id) otherDisplay = { id: d.id, since: now };
        else if (now - otherDisplay.since > 250) place(d);
      }
      const b = win.getBounds();
      const x = p.x - b.x;
      const y = p.y - b.y;
      const r = hit || { x: b.width / 2 - 90, y: 0, width: 180, height: 32 };
      const near = (m) => x >= r.x - m && x <= r.x + r.width + m && y >= -2 && y <= r.y + r.height + m;
      const over = !tucked && near(open ? 8 : 1);
      const down = native.mouseDown();
      if (down && !wasDown) pressInside = over;
      if (!down) pressInside = passDrag = false;
      wasDown = down;
      const reaching = down && !pressInside && !passDrag && !draggingOut && near(c.reach);
      setInteractive((over && !passDrag) || reaching || (down && pressInside));
      if (over !== inside) {
        inside = over;
        broadcast('notch:pointer', over);
      }
      next = y < r.y + r.height + 260 ? 24 : 90;
    } catch (e) {
      log(`[NOTCH] ${e.message}`);
      next = 1000;
    } finally {
      if (win) timer = setTimeout(tick, next);
    }
  }

  function requestOpen(focus) {
    if (!win) return;
    if (hidden) {
      hidden = false;
      win.showInactive();
    }
    if (cfg().display === 'cursor') place();
    if (focus) {
      win.setFocusable(true);
      win.focus();
    }
    broadcast('notch:open');
  }

  // ------------------------------------------------------------------ tray, hotkey, login
  function trayMenu() {
    const en = cfg().enabled;
    return Menu.buildFromTemplate([
      { label: vi() ? 'Mở HPX labs' : 'Open HPX labs', click: () => openMain() },
      { label: vi() ? 'Mở vùng tai thỏ' : 'Open the notch', enabled: en, click: () => requestOpen(true) },
      { label: vi() ? 'Tùy chỉnh tai thỏ' : 'Customize the notch', click: () => openMain({ screen: 'notch' }) },
      { type: 'separator' },
      {
        label: vi() ? 'Tắt vùng tai thỏ' : 'Turn off the notch',
        click: () => {
          if (!hasMain()) openMain({ screen: 'notch' }); // never leave the app running without any window
          saveNotch({ enabled: false });
        }
      },
      { label: vi() ? 'Thoát' : 'Quit', click: () => app.quit() }
    ]);
  }

  function applyLogin(c) {
    if (!app.isPackaged || process.platform !== 'win32') return;
    try {
      const args = ['--notch'];
      const want = c.enabled && c.launchAtLogin;
      if (app.getLoginItemSettings({ args }).openAtLogin !== want) app.setLoginItemSettings({ openAtLogin: want, args });
    } catch (e) {
      log(`[NOTCH] login item: ${e.message}`);
    }
  }

  /** Bring window, tray and shortcut in line with the settings. */
  function apply() {
    const c = cfg();
    if (hotkey) globalShortcut.unregister(hotkey);
    hotkey = '';
    if (c.enabled) {
      if (!win) createWindow();
      else place();
      if (!tray) {
        tray = new Tray(nativeImage.createFromPath(icon));
        tray.setToolTip('HPX labs');
        tray.on('click', () => openMain());
      }
      tray.setContextMenu(trayMenu());
      if (c.hotkey) {
        try {
          if (globalShortcut.register(c.hotkey, () => (open ? broadcast('notch:close') : requestOpen(true)))) hotkey = c.hotkey;
        } catch (e) {}
      }
    } else {
      clearTimeout(timer);
      if (win) win.destroy();
      win = null;
      if (tray) tray.destroy();
      tray = null;
      if (awake >= 0) powerSaveBlocker.stop(awake);
      awake = -1;
    }
    applyLogin(c);
    return { hotkeyFailed: !!(c.enabled && c.hotkey && !hotkey) };
  }

  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, () => place());

  // ------------------------------------------------------------------ files
  function saveShelf(list) {
    shelf = [...new Set(list.filter(isPath))].slice(0, 200);
    try {
      fs.writeFileSync(shelfFile, JSON.stringify(shelf), 'utf-8');
    } catch (e) {}
  }

  function stashFile(name, data) {
    fs.mkdirSync(stash, { recursive: true });
    const clean = path.basename(String(name || 'file')).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(-120) || 'file';
    const ext = path.extname(clean);
    let out = path.join(stash, clean);
    for (let n = 1; fs.existsSync(out); n++) out = path.join(stash, `${path.basename(clean, ext)} (${n})${ext}`);
    fs.writeFileSync(out, data);
    return out;
  }

  // Pasted images and web pictures are only kept for a while, unless they are still on the shelf
  try {
    const keep = new Set(shelf.map((p) => p.toLowerCase()));
    for (const n of fs.readdirSync(stash)) {
      const p = path.join(stash, n);
      if (!keep.has(p.toLowerCase()) && Date.now() - fs.statSync(p).mtimeMs > STASH_DAYS * 864e5) fs.rmSync(p, { force: true });
    }
  } catch (e) {}

  const stamp = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
  };
  const saveClipboardImage = () => {
    const img = clipboard.readImage();
    return img.isEmpty() ? '' : stashFile(`${vi() ? 'Ảnh chụp' : 'Capture'} ${stamp()}.png`, img.toPNG());
  };

  /** Only the notch window may use these channels. */
  const fromNotch = (e) => !!win && e.sender === win.webContents;
  const handle = (channel, fn) => ipcMain.handle(channel, (e, ...a) => (fromNotch(e) ? fn(...a) : null));

  handle('notch:init', () => ({ settings: getSettings(), shelf: shelf.filter((p) => fs.existsSync(p)), stash, awake: awake >= 0, native: !!native.load(), desktop }));
  ipcMain.on('notch:layout', (e, r, isOpen, isTucked) => {
    if (!fromNotch(e) || !r) return;
    hit = { x: Number(r.x) || 0, y: Number(r.y) || 0, width: Number(r.width) || 0, height: Number(r.height) || 0 };
    if (open && !isOpen && win.isFocusable()) win.setFocusable(false);
    open = !!isOpen;
    tucked = !!isTucked;
  });
  ipcMain.on('notch:pass', (e) => {
    if (!fromNotch(e)) return;
    passDrag = true;
    setInteractive(false);
  });
  ipcMain.on('notch:focus', (e) => {
    if (!fromNotch(e)) return;
    win.setFocusable(true);
    win.focus();
  });
  ipcMain.on('notch:shelf', (e, list) => fromNotch(e) && Array.isArray(list) && saveShelf(list));

  ipcMain.on('notch:drag', async (e, list) => {
    if (!fromNotch(e) || !Array.isArray(list)) return;
    const files = list.filter((p) => isPath(p) && fs.existsSync(p));
    if (!files.length) return;
    let image = null;
    try {
      image = await nativeImage.createThumbnailFromPath(files[0], { width: 64, height: 64 });
    } catch (err) {
      try {
        image = await app.getFileIcon(files[0], { size: 'normal' });
      } catch (err2) {}
    }
    if (!image || image.isEmpty()) image = nativeImage.createFromPath(icon).resize({ width: 32 });
    draggingOut = true;
    try {
      e.sender.startDrag({ file: files[0], files, icon: image }); // returns when the drag ends
    } catch (err) {
      log(`[NOTCH] drag: ${err.message}`);
    }
    draggingOut = false;
    broadcast('notch:drag_end');
  });

  handle('notch:thumb', async (p) => {
    if (!isPath(p)) return null;
    try {
      const img = await nativeImage.createThumbnailFromPath(p, { width: 128, height: 128 });
      return img.isEmpty() ? null : img.toDataURL();
    } catch (e) {
      return null;
    }
  });
  handle('notch:stash', (name, data) => (data && data.byteLength <= 200 * 1024 * 1024 ? stashFile(name, Buffer.from(data)) : ''));
  handle('notch:copy_files', (list) => Array.isArray(list) && native.copyFiles(list.filter((p) => isPath(p) && fs.existsSync(p))));
  handle('notch:copy_text', (text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });
  // Read on request only (panel opened or paste pressed): there is no clipboard history
  handle('notch:clipboard', () => {
    const files = native.clipboardFiles().filter((p) => fs.existsSync(p));
    if (files.length) return { kind: 'files', files };
    const img = clipboard.readImage();
    if (!img.isEmpty()) {
      const s = img.getSize();
      return { kind: 'image', width: s.width, height: s.height, thumb: img.resize(s.width > s.height ? { width: Math.min(160, s.width) } : { height: Math.min(160, s.height) }).toDataURL() };
    }
    const text = clipboard.readText();
    return text.trim() ? { kind: 'text', text: text.slice(0, 20000) } : { kind: 'empty' };
  });
  handle('notch:clipboard_image', () => saveClipboardImage());
  handle('notch:media', (cmd) => native.mediaKey(cmd));
  handle('notch:awake', (on) => {
    if (on && awake < 0) awake = powerSaveBlocker.start('prevent-display-sleep');
    if (!on && awake >= 0) {
      powerSaveBlocker.stop(awake);
      awake = -1;
    }
    return awake >= 0;
  });
  /** Windows' own region capture; the picture comes back through the clipboard. */
  handle('notch:snip', async () => {
    if (snipping || process.platform !== 'win32') return '';
    snipping = true;
    try {
      const before = native.clipboardSeq();
      await shell.openExternal('ms-screenclip:');
      for (let i = 0; i < 150; i++) {
        await new Promise((r) => setTimeout(r, 400));
        if (native.clipboardSeq() !== before && !clipboard.readImage().isEmpty()) return saveClipboardImage();
      }
      return '';
    } finally {
      snipping = false;
    }
  });
  handle('notch:notify', (title, body) => {
    if (Notification.isSupported()) new Notification({ title: String(title).slice(0, 100), body: String(body).slice(0, 200) }).show();
    return true;
  });
  handle('notch:open_app', (target) => {
    openMain({ files: Array.isArray(target?.files) ? target.files.filter(isPath) : undefined, screen: typeof target?.screen === 'string' ? target.screen : undefined });
    return true;
  });
  ipcMain.handle('notch:demo', () => {
    requestOpen(false);
    return !!win;
  });

  return {
    apply,
    broadcast,
    isNotch: (wc) => !!win && wc === win.webContents,
    enabled: () => cfg().enabled,
    dispose: () => {
      clearTimeout(timer);
      if (hotkey) globalShortcut.unregister(hotkey);
    }
  };
}

module.exports = { createNotch };
