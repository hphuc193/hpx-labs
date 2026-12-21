import React, { useMemo, useState } from 'react';
import {
  Clock,
  Trash2,
  CheckCircle2,
  XCircle,
  Ban,
  FolderOpen,
  ExternalLink,
  Search,
  Download,
  ChevronDown,
  ChevronRight,
  X
} from 'lucide-react';
import { TaskRecord } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { useAppState } from '../contexts/AppStateContext';
import { useToast } from '../contexts/ToastContext';
import { Button } from '../components/ui/Button';
import { actionGroup, actionLabel } from '../lib/toolRegistry';
import { basename, formatBytes, formatDuration, fuzzyMatch, relativeTime } from '../lib/format';
import { api } from '../lib/api';

type StatusFilter = 'all' | 'succeeded' | 'failed' | 'cancelled';

const GROUP_LABELS: Record<string, { vi: string; en: string }> = {
  image: { vi: 'Ảnh', en: 'Image' },
  pdf: { vi: 'PDF', en: 'PDF' },
  media: { vi: 'Video', en: 'Video' },
  audio: { vi: 'Âm thanh', en: 'Audio' },
  file: { vi: 'Tệp', en: 'Files' },
  dev: { vi: 'Lập trình', en: 'Dev' },
  pipeline: { vi: 'Quy trình', en: 'Workflow' }
};

export const TaskHistoryScreen: React.FC = () => {
  const { t, language } = useI18n();
  const { history, clearHistory, deleteHistoryItem } = useAppState();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [group, setGroup] = useState<string>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [limit, setLimit] = useState(100);

  const groups = useMemo(() => Array.from(new Set(history.map((h) => actionGroup(h.action)))), [history]);

  const filtered = useMemo(
    () =>
      history.filter((h) => {
        if (status !== 'all' && h.status !== status) return false;
        if (group !== 'all' && actionGroup(h.action) !== group) return false;
        if (query.trim()) {
          const hay = `${h.label || ''} ${actionLabel(h.action, language)} ${h.action} ${(h.outputFiles || []).join(' ')} ${h.error || ''}`;
          if (!fuzzyMatch(hay, query)) return false;
        }
        return true;
      }),
    [history, status, group, query, language]
  );

  const counts = useMemo(
    () => ({
      all: history.length,
      succeeded: history.filter((h) => h.status === 'succeeded').length,
      failed: history.filter((h) => h.status === 'failed').length,
      cancelled: history.filter((h) => h.status === 'cancelled').length
    }),
    [history]
  );

  const exportCsv = async () => {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['time', 'action', 'label', 'status', 'duration_ms', 'input_bytes', 'output_bytes', 'output', 'error'].join(','),
      ...filtered.map((h) =>
        [
          new Date(h.startTime).toISOString(),
          h.action,
          h.label || '',
          h.status,
          h.durationMs ?? '',
          h.inputSize ?? '',
          h.outputSize ?? '',
          (h.outputFiles || []).join(' | '),
          (h.error || '').replace(/\s+/g, ' ').slice(0, 300)
        ]
          .map(esc)
          .join(',')
      )
    ];
    const blob = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hpx_history_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ kind: 'success', title: t('history.exported'), message: `${filtered.length} ${t('history.rows')}` });
  };

  const StatusIcon: React.FC<{ s: TaskRecord['status'] }> = ({ s }) =>
    s === 'succeeded' ? (
      <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
    ) : s === 'failed' ? (
      <XCircle className="w-4 h-4 text-[var(--danger)] shrink-0" />
    ) : s === 'cancelled' ? (
      <Ban className="w-4 h-4 text-muted shrink-0" />
    ) : (
      <div className="w-4 h-4 rounded-full border-2 border-[var(--text-primary)] border-t-transparent animate-spin shrink-0" />
    );

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      <div className="flex justify-between items-start gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
            <Clock className="w-5 h-5" />
            <span>{t('history.title')}</span>
          </h1>
          <p className="text-secondary text-xs mt-1">{t('history.subtitle')}</p>
        </div>
        {history.length > 0 && (
          <div className="flex gap-2 shrink-0">
            <Button variant="outline" onClick={exportCsv} icon={<Download className="w-3.5 h-3.5" />}>
              {t('history.export_csv')}
            </Button>
            <Button
              variant="danger"
              onClick={() => window.confirm(t('history.confirm_clear')) && clearHistory()}
              icon={<Trash2 className="w-3.5 h-3.5" />}
            >
              {t('history.clear_all')}
            </Button>
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <div className="p-16 text-center rounded-xl bg-surface border border-default space-y-3">
          <Clock className="w-10 h-10 text-muted mx-auto" />
          <h3 className="text-sm font-medium text-primary">{t('history.empty')}</h3>
          <p className="text-xs text-muted">{t('history.empty_desc')}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('history.search_placeholder')}
                className="field pl-9"
              />
            </div>
            <div className="flex gap-1 p-0.5 rounded-lg bg-subtle border border-default" role="tablist">
              {(['all', 'succeeded', 'failed', 'cancelled'] as StatusFilter[]).map((s) => (
                <button
                  key={s}
                  role="tab"
                  aria-selected={status === s}
                  onClick={() => setStatus(s)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                    status === s ? 'bg-surface text-primary border border-default' : 'text-muted hover:text-primary border border-transparent'
                  }`}
                >
                  {t(`history.status_${s}`)} <span className="font-mono opacity-70">{counts[s]}</span>
                </button>
              ))}
            </div>
            <select value={group} onChange={(e) => setGroup(e.target.value)} className="field md:w-40" aria-label="Group">
              <option value="all">{t('all.filter_all')}</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {GROUP_LABELS[g]?.[language] || g}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="text-xs text-muted text-center py-10">{t('palette.no_results')}</p>
          ) : (
            <div className="bg-surface rounded-xl border border-default divide-y divide-subtle overflow-hidden">
              {filtered.slice(0, limit).map((task) => {
                const isOpen = expanded === task.id;
                const out = task.outputFiles?.[0];
                return (
                  <div key={task.id} className="text-xs">
                    <div className="p-3 px-4 flex items-center justify-between gap-3 hover:bg-surface-hover transition-colors group">
                      <button
                        onClick={() => setExpanded(isOpen ? null : task.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        aria-expanded={isOpen}
                      >
                        {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />}
                        <StatusIcon s={task.status} />
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-medium text-primary truncate">{task.label || actionLabel(task.action, language)}</p>
                          <p className="text-muted text-[11px] truncate">
                            {relativeTime(task.startTime, language)} · {formatDuration(task.durationMs)}
                            {task.inputSize !== undefined && task.outputSize !== undefined
                              ? ` · ${formatBytes(task.inputSize)} → ${formatBytes(task.outputSize)}`
                              : ''}
                            {out ? ` · ${basename(out)}` : ''}
                          </p>
                          {task.error && !isOpen && (
                            <p className="text-[var(--danger)] font-mono text-[11px] truncate">{task.error.split('\n')[0]}</p>
                          )}
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {out && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => api?.openFile(out)} icon={<ExternalLink className="w-3.5 h-3.5" />} title={t('action.open')} />
                            <Button size="sm" variant="ghost" onClick={() => api?.revealFile(out)} icon={<FolderOpen className="w-3.5 h-3.5" />} title={t('action.open_folder')} />
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteHistoryItem(task.id)}
                          icon={<X className="w-3.5 h-3.5" />}
                          title={t('action.remove')}
                          className="opacity-0 group-hover:opacity-100"
                        />
                      </div>
                    </div>
                    {isOpen && (
                      <div className="px-4 pb-3 pl-14 space-y-2 animate-fade-in">
                        <p className="text-[11px] text-muted">
                          <span className="font-mono">{task.action}</span> · {new Date(task.startTime).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}
                        </p>
                        {task.error && (
                          <pre className="text-[11px] font-mono text-[var(--danger)] bg-subtle border border-default rounded-lg p-2.5 whitespace-pre-wrap break-all max-h-40 overflow-auto selectable">
                            {task.error}
                          </pre>
                        )}
                        {task.outputFiles && task.outputFiles.length > 0 && (
                          <div className="space-y-1">
                            {task.outputFiles.slice(0, 8).map((f) => (
                              <button
                                key={f}
                                onClick={() => api?.revealFile(f)}
                                className="block text-left font-mono text-[11px] text-secondary hover:text-primary truncate max-w-full cursor-pointer"
                              >
                                {f}
                              </button>
                            ))}
                            {task.outputFiles.length > 8 && <p className="text-[11px] text-muted">+{task.outputFiles.length - 8}</p>}
                          </div>
                        )}
                        <pre className="text-[10px] font-mono text-muted bg-subtle border border-default rounded-lg p-2.5 whitespace-pre-wrap break-all max-h-40 overflow-auto selectable">
                          {JSON.stringify(task.params, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {filtered.length > limit && (
            <div className="text-center">
              <Button variant="outline" onClick={() => setLimit((l) => l + 100)}>
                {t('history.load_more', { count: filtered.length - limit })}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
