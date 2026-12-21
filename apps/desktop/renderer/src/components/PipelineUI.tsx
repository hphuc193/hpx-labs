import React from 'react';
import { CheckCircle2, XCircle, Ban, Clock, Loader2, MinusCircle, FolderOpen, ExternalLink } from 'lucide-react';
import { ParamDef } from '../lib/pipelineSteps';
import { BatchJob, summarize } from '../lib/batchRunner';
import { useI18n } from '../contexts/I18nContext';
import { api } from '../lib/api';
import { basename, formatBytes, formatDuration } from '../lib/format';

/** Renders inputs for a list of parameter definitions. */
export const ParamsEditor: React.FC<{
  defs: ParamDef[];
  values: Record<string, any>;
  onChange: (values: Record<string, any>) => void;
  hide?: (def: ParamDef, values: Record<string, any>) => boolean;
}> = ({ defs, values, onChange, hide }) => {
  const { language } = useI18n();
  const uid = React.useId();
  if (defs.length === 0) return null;
  const set = (k: string, v: any) => onChange({ ...values, [k]: v });
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2.5">
      {defs
        .filter((d) => !hide || !hide(d, values))
        .map((d) => {
          const id = `${uid}_${d.key}`;
          const label = d.label[language];
          if (d.type === 'checkbox') {
            return (
              <label key={d.key} className="flex items-center gap-2 text-xs text-secondary cursor-pointer self-end pb-1.5">
                <input type="checkbox" checked={!!values[d.key]} onChange={(e) => set(d.key, e.target.checked)} className="accent-[var(--text-primary)]" />
                {label}
              </label>
            );
          }
          return (
            <div key={d.key}>
              <label htmlFor={id} className="field-label">
                {label}
              </label>
              {d.type === 'select' ? (
                <select id={id} value={values[d.key] ?? d.default} onChange={(e) => set(d.key, e.target.value)} className="field">
                  {d.options!.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label[language]}
                    </option>
                  ))}
                </select>
              ) : d.type === 'color' ? (
                <div className="flex gap-2">
                  <input type="color" value={values[d.key] || '#ffffff'} onChange={(e) => set(d.key, e.target.value)} className="h-8 w-10 rounded border border-default bg-transparent cursor-pointer" />
                  <input id={id} type="text" value={values[d.key] || ''} onChange={(e) => set(d.key, e.target.value)} className="field font-mono" />
                </div>
              ) : d.type === 'number' ? (
                <input
                  id={id}
                  type="number"
                  value={values[d.key] ?? ''}
                  min={d.min}
                  max={d.max}
                  step={d.step || 1}
                  onChange={(e) => set(d.key, e.target.value === '' ? '' : Number(e.target.value))}
                  className="field font-mono"
                />
              ) : (
                <input
                  id={id}
                  type={d.type === 'password' ? 'password' : 'text'}
                  value={values[d.key] ?? ''}
                  placeholder={d.placeholder}
                  onChange={(e) => set(d.key, e.target.value)}
                  className="field"
                />
              )}
            </div>
          );
        })}
    </div>
  );
};

/** Hide size params that don't apply to the chosen resize mode. */
export const hideIrrelevantParams = (d: ParamDef, v: Record<string, any>) => {
  if (d.key === 'percent') return v.mode !== 'percent';
  if (d.key === 'width' || d.key === 'height') return v.mode === 'percent';
  return false;
};

const StatusIcon: React.FC<{ s: BatchJob['status'] }> = ({ s }) => {
  switch (s) {
    case 'success':
      return <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />;
    case 'failed':
      return <XCircle className="w-3.5 h-3.5 text-[var(--danger)] shrink-0" />;
    case 'cancelled':
      return <Ban className="w-3.5 h-3.5 text-muted shrink-0" />;
    case 'skipped':
      return <MinusCircle className="w-3.5 h-3.5 text-muted shrink-0" />;
    case 'running':
      return <Loader2 className="w-3.5 h-3.5 text-primary animate-spin shrink-0" />;
    default:
      return <Clock className="w-3.5 h-3.5 text-disabled shrink-0" />;
  }
};

/** Live job queue with per-file status, progress and output actions. */
export const JobList: React.FC<{ jobs: BatchJob[]; startedAt?: number | null; finishedAt?: number | null }> = ({ jobs, startedAt, finishedAt }) => {
  const { t } = useI18n();
  if (jobs.length === 0) return null;
  const s = summarize(jobs);
  const pct = Math.round((s.finished / s.total) * 100);
  const elapsed = startedAt ? (finishedAt || Date.now()) - startedAt : undefined;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex justify-between text-[11px] text-secondary">
          <span>
            {t('batch.progress', { done: s.finished, total: s.total })}
            {s.failed > 0 && <span className="text-[var(--danger)]"> · {t('batch.failed_count', { count: s.failed })}</span>}
            {s.skipped > 0 && <span className="text-muted"> · {t('batch.skipped_count', { count: s.skipped })}</span>}
          </span>
          <span className="font-mono">
            {pct}%{elapsed !== undefined ? ` · ${formatDuration(elapsed)}` : ''}
          </span>
        </div>
        <div className="w-full h-1.5 bg-subtle rounded-full overflow-hidden border border-default">
          <div className="h-full bg-accent transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {finishedAt && s.success > 0 && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-lg bg-subtle border border-default">
            <p className="text-[10px] text-muted">{t('result.input')}</p>
            <p className="text-xs font-mono font-semibold text-primary">{formatBytes(s.inBytes)}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-subtle border border-default">
            <p className="text-[10px] text-muted">{t('result.output')}</p>
            <p className="text-xs font-mono font-semibold text-primary">{formatBytes(s.outBytes)}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-subtle border border-default">
            <p className="text-[10px] text-muted">{t('result.saved_percent')}</p>
            <p className={`text-xs font-mono font-semibold ${s.saved > 0 ? 'text-[var(--success)]' : 'text-primary'}`}>
              {s.saved > 0 ? `${formatBytes(s.saved)} (${Math.round((s.saved / s.inBytes) * 100)}%)` : '—'}
            </p>
          </div>
        </div>
      )}

      <div className="max-h-72 overflow-y-auto border border-default rounded-lg bg-subtle divide-y divide-subtle">
        {jobs.map((job) => (
          <div key={job.path} className="px-3 py-2 text-xs space-y-1">
            <div className="flex items-center gap-2.5">
              <StatusIcon s={job.status} />
              <span className="font-mono text-[11px] text-primary truncate flex-1" title={job.path}>
                {basename(job.path)}
              </span>
              {job.status === 'success' && job.inputSize !== undefined && job.outputSize !== undefined && (
                <span className="text-[10px] text-muted font-mono shrink-0">
                  {formatBytes(job.inputSize)} → {formatBytes(job.outputSize)}
                </span>
              )}
              {job.durationMs !== undefined && job.status !== 'pending' && (
                <span className="text-[10px] text-muted shrink-0">{formatDuration(job.durationMs)}</span>
              )}
              {job.outputPath && (
                <div className="flex gap-0.5 shrink-0">
                  <button onClick={() => api?.openFile(job.outputPath!)} title={t('action.open')} className="p-1 rounded text-muted hover:text-primary hover:bg-surface-hover cursor-pointer">
                    <ExternalLink className="w-3 h-3" />
                  </button>
                  <button onClick={() => api?.revealFile(job.outputPath!)} title={t('action.open_folder')} className="p-1 rounded text-muted hover:text-primary hover:bg-surface-hover cursor-pointer">
                    <FolderOpen className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
            {job.status === 'running' && (
              <div className="pl-6 space-y-0.5">
                <div className="h-1 rounded-full bg-surface overflow-hidden">
                  {job.progress > 0 ? (
                    <div className="h-full bg-accent transition-all" style={{ width: `${job.progress}%` }} />
                  ) : (
                    <div className="h-full w-1/3 bg-accent animate-indeterminate" />
                  )}
                </div>
                {job.message && <p className="text-[10px] text-muted truncate">{job.message}</p>}
              </div>
            )}
            {(job.status === 'failed' || job.status === 'skipped') && job.error && (
              <p className={`pl-6 text-[10px] font-mono break-all ${job.status === 'failed' ? 'text-[var(--danger)]' : 'text-muted'}`}>
                {job.error.split('\n')[0]}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
