/**
 * Small set of Windows calls Electron has no API for. Every function has a harmless
 * fallback, so the app keeps working when the native library cannot be loaded.
 */
let api = null;

function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'win32') return api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const shell32 = koffi.load('shell32.dll');
    const kernel32 = koffi.load('kernel32.dll');
    const dwmapi = koffi.load('dwmapi.dll');
    koffi.struct('HPX_RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
    api = {
      keyState: user32.func('int16 __stdcall GetAsyncKeyState(int)'),
      keyEvent: user32.func('void __stdcall keybd_event(uint8, uint8, uint32, uintptr)'),
      notificationState: shell32.func('int32 __stdcall SHQueryUserNotificationState(_Out_ int *)'),
      topWindow: user32.func('intptr __stdcall GetTopWindow(intptr)'),
      nextWindow: user32.func('intptr __stdcall GetWindow(intptr, uint32)'),
      isVisible: user32.func('bool __stdcall IsWindowVisible(intptr)'),
      setPos: user32.func('bool __stdcall SetWindowPos(intptr, intptr, int, int, int, int, uint32)'),
      isIconic: user32.func('bool __stdcall IsIconic(intptr)'),
      exStyle: user32.func('int32 __stdcall GetWindowLongW(intptr, int)'),
      className: user32.func('int __stdcall GetClassNameW(intptr, void *, int)'),
      windowRect: user32.func('bool __stdcall GetWindowRect(intptr, _Out_ HPX_RECT *)'),
      monitorOf: user32.func('intptr __stdcall MonitorFromWindow(intptr, uint32)'),
      dwmAttribute: dwmapi.func('int32 __stdcall DwmGetWindowAttribute(intptr, uint32, _Out_ int *, uint32)'),
      clipboardSeq: user32.func('uint32 __stdcall GetClipboardSequenceNumber()'),
      openClipboard: user32.func('bool __stdcall OpenClipboard(void *)'),
      closeClipboard: user32.func('bool __stdcall CloseClipboard()'),
      emptyClipboard: user32.func('bool __stdcall EmptyClipboard()'),
      setClipboardData: user32.func('void * __stdcall SetClipboardData(uint32, void *)'),
      getClipboardData: user32.func('void * __stdcall GetClipboardData(uint32)'),
      dragQueryFile: shell32.func('uint32 __stdcall DragQueryFileW(void *, uint32, void *, uint32)'),
      alloc: kernel32.func('void * __stdcall GlobalAlloc(uint32, size_t)'),
      free: kernel32.func('void * __stdcall GlobalFree(void *)'),
      lock: kernel32.func('void * __stdcall GlobalLock(void *)'),
      unlock: kernel32.func('bool __stdcall GlobalUnlock(void *)'),
      copy: kernel32.func('void __stdcall RtlMoveMemory(void *, void *, size_t)')
    };
  } catch (e) {
    api = false;
    module.exports.loadError = e.message;
  }
  return api;
}

/** A mouse button is held (left or right, so swapped buttons work too). */
function mouseDown() {
  const n = load();
  return n ? ((n.keyState(1) | n.keyState(2)) & 0x8000) !== 0 : false;
}

/** A full-screen app, game or presentation is in front. */
function fullscreenBusy() {
  const n = load();
  if (!n) return false;
  const out = [0];
  return n.notificationState(out) === 0 && [2, 3, 4].includes(out[0]);
}

const SHELL_CLASSES = new Set(['Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'NotifyIconOverflowWindow', 'TopLevelWindowForOverflowXamlIsland']);

/**
 * Only the desktop is showing on the screen that holds `own` (a native window handle).
 * Walks the windows from the top and stops at the desktop, so "Show desktop" counts too.
 */
function desktopShowing(own) {
  const n = load();
  if (!n) return false;
  const monitor = n.monitorOf(own, 2);
  const buf = Buffer.alloc(128);
  let h = n.topWindow(0);
  for (let i = 0; h && i < 3000; i++, h = n.nextWindow(h, 2)) {
    if (h === own || !n.isVisible(h) || n.isIconic(h)) continue;
    const cls = buf.toString('utf16le', 0, n.className(h, buf, 64) * 2);
    if (cls === 'Progman' || cls === 'WorkerW') return true;
    // Tool windows, windows that never take focus and click-through overlays are not apps
    if (SHELL_CLASSES.has(cls) || n.exStyle(h, -20) & (0x80 | 0x08000000 | 0x20)) continue;
    const cloaked = [0];
    if (n.dwmAttribute(h, 14, cloaked, 4) === 0 && cloaked[0]) continue; // other virtual desktop, suspended app
    if (n.monitorOf(h, 0) !== monitor) continue;
    const r = {};
    n.windowRect(h, r);
    if (r.right - r.left < 80 || r.bottom - r.top < 60) continue;
    return false;
  }
  return true;
}

/** "Show desktop" (Win+D) hides always-on-top windows without Electron noticing: bring ours back. */
function keepShown(own) {
  const n = load();
  if (!n || n.isVisible(own)) return false;
  return n.setPos(own, -1, 0, 0, 0, 0, 0x1 | 0x2 | 0x10 | 0x40); // topmost, same place, no focus, show
}

const MEDIA = { next: 0xb0, prev: 0xb1, play: 0xb3, mute: 0xad, down: 0xae, up: 0xaf };
function mediaKey(name) {
  const n = load();
  const vk = MEDIA[name];
  if (!n || !vk) return false;
  n.keyEvent(vk, 0, 1, 0);
  n.keyEvent(vk, 0, 3, 0);
  return true;
}

const clipboardSeq = () => {
  const n = load();
  return n ? n.clipboardSeq() : 0;
};

const CF_HDROP = 15;

/** Put files on the clipboard so Explorer, chat and mail apps can paste them. */
function copyFiles(paths) {
  const n = load();
  if (!n || !paths.length) return false;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(20, 0); // DROPFILES.pFiles
  header.writeUInt32LE(1, 16); // DROPFILES.fWide
  const data = Buffer.concat([header, Buffer.from(paths.join('\0') + '\0\0', 'utf16le')]);
  const h = n.alloc(0x42, data.length);
  if (!h) return false;
  const p = n.lock(h);
  n.copy(p, data, data.length);
  n.unlock(h);
  if (!n.openClipboard(null)) {
    n.free(h);
    return false;
  }
  try {
    n.emptyClipboard();
    if (n.setClipboardData(CF_HDROP, h)) return true; // Windows owns the memory now
    n.free(h);
    return false;
  } finally {
    n.closeClipboard();
  }
}

function clipboardFiles() {
  const n = load();
  if (!n || !n.openClipboard(null)) return [];
  try {
    const h = n.getClipboardData(CF_HDROP);
    if (!h) return [];
    const out = [];
    const count = Math.min(500, n.dragQueryFile(h, 0xffffffff, null, 0));
    for (let i = 0; i < count; i++) {
      const len = n.dragQueryFile(h, i, null, 0);
      const buf = Buffer.alloc((len + 1) * 2);
      n.dragQueryFile(h, i, buf, len + 1);
      out.push(buf.toString('utf16le', 0, len * 2));
    }
    return out;
  } finally {
    n.closeClipboard();
  }
}

module.exports = { load, mouseDown, fullscreenBusy, desktopShowing, keepShown, mediaKey, clipboardSeq, copyFiles, clipboardFiles };
