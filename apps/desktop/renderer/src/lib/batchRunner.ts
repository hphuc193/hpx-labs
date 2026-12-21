import { useCallback, useEffect, useRef, useState } from 'react';
import { api, newTaskId, TaskResult } from './api';
import { dirname, joinPath, stem } from './format';
import type { OutputSettings } from '../components/OutputConfig';

export type JobStatus = 'pending' | 'running' | 'success' | 'failed' | 'cancelled' | 'skipped';

export interface BatchJob {
  path: string;
  status: JobStatus;
  progress: number;
  message?: string;
  error?: string;
  outputPath?: string;
  inputSize?: number;
  outputSize?: number;
  durationMs?: number;
  data?: any;
}

export interface JobSpec {
  action: string;
  params: any;
  label?: string;
}

/** Resolve the output directory for a given source file according to OutputSettings. */
export function resolveOutputDir(settings: OutputSettings, sourceFile: string, defaultDir: string): string {
  if (settings.mode === 'source') return dirname(sourceFile) || defaultDir;
  if (settings.mode === 'custom' && settings.customDir) return settings.customDir;
  return defaultDir || dirname(sourceFile);
}

export function outputStem(settings: OutputSettings, sourceFile: string, defaultSuffix: string): string {
  const suffix = settings.suffix !== undefined && settings.suffix !== '' ? settings.suffix : defaultSuffix;
  return `${settings.prefix || ''}${stem(sourceFile)}${suffix}`;
}

export function outputFile(settings: OutputSettings, sourceFile: string, defaultDir: string, defaultSuffix: string, ext: string) {
  return joinPath(resolveOutputDir(settings, sourceFile, defaultDir), `${outputStem(settings, sourceFile, defaultSuffix)}.${ext.replace(/^\./, '')}`);
}

/**
 * Run many independent jobs with bounded concurrency, live per-file progress,
 * cancellation and retry of failures.
 */
export function useBatchRunner() {
  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const stopRef = useRef(false);
  const taskToIndex = useRef(new Map<string, number>());

  useEffect(() => {
    const off = api?.onTaskProgress?.((d) => {
      const idx = taskToIndex.current.get(d.taskId);
      if (idx === undefined) return;
      setJobs((prev) => {
        if (!prev[idx]) return prev;
        const copy = prev.slice();
        copy[idx] = { ...copy[idx], progress: d.progress, message: d.message };
        return copy;
      });
    });
    return () => off?.();
  }, []);

  const reset = useCallback((paths: string[]) => {
    setJobs(paths.map((p) => ({ path: p, status: 'pending', progress: 0 })));
    setFinishedAt(null);
    setStartedAt(null);
  }, []);

  const patch = (idx: number, p: Partial<BatchJob>) =>
    setJobs((prev) => {
      if (!prev[idx]) return prev;
      const copy = prev.slice();
      copy[idx] = { ...copy[idx], ...p };
      return copy;
    });

  /**
   * @param build returns the job spec for a file, or a string to skip it with that reason
   * @param indices which job indices to run (default: all pending)
   */
  const run = useCallback(
    async (
      paths: string[],
      build: (path: string) => JobSpec | string,
      concurrency: number,
      onlyIndices?: number[]
    ): Promise<BatchJob[]> => {
      if (!api) return [];
      stopRef.current = false;
      setRunning(true);
      setStartedAt(Date.now());
      setFinishedAt(null);

      let current: BatchJob[] = [];
      setJobs((prev) => {
        const base = prev.length === paths.length && prev.every((j, i) => j.path === paths[i])
          ? prev
          : paths.map((p) => ({ path: p, status: 'pending' as JobStatus, progress: 0 }));
        current = base.map((j, i) =>
          !onlyIndices || onlyIndices.includes(i) ? { path: j.path, status: 'pending' as JobStatus, progress: 0 } : j
        );
        return current;
      });

      const queue = (onlyIndices || paths.map((_, i) => i)).slice();
      const results: BatchJob[] = [];

      const worker = async () => {
        while (queue.length > 0 && !stopRef.current) {
          const idx = queue.shift()!;
          const path = paths[idx];
          const spec = build(path);
          if (typeof spec === 'string') {
            patch(idx, { status: 'skipped', error: spec });
            continue;
          }
          const taskId = newTaskId();
          taskToIndex.current.set(taskId, idx);
          patch(idx, { status: 'running', progress: 0, error: undefined });
          const t0 = Date.now();
          let res: TaskResult;
          try {
            res = await api!.executeTask({ action: spec.action, params: spec.params, label: spec.label, taskId });
          } catch (e: any) {
            res = { success: false, error: e?.message || String(e) };
          }
          taskToIndex.current.delete(taskId);
          const d = res.data || {};
          const job: BatchJob = {
            path,
            status: res.success ? 'success' : res.cancelled ? 'cancelled' : 'failed',
            progress: 100,
            error: res.success ? undefined : res.error,
            outputPath: d.output_path || (Array.isArray(d.output_files) ? d.output_files[0] : undefined),
            inputSize: d.input_size,
            outputSize: d.output_size,
            durationMs: Date.now() - t0,
            data: d
          };
          results[idx] = job;
          patch(idx, job);
        }
      };

      const n = Math.max(1, Math.min(8, concurrency || 1));
      await Promise.all(Array.from({ length: n }, worker));

      if (stopRef.current) {
        setJobs((prev) => prev.map((j) => (j.status === 'pending' ? { ...j, status: 'cancelled' } : j)));
      }
      setRunning(false);
      setFinishedAt(Date.now());
      return results.filter(Boolean);
    },
    []
  );

  const cancel = useCallback(async () => {
    stopRef.current = true;
    const ids = Array.from(taskToIndex.current.keys());
    await Promise.all(ids.map((id) => api?.cancelTask(id)));
  }, []);

  return { jobs, setJobs, running, run, cancel, reset, startedAt, finishedAt };
}

export function summarize(jobs: BatchJob[]) {
  const done = jobs.filter((j) => j.status === 'success');
  const inBytes = done.reduce((s, j) => s + (j.inputSize || 0), 0);
  const outBytes = done.reduce((s, j) => s + (j.outputSize || 0), 0);
  return {
    total: jobs.length,
    success: done.length,
    failed: jobs.filter((j) => j.status === 'failed').length,
    cancelled: jobs.filter((j) => j.status === 'cancelled').length,
    skipped: jobs.filter((j) => j.status === 'skipped').length,
    finished: jobs.filter((j) => !['pending', 'running'].includes(j.status)).length,
    inBytes,
    outBytes,
    saved: inBytes > 0 && outBytes > 0 ? inBytes - outBytes : 0
  };
}

export function downloadCsv(filename: string, rows: (string | number | undefined)[][]) {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\ufeff' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
