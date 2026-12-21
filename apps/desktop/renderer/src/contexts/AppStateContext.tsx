import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { NavItem, TaskRecord } from '../types';
import { api, ActiveTask, newTaskId, TaskResult } from '../lib/api';

export interface NavIntent {
  tab?: string;
  files?: string[];
  /** monotonically increasing so screens can detect a new intent */
  seq: number;
}

interface AppStateContextType {
  screen: NavItem;
  navigate: (screen: NavItem, intent?: { tab?: string; files?: string[] }) => void;
  /** Read & clear the pending intent for a screen (call from the screen's effect). */
  takeIntent: (screen: NavItem) => NavIntent | null;
  intentSeq: number;
  history: TaskRecord[];
  activeTasks: ActiveTask[];
  refreshHistory: () => Promise<void>;
  clearHistory: () => Promise<void>;
  deleteHistoryItem: (id: string) => Promise<void>;
  cancelTask: (id: string) => Promise<void>;
  cancelAll: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextType>(null as any);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<NavItem>('home');
  const [history, setHistory] = useState<TaskRecord[]>([]);
  const [activeTasks, setActiveTasks] = useState<ActiveTask[]>([]);
  const [intentSeq, setIntentSeq] = useState(0);
  const intents = useRef(new Map<NavItem, NavIntent>());
  const seqRef = useRef(0);

  const navigate = useCallback((target: NavItem, intent?: { tab?: string; files?: string[] }) => {
    if (intent && (intent.tab || (intent.files && intent.files.length))) {
      seqRef.current += 1;
      intents.current.set(target, { ...intent, seq: seqRef.current });
      setIntentSeq(seqRef.current);
    }
    setScreen(target);
  }, []);

  const takeIntent = useCallback((target: NavItem) => {
    const it = intents.current.get(target) || null;
    if (it) intents.current.delete(target);
    return it;
  }, []);

  const refreshHistory = useCallback(async () => {
    try {
      const h = await api?.getHistory();
      if (Array.isArray(h)) setHistory(h);
    } catch (e) {}
  }, []);

  useEffect(() => {
    refreshHistory();
    api?.getActiveTasks?.().then((a) => Array.isArray(a) && setActiveTasks(a)).catch(() => {});
    const offHist = api?.onHistoryUpdate?.((rec) => {
      setHistory((prev) => {
        const idx = prev.findIndex((t) => t.id === rec.id);
        if (idx >= 0) {
          const copy = prev.slice();
          copy[idx] = rec;
          return copy;
        }
        return [rec, ...prev].slice(0, 500);
      });
    });
    const offActive = api?.onActiveTasks?.((list) => setActiveTasks(Array.isArray(list) ? list : []));
    return () => {
      offHist?.();
      offActive?.();
    };
  }, [refreshHistory]);

  const clearHistory = useCallback(async () => {
    await api?.clearHistory();
    setHistory([]);
  }, []);

  const deleteHistoryItem = useCallback(async (id: string) => {
    await api?.deleteHistoryItem(id);
    setHistory((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const cancelTask = useCallback(async (id: string) => {
    await api?.cancelTask(id);
  }, []);

  const cancelAll = useCallback(async () => {
    await api?.cancelAllTasks();
  }, []);

  return (
    <AppStateContext.Provider
      value={{
        screen,
        navigate,
        takeIntent,
        intentSeq,
        history,
        activeTasks,
        refreshHistory,
        clearHistory,
        deleteHistoryItem,
        cancelTask,
        cancelAll
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export const useAppState = () => useContext(AppStateContext);

/**
 * Apply navigation intents (preselected tab / files) addressed to a screen.
 * The handler runs on mount and whenever a new intent for this screen arrives.
 */
export function useNavIntent(target: NavItem, handler: (intent: NavIntent) => void) {
  const { takeIntent, intentSeq } = useAppState();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    const it = takeIntent(target);
    if (it) handlerRef.current(it);
  }, [intentSeq, target, takeIntent]);
}

/**
 * Run a worker task with live progress and cancellation.
 * Returns the result; never throws for task-level failures.
 */
export function useTaskRunner() {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const currentId = useRef<string | null>(null);

  useEffect(() => {
    const off = api?.onTaskProgress?.((d) => {
      if (d.taskId === currentId.current) {
        setProgress(d.progress);
        setMessage(d.message);
      }
    });
    return () => off?.();
  }, []);

  const run = useCallback(async <T = any,>(action: string, params: any, label?: string): Promise<TaskResult<T>> => {
    if (!api) return { success: false, error: 'Desktop API không khả dụng (hãy chạy trong ứng dụng Electron).' };
    const taskId = newTaskId();
    currentId.current = taskId;
    setRunning(true);
    setProgress(0);
    setMessage('');
    try {
      return await api.executeTask<T>({ action, params, label, taskId });
    } catch (e: any) {
      return { success: false, error: e?.message || String(e) };
    } finally {
      if (currentId.current === taskId) {
        currentId.current = null;
        setRunning(false);
      }
    }
  }, []);

  const cancel = useCallback(async () => {
    if (currentId.current) await api?.cancelTask(currentId.current);
  }, []);

  return { run, cancel, running, progress, message };
}
