const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  pickFiles: (options) => ipcRenderer.invoke('file:pick', options),
  revealFile: (filePath) => ipcRenderer.invoke('file:reveal', filePath),
  executeTask: (payload) => ipcRenderer.invoke('task:execute', payload),
  getHistory: () => ipcRenderer.invoke('task:get_history'),
  clearHistory: () => ipcRenderer.invoke('task:clear_history'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  batchRenamePreview: (payload) => ipcRenderer.invoke('batch:rename_preview', payload),
  batchRenameExecute: (previews) => ipcRenderer.invoke('batch:rename_execute', previews),
  decodeJwt: (token) => ipcRenderer.invoke('dev:jwt_decode', token),
  getSecret: (key) => ipcRenderer.invoke('secrets:get', key),
  setSecret: (key, value) => ipcRenderer.invoke('secrets:set', { key, value }),
  deleteSecret: (key) => ipcRenderer.invoke('secrets:delete', key),
  getAppPaths: () => ipcRenderer.invoke('app:get_paths'),
  onTaskProgress: (callback) => {
    const handler = (event, data) => callback(data);
    ipcRenderer.on('task:progress', handler);
    return () => ipcRenderer.removeListener('task:progress', handler);
  }
});
