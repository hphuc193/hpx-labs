import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Zap,
  FileType2,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Ban,
  Star,
  X,
  FolderOpen,
  TrendingDown,
  Activity,
  ShieldCheck,
  FileStack
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useAppState, useNavIntent } from '../contexts/AppStateContext';
import { FileBadge } from '../components/FileBadge';
import { Logo } from '../components/Logo';
import { TOOLS, FEATURED, getTool, suggestToolsForFiles, actionLabel, ToolDef } from '../lib/toolRegistry';
import { api, pathsFromDrop, AppInfo } from '../lib/api';
import { basename, formatBytes, formatDuration, relativeTime } from '../lib/format';

const ToolTile: React.FC<{ tool: ToolDef; onOpen: () => void; isFav: boolean; onToggleFav: () => void }> = ({
  tool,
  onOpen,
  isFav,
  onToggleFav
}) => {
  const { language } = useI18n();
  const Icon = tool.icon;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className="group relative p-3.5 rounded-xl bg-surface hover:bg-surface-hover border border-default hover:border-hover transition-all cursor-pointer flex items-start gap-3"
    >
      <div className="w-8 h-8 rounded-lg bg-subtle border border-default flex items-center justify-center shrink-0" style={{ color: `var(--tone-${tool.group})` }}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1 pr-5">
        <p className="text-xs font-semibold text-primary truncate">{tool.name[language]}</p>
        <p className="text-[11px] text-muted line-clamp-1 mt-0.5">{tool.desc[language]}</p>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleFav();
        }}
        aria-label={isFav ? 'Unpin' : 'Pin'}
        className={`absolute top-2.5 right-2.5 p-0.5 rounded cursor-pointer transition-opacity ${
          isFav ? 'opacity-100 text-[var(--warning)]' : 'opacity-0 group-hover:opacity-100 text-muted hover:text-primary'
        }`}
      >
        <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
};

export const HomeScreen: React.FC = () => {
  const { t, language } = useI18n();
  const { settings, updateSettings, toggleFavorite } = useSettings();
  const { navigate, history } = useAppState();
  const [dragOver, setDragOver] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState<string[]>([]);
  const [info, setInfo] = useState<AppInfo | null>(null);

  useNavIntent('home', (intent) => {
    if (intent.files?.length) setDroppedFiles(intent.files);
  });

  useEffect(() => {
    api?.getAppInfo?.().then(setInfo).catch(() => {});
  }, []);

  const openTool = (tool: ToolDef, files?: string[]) => {
    navigate(tool.screen, { tab: tool.tab, files });
    const next = [tool.id, ...(settings.recentTools || []).filter((r) => r !== tool.id)].slice(0, 8);
    updateSettings({ recentTools: next });
  };

  const suggestions = useMemo(() => suggestToolsForFiles(droppedFiles), [droppedFiles]);

  const favorites = (settings.favorites || []).map(getTool).filter(Boolean) as ToolDef[];
  const recents = (settings.recentTools || [])
    .map(getTool)
    .filter((x): x is ToolDef => !!x && !(settings.favorites || []).includes(x.id))
    .slice(0, 4);

  const stats = useMemo(() => {
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    const today = history.filter((h) => h.startTime > dayAgo);
    const finished = history.filter((h) => h.status === 'succeeded' || h.status === 'failed');
    const ok = finished.filter((h) => h.status === 'succeeded').length;
    const saved = history.reduce((s, h) => {
      if (h.status === 'succeeded' && h.inputSize && h.outputSize !== undefined && h.outputSize < h.inputSize) {
        return s + (h.inputSize - h.outputSize);
      }
      return s;
    }, 0);
    return {
      today: today.length,
      successRate: finished.length ? Math.round((ok / finished.length) * 100) : null,
      saved,
      total: history.length
    };
  }, [history]);

  const newTools = FEATURED.map(getTool).filter(Boolean) as ToolDef[];

  return (
    <div className="space-y-7 max-w-5xl mx-auto pb-12">
      {/* Hero */}
      <div className="p-6 rounded-2xl bg-surface border border-default flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-subtle border border-default flex items-center justify-center shrink-0">
            <Logo size={36} />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">HPX labs</h1>
              <span className="px-2 py-0.5 rounded-full bg-subtle border border-default text-[10px] font-mono text-muted font-medium">
                {info ? `v${info.version}` : ''}
              </span>
            </div>
            <p className="text-secondary text-xs sm:text-sm font-medium leading-snug">{t('home.hero_line1')}</p>
            <p className="text-muted text-[11px] sm:text-xs leading-snug flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> {t('home.hero_line2')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
          <Button variant="primary" size="md" onClick={() => navigate('office')} icon={<FileType2 className="w-3.5 h-3.5" />} className="flex-1 sm:flex-none">
            {t('nav.office')}
          </Button>
          <Button variant="outline" size="md" onClick={() => navigate('batch')} icon={<Zap className="w-3.5 h-3.5" />} className="flex-1 sm:flex-none">
            {t('home.quick_batch')}
          </Button>
          <Button variant="outline" size="md" onClick={() => navigate('workflow')} icon={<Sparkles className="w-3.5 h-3.5" />} className="flex-1 sm:flex-none">
            {t('home.quick_workflow')}
          </Button>
        </div>
      </div>

      {/* Smart Drop */}
      <section aria-label={t('home.smart_drop')}>
        {droppedFiles.length === 0 ? (
          <div
            role="button"
            tabIndex={0}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const files = pathsFromDrop(e);
              if (files.length) setDroppedFiles(files);
            }}
            onClick={async () => {
              const res = await api?.pickFiles({ properties: ['openFile', 'multiSelections'] });
              if (res && !res.canceled && res.filePaths.length) setDroppedFiles(res.filePaths);
            }}
            className={`border border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
              dragOver ? 'border-[var(--text-primary)] bg-surface-hover scale-[1.005]' : 'border-default hover:border-hover bg-subtle'
            }`}
          >
            <div className="max-w-md mx-auto space-y-2.5">
              <div className="flex justify-center items-end gap-1.5 pb-1">
                {['docx', 'xlsx', 'pdf', 'png', 'mp4', 'mp3'].map((e) => (
                  <FileBadge key={e} ext={e} size={28} />
                ))}
              </div>
              <h3 className="text-xs font-semibold text-primary">{t('home.smart_drop')}</h3>
              <p className="text-[11px] text-muted">{t('home.smart_drop_desc')}</p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-default bg-surface overflow-hidden animate-fade-in">
            <div className="px-4 py-3 bg-subtle border-b border-default flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileStack className="w-4 h-4 text-secondary shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-primary">
                    {t('home.files_ready', { count: droppedFiles.length })}
                  </p>
                  <p className="text-[11px] text-muted truncate">
                    {droppedFiles.slice(0, 4).map(basename).join(', ')}
                    {droppedFiles.length > 4 ? ` +${droppedFiles.length - 4}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDroppedFiles([])}
                aria-label={t('action.clear')}
                className="p-1 rounded text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              {suggestions.length === 0 ? (
                <p className="text-xs text-muted">{t('home.no_suggestions')}</p>
              ) : (
                <>
                  <p className="text-[11px] text-muted mb-2.5">{t('home.choose_tool')}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {suggestions.map((tool) => {
                      const Icon = tool.icon;
                      return (
                        <button
                          key={tool.id}
                          onClick={() => {
                            openTool(tool, droppedFiles);
                            setDroppedFiles([]);
                          }}
                          className="p-2.5 rounded-lg border border-default hover:border-hover bg-subtle hover:bg-surface-hover text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                        >
                          <span style={{ color: `var(--tone-${tool.group})` }}>
                            <Icon className="w-4 h-4 shrink-0" />
                          </span>
                          <span className="text-[11px] font-medium text-primary truncate">{tool.name[language]}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Stats */}
      {stats.total > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: Activity, label: t('home.stat_today'), value: String(stats.today) },
            { icon: CheckCircle2, label: t('home.stat_success'), value: stats.successRate === null ? '-' : `${stats.successRate}%` },
            { icon: TrendingDown, label: t('home.stat_saved'), value: formatBytes(stats.saved) },
            { icon: FileStack, label: t('home.stat_total'), value: String(stats.total) }
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="p-3.5 rounded-xl bg-surface border border-default">
                <div className="flex items-center gap-1.5 text-[11px] text-muted">
                  <Icon className="w-3.5 h-3.5" />
                  {s.label}
                </div>
                <p className="text-lg font-semibold text-primary mt-1 tracking-tight tabular-nums">{s.value}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Favorites */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-secondary flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5" /> {t('home.favorites')}
          </h2>
          <button onClick={() => navigate('all')} className="text-xs text-primary hover:text-muted flex items-center gap-1 font-medium cursor-pointer">
            <span>{t('action.view_all')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {favorites.length === 0 ? (
          <p className="text-[11px] text-muted p-4 rounded-xl border border-dashed border-default">{t('home.favorites_empty')}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {favorites.map((tool) => (
              <ToolTile key={tool.id} tool={tool} onOpen={() => openTool(tool)} isFav onToggleFav={() => toggleFavorite(tool.id)} />
            ))}
          </div>
        )}
      </section>

      {recents.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-secondary">{t('home.recent_tools')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {recents.map((tool) => (
              <ToolTile key={tool.id} tool={tool} onOpen={() => openTool(tool)} isFav={false} onToggleFav={() => toggleFavorite(tool.id)} />
            ))}
          </div>
        </section>
      )}

      {/* What's new */}
      {newTools.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-secondary flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> {t('home.whats_new')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {newTools.map((tool) => (
              <ToolTile
                key={tool.id}
                tool={tool}
                onOpen={() => openTool(tool)}
                isFav={(settings.favorites || []).includes(tool.id)}
                onToggleFav={() => toggleFavorite(tool.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recent tasks */}
      {history.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-secondary">{t('home.recent_tasks')}</h2>
            <button onClick={() => navigate('history')} className="text-xs text-primary hover:text-muted font-medium cursor-pointer">
              {t('action.view_all')}
            </button>
          </div>
          <div className="bg-surface rounded-xl border border-default divide-y divide-subtle overflow-hidden">
            {history.slice(0, 5).map((task) => (
              <div key={task.id} className="p-3 px-4 flex items-center justify-between gap-3 text-xs hover:bg-surface-hover transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  {task.status === 'succeeded' ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
                  ) : task.status === 'cancelled' ? (
                    <Ban className="w-4 h-4 text-muted shrink-0" />
                  ) : task.status === 'failed' ? (
                    <XCircle className="w-4 h-4 text-[var(--danger)] shrink-0" />
                  ) : (
                    <div className="w-4 h-4 rounded-full border-2 border-[var(--text-primary)] border-t-transparent animate-spin shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-primary truncate font-medium">{task.label || actionLabel(task.action, language)}</p>
                    <p className="text-[11px] text-muted truncate">
                      {relativeTime(task.startTime, language)}, {formatDuration(task.durationMs)}
                      {task.outputFiles?.[0] ? `, ${basename(task.outputFiles[0])}` : ''}
                    </p>
                  </div>
                </div>
                {task.outputFiles && task.outputFiles.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => api?.revealFile(task.outputFiles![0])} icon={<FolderOpen className="w-3.5 h-3.5" />}>
                    {t('action.open_folder')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
