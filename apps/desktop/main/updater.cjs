/**
 * In-app updates from GitHub Releases.
 *
 * Installed copy (NSIS): download in the background, then "Restart to Update" installs
 * silently and reopens the app. Portable copy: only announces the new version, because
 * there is no installer to replace files with.
 */
const { app, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const RELEASES_URL = 'https://github.com/hphuc193/hpx-labs/releases/latest';
const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;

function isInstalledCopy() {
  try {
    return fs.readdirSync(path.dirname(process.execPath)).some((f) => /^uninstall .*\.exe$/i.test(f));
  } catch (e) {
    return false;
  }
}

function setupUpdater({ version, send, getSettings, log, confirmRestart }) {
  const portable = !isInstalledCopy();
  /** status: disabled | idle | checking | latest | available | downloading | ready | error */
  let state = { status: 'idle', currentVersion: version, portable };
  let updater = null;
  let manual = false;

  const set = (patch) => {
    state = { ...state, ...patch };
    send('update:state', state);
  };

  if (app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) {
    try {
      updater = require('electron-updater').autoUpdater;
    } catch (e) {
      log(`[UPDATE] ${e.message}`);
    }
  }
  if (!updater) state.status = 'disabled';

  if (updater) {
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = !portable;
    updater.allowDowngrade = false;
    updater.logger = null;

    updater.on('update-available', (info) => {
      const notes = typeof info.releaseNotes === 'string' ? info.releaseNotes.replace(/<[^>]+>/g, '').trim().slice(0, 1500) : '';
      set({ status: 'available', version: info.version, notes, error: undefined, checkedAt: Date.now() });
      if (!portable && (manual || getSettings().autoUpdate !== false)) download();
    });
    updater.on('update-not-available', () => set({ status: 'latest', error: undefined, checkedAt: Date.now() }));
    updater.on('download-progress', (p) => set({ status: 'downloading', percent: Math.round(p.percent), bytesPerSecond: p.bytesPerSecond }));
    updater.on('update-downloaded', (info) => set({ status: 'ready', version: info.version, percent: 100, error: undefined }));
    updater.on('error', (e) => {
      log(`[UPDATE] ${e?.stack || e}`);
      // Being offline is normal: only a check the user asked for reports the problem
      set({ status: manual || state.status === 'downloading' ? 'error' : 'idle', error: String(e?.message || e).split('\n')[0].slice(0, 200) });
    });
  }

  async function check(byUser = false) {
    if (!updater || ['checking', 'downloading', 'ready'].includes(state.status)) return state;
    manual = byUser;
    set({ status: 'checking', error: undefined });
    try {
      await updater.checkForUpdates();
    } catch (e) {
      /* reported through the error event */
    }
    return state;
  }

  async function download() {
    if (!updater || portable || ['downloading', 'ready'].includes(state.status)) return state;
    set({ status: 'downloading', percent: 0, error: undefined });
    try {
      await updater.downloadUpdate();
    } catch (e) {
      /* reported through the error event */
    }
    return state;
  }

  ipcMain.handle('update:get', () => state);
  ipcMain.handle('update:check', () => check(true));
  ipcMain.handle('update:download', () => {
    if (portable) {
      shell.openExternal(RELEASES_URL);
      return state;
    }
    manual = true;
    return download();
  });
  ipcMain.handle('update:restart', async () => {
    if (state.status !== 'ready' || !(await confirmRestart())) return false;
    // Let the renderer show its closing state before the window goes away
    setTimeout(() => updater.quitAndInstall(true, true), 300);
    return true;
  });

  if (updater) {
    const auto = () => getSettings().autoUpdate !== false && check(false);
    setTimeout(auto, 8000);
    setInterval(auto, CHECK_EVERY_MS).unref?.();
  }
}

module.exports = { setupUpdater };
