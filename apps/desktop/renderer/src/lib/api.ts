import type { TaskRecord } from '../types';

export interface ActiveTask {
  id: string;
  action: string;
  label?: string;
  status: 'queued' | 'running';
  progress: number;
  message: string;
  startTime: number;
  startedAt?: number;
  silent?: boolean;
}

export interface TaskResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  details?: string;
  cancelled?: boolean;
  id?: string;
}

export interface AppInfo {
  version: string;
  electron: string;
  chrome: string;
  node: string;
  platform: string;
  arch: string;
  osRelease: string;
  cpus: number;
  totalMemGb: number;
  isPackaged: boolean;
  userData: string;
}

export interface FileStat {
  path: string;
  exists: boolean;
  size?: number;
  isDirectory?: boolean;
  mtime?: number;
}

type Unsubscribe = () => void;

export interface UpdateState {
  status: 'disabled' | 'idle' | 'checking' | 'latest' | 'available' | 'downloading' | 'ready' | 'error';
  currentVersion: string;
  version?: string;
  percent?: number;
  bytesPerSecond?: number;
  notes?: string;
  error?: string;
  portable?: boolean;
  checkedAt?: number;
}

export interface DesktopApi {
  pickFiles(options?: any): Promise<{ canceled: boolean; filePaths: string[] }>;
  saveDialog(options?: any): Promise<{ canceled: boolean; filePath?: string }>;
  revealFile(path: string): Promise<boolean>;
  openFile(path: string): Promise<boolean>;
  statFiles(paths: string[]): Promise<FileStat[]>;
  trashFiles(paths: string[]): Promise<{ trashed: string[]; failed: { path: string; error: string }[] }>;
  getPathForFile(file: File): string;
  executeTask<T = any>(payload: { action: string; params?: any; label?: string; taskId?: string; silent?: boolean }): Promise<TaskResult<T>>;
  cancelTask(id: string): Promise<boolean>;
  cancelAllTasks(): Promise<boolean>;
  getActiveTasks(): Promise<ActiveTask[]>;
  onTaskProgress(cb: (d: { taskId: string; action: string; progress: number; message: string }) => void): Unsubscribe;
  onActiveTasks(cb: (tasks: ActiveTask[]) => void): Unsubscribe;
  getHistory(): Promise<TaskRecord[]>;
  clearHistory(): Promise<boolean>;
  deleteHistoryItem(id: string): Promise<boolean>;
  onHistoryUpdate(cb: (rec: TaskRecord) => void): Unsubscribe;
  getSettings(): Promise<any>;
  saveSettings(s: any): Promise<any>;
  resetSettings(): Promise<any>;
  onSettings(cb: (s: any) => void): Unsubscribe;
  onNavigate(cb: (screen: string) => void): Unsubscribe;
  getPendingScreen(): Promise<string>;
  batchRenameUndo(): Promise<{ restored: number; errors: string[] }>;
  getAppPaths(): Promise<{ downloads: string; defaultOutputDir: string; temp: string; userData: string }>;
  getAppInfo(): Promise<AppInfo>;
  getPendingFiles(): Promise<string[]>;
  cleanTemp(): Promise<{ removed: number; freedBytes: number }>;
  openLogsFolder(): Promise<boolean>;
  onOpenFiles(cb: (files: string[]) => void): Unsubscribe;
  getUpdate(): Promise<UpdateState>;
  checkUpdate(): Promise<UpdateState>;
  downloadUpdate(): Promise<UpdateState>;
  restartToUpdate(): Promise<boolean>;
  onUpdate(cb: (s: UpdateState) => void): Unsubscribe;
  [key: string]: any;
}

/** Desktop bridge exposed by the preload script (undefined in a plain browser). */
export const api: DesktopApi | undefined = (window as any).api;

export const hasApi = (): boolean => !!(window as any).api;

let localCounter = 0;
export const newTaskId = (): string => `ui_${Date.now().toString(36)}_${(++localCounter).toString(36)}`;

/** Resolve real file-system paths from a drag & drop event (Electron ≥ 32 safe). */
export function pathsFromDrop(e: React.DragEvent | DragEvent): string[] {
  const files = Array.from((e as DragEvent).dataTransfer?.files || []);
  const bridge = (window as any).api as DesktopApi | undefined;
  return files
    .map((f: any) => (bridge?.getPathForFile ? bridge.getPathForFile(f) : '') || f.path || '')
    .filter((p: string) => !!p);
}
