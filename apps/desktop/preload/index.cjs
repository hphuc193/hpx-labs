const { contextBridge, ipcRenderer, webUtils } = require('electron');

const subscribe = (channel) => (callback) => {
  const handler = (event, data) => callback(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld('api', {
  // Files
  pickFiles: (options) => ipcRenderer.invoke('file:pick', options),
  saveDialog: (options) => ipcRenderer.invoke('file:save_dialog', options),
  revealFile: (filePath) => ipcRenderer.invoke('file:reveal', filePath),
  openFile: (filePath) => ipcRenderer.invoke('file:open', filePath),
  statFiles: (paths) => ipcRenderer.invoke('file:stat', paths),
  trashFiles: (paths) => ipcRenderer.invoke('file:trash', paths),
  // Electron ≥ 32 removed File.path: resolve real paths of dropped files here
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file) || '';
    } catch (e) {
      return '';
    }
  },

  // Tasks
  executeTask: (payload) => ipcRenderer.invoke('task:execute', payload),
  cancelTask: (taskId) => ipcRenderer.invoke('task:cancel', taskId),
  cancelAllTasks: () => ipcRenderer.invoke('task:cancel_all'),
  getActiveTasks: () => ipcRenderer.invoke('task:get_active'),
  getPoolStats: () => ipcRenderer.invoke('task:pool_stats'),
  onTaskProgress: subscribe('task:progress'),
  onActiveTasks: subscribe('task:active'),

  // History
  getHistory: () => ipcRenderer.invoke('task:get_history'),
  clearHistory: () => ipcRenderer.invoke('task:clear_history'),
  deleteHistoryItem: (id) => ipcRenderer.invoke('task:delete_history', id),
  onHistoryUpdate: subscribe('history:update'),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  resetSettings: () => ipcRenderer.invoke('settings:reset'),

  // Batch rename
  batchRenamePreview: (payload) => ipcRenderer.invoke('batch:rename_preview', payload),
  batchRenameExecute: (previews) => ipcRenderer.invoke('batch:rename_execute', previews),
  batchRenameUndo: () => ipcRenderer.invoke('batch:rename_undo'),

  // Dev & secrets
  decodeJwt: (token) => ipcRenderer.invoke('dev:jwt_decode', token),
  getSecret: (key) => ipcRenderer.invoke('secrets:get', key),
  setSecret: (key, value) => ipcRenderer.invoke('secrets:set', { key, value }),
  deleteSecret: (key) => ipcRenderer.invoke('secrets:delete', key),

  // App
  getAppPaths: () => ipcRenderer.invoke('app:get_paths'),
  getAppInfo: () => ipcRenderer.invoke('app:get_info'),
  getPendingFiles: () => ipcRenderer.invoke('app:get_pending_files'),
  cleanTemp: () => ipcRenderer.invoke('app:clean_temp'),
  openLogsFolder: () => ipcRenderer.invoke('app:open_logs'),
  onOpenFiles: subscribe('app:open-files'),

  // Updates
  getUpdate: () => ipcRenderer.invoke('update:get'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  restartToUpdate: () => ipcRenderer.invoke('update:restart'),
  onUpdate: subscribe('update:state')
});
