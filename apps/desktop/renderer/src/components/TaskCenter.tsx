import React, { useEffect, useRef, useState } from 'react';
import { Activity, X, CheckCircle2, XCircle, Ban, FolderOpen, Clock } from 'lucide-react';
import { useAppState } from '../contexts/AppStateContext';
import { useI18n } from '../contexts/I18nContext';
import { actionLabel } from '../lib/toolRegistry';
import { formatDuration, relativeTime } from '../lib/format';
import { api } from '../lib/api';

/** Header button + popover listing running/queued tasks with live progress & cancel. */
export const TaskCenter: React.FC = () => {
  const { activeTasks, history, cancelTask, cancelAll, navigate } = useAppState();
  const { t, language } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [, forceTick] = useState(0);

  const visible = activeTasks.filter((a) => !a.silent);
  const running = visible.filter((a) => a.status === 'running').length;
  const recent = history.slice(0, 5);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    const tick = setInterval(() => forceTick((x) => x + 1), 1000);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      clearInterval(tick);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('taskcenter.title')}
        aria-expanded={open}
        title={t('taskcenter.title')}
        className={`relative flex items-center gap-1.5 h-7 px-2 rounded-md border border-default transition-colors cursor-pointer ${
          visible.length > 0 ? 'text-primary bg-surface' : 'text-muted hover:text-primary hover:bg-surface-hover'
        }`}
      >
        <Activity className={`w-3.5 h-3.5 ${running > 0 ? 'animate-pulse' : ''}`} />
        {visible.length > 0 && <span className="text-[11px] font-mono font-semibold">{visible.length}</span>}
      </button>

      {open && (
        <div className="absolute right-0 top-9 w-[380px] bg-surface border border-default rounded-xl shadow-2xl z-50 overflow-hidden animate-pop-in">
          <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-default">
            <div>
              <p className="text-xs font-semibold text-primary">{t('taskcenter.title')}</p>
              <p className="text-[10px] text-muted">
                {visible.length > 0
                  ? t('taskcenter.summary', { running, queued: visible.length - running })
                  : t('taskcenter.idle')}
              </p>
            </div>
            {visible.length > 1 && (
              <button
                onClick={() => cancelAll()}
                className="text-[11px] px-2 py-1 rounded-md text-[var(--danger)] hover:bg-surface-hover cursor-pointer"
              >
                {t('taskcenter.cancel_all')}
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-subtle">
            {visible.map((task) => {
              const elapsed = Date.now() - (task.startedAt || task.startTime);
              return (
                <div key={task.id} className="px-3.5 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-primary truncate">
                        {task.label || actionLabel(task.action, language)}
                      </p>
                      <p className="text-[10px] text-muted truncate">
                        {task.status === 'queued'
                          ? t('taskcenter.queued')
                          : task.message || `${t('common.processing')} · ${formatDuration(elapsed)}`}
                      </p>
                    </div>
                    <button
                      onClick={() => cancelTask(task.id)}
                      title={t('action.cancel')}
                      aria-label={t('action.cancel')}
                      className="p-1 rounded text-muted hover:text-[var(--danger)] hover:bg-surface-hover cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="h-1 rounded-full bg-subtle overflow-hidden">
                    {task.status === 'running' && task.progress > 0 ? (
                      <div className="h-full bg-accent transition-all duration-300" style={{ width: `${task.progress}%` }} />
                    ) : task.status === 'running' ? (
                      <div className="h-full w-1/3 bg-accent animate-indeterminate" />
                    ) : null}
                  </div>
                </div>
              );
            })}

            {visible.length === 0 && recent.length === 0 && (
              <div className="p-6 text-center text-[11px] text-muted">{t('taskcenter.empty')}</div>
            )}

            {visible.length === 0 &&
              recent.map((r) => (
                <div key={r.id} className="px-3.5 py-2 flex items-center gap-2.5">
                  {r.status === 'succeeded' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
                  ) : r.status === 'cancelled' ? (
                    <Ban className="w-3.5 h-3.5 text-muted shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[var(--danger)] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] text-primary truncate">{r.label || actionLabel(r.action, language)}</p>
                    <p className="text-[10px] text-muted">
                      {relativeTime(r.startTime, language)} · {formatDuration(r.durationMs)}
                    </p>
                  </div>
                  {r.outputFiles?.[0] && (
                    <button
                      onClick={() => api?.revealFile(r.outputFiles![0])}
                      title={t('action.open_folder')}
                      className="p-1 rounded text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
          </div>

          <button
            onClick={() => {
              setOpen(false);
              navigate('history');
            }}
            className="w-full px-3.5 py-2 text-[11px] text-secondary hover:text-primary hover:bg-surface-hover border-t border-default flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Clock className="w-3 h-3" />
            {t('taskcenter.view_history')}
          </button>
        </div>
      )}
    </div>
  );
};
