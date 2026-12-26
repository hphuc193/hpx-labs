import { api, newTaskId } from '../lib/api';
import { basename, dirname, joinPath, stem } from '../lib/format';
import { buildParams, defaults, outputExt } from '../lib/toolSpecs';
import { actionLabel, QuickAction, specOf, toolOf, usable } from './config';

export interface QuickJob {
  id: string;
  label: string;
  total: number;
  finished: number;
  /** 0 to 100 over all files */
  progress: number;
  status: 'running' | 'done' | 'failed' | 'cancelled';
  outputs: string[];
  inBytes: number;
  outBytes: number;
  text: string;
  errors: string[];
  skipped: number;
}

interface Options {
  lang: 'vi' | 'en';
  parallel: number;
  outputDir: (file: string) => string;
  onChange: (job: QuickJob) => void;
}

const live = new Map<string, Set<string>>();
const stopped = new Set<string>();

export function cancelQuick(jobId: string) {
  stopped.add(jobId);
  live.get(jobId)?.forEach((t) => api?.cancelTask(t));
}

async function freeFolder(base: string, used: Set<string>): Promise<string> {
  let dir = base;
  for (let n = 1; n < 500; n++) {
    const st = await api!.statFiles([dir]);
    if (!used.has(dir.toLowerCase()) && !st[0]?.exists) break;
    dir = `${base} (${n})`;
  }
  used.add(dir.toLowerCase());
  return dir;
}

/** Run one action over the dropped files. Never throws; problems end up in job.errors. */
export async function runQuick(action: QuickAction, files: string[], o: Options): Promise<QuickJob> {
  const spec = specOf(action);
  const list = usable(action, files);
  const targets = spec.multiKey ? list.slice(0, 1) : list;
  const job: QuickJob = {
    id: newTaskId(),
    label: actionLabel(action, o.lang),
    total: targets.length,
    finished: 0,
    progress: 0,
    status: 'running',
    outputs: [],
    inBytes: 0,
    outBytes: 0,
    text: '',
    errors: [],
    skipped: files.length - list.length
  };
  const emit = () => o.onChange({ ...job, outputs: job.outputs.slice(), errors: job.errors.slice() });
  const part = new Map<string, number>();
  const tasks = new Set<string>();
  live.set(job.id, tasks);
  emit();

  const update = () => {
    let sum = job.finished * 100;
    part.forEach((v) => (sum += v));
    job.progress = job.total ? sum / job.total : 0;
    emit();
  };
  const off = api?.onTaskProgress((p) => {
    if (!part.has(p.taskId)) return;
    part.set(p.taskId, p.progress);
    update();
  });

  try {
    // Saved options may be older than the tool: start from today's defaults
    const values = { ...defaults(spec), ...action.values };
    const base = buildParams(spec, values, o.lang);
    const used = new Set<string>();
    const queue = targets.slice();
    const worker = async () => {
      for (let f = queue.shift(); f !== undefined && !stopped.has(job.id); f = queue.shift()) {
        const params: any = { ...base };
        if (spec.multiKey) params[spec.multiKey] = list;
        else params[spec.inputKey || 'input_path'] = f;
        const name = joinPath(o.outputDir(f), stem(f) + (spec.dir ? spec.suffix || '_files' : spec.suffix));
        if (spec.dir) params.output_dir = await freeFolder(name, used);
        else if (spec.ext) {
          const ext = outputExt(spec, values, f);
          let out = `${name}.${ext}`;
          for (let n = 1; used.has(out.toLowerCase()); n++) out = `${name} (${n}).${ext}`;
          used.add(out.toLowerCase());
          params.output_path = out;
        }
        const taskId = newTaskId();
        tasks.add(taskId);
        part.set(taskId, 0);
        const label = `${toolOf(action).name[o.lang]}: ${basename(f)}${spec.multiKey && list.length > 1 ? ` +${list.length - 1}` : ''}`;
        const r = await api!.executeTask({ action: spec.action, params, label, taskId });
        tasks.delete(taskId);
        part.delete(taskId);
        job.finished++;
        if (r.success) {
          const d: any = r.data || {};
          job.outputs.push(...(d.output_files?.length ? d.output_files : [d.output_path || d.extract_dir].filter(Boolean)));
          job.inBytes += d.input_size || 0;
          job.outBytes += d.output_size || 0;
          if (d.text) job.text += (job.text ? '\n\n' : '') + d.text;
        } else if (!r.cancelled) job.errors.push(`${basename(f)}: ${(r.error || 'Error').split('\n')[0]}`);
        update();
      }
    };
    await Promise.all(Array.from({ length: spec.serial ? 1 : Math.max(1, Math.min(4, o.parallel)) }, worker));
  } catch (e: any) {
    job.errors.push(e?.message || String(e));
  }
  off?.();
  live.delete(job.id);
  const cancelled = stopped.delete(job.id);
  job.progress = 100;
  job.status = job.outputs.length || job.text ? 'done' : cancelled ? 'cancelled' : job.errors.length ? 'failed' : 'done';
  emit();
  return job;
}

/** Results go next to the source, except for temporary files (screenshots, web pictures). */
export function outputDirFor(file: string, mode: 'source' | 'default', stash: string, fallback: string): string {
  const dir = dirname(file);
  if (mode === 'default' || (stash && dir.toLowerCase() === stash.toLowerCase())) return fallback || dir;
  return dir;
}
