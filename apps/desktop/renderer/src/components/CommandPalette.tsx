import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, CornerDownLeft, Moon, Languages, Trash2, Settings, Clock, Home, Grid, FolderOpen, Keyboard } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useTheme } from '../contexts/ThemeContext';
import { useAppState } from '../contexts/AppStateContext';
import { useSettings } from '../contexts/SettingsContext';
import { TOOLS, TOOL_GROUPS } from '../lib/toolRegistry';
import { fuzzyMatch } from '../lib/format';
import { api } from '../lib/api';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenShortcuts: () => void;
}

interface Command {
  id: string;
  title: string;
  subtitle?: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
  run: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose, onOpenShortcuts }) => {
  const { t, language, setLanguage } = useI18n();
  const { actualTheme, setTheme } = useTheme();
  const { navigate, clearHistory } = useAppState();
  const { settings, updateSettings } = useSettings();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const recentIds: string[] = (settings as any).recentTools || [];

  const commands = useMemo<Command[]>(() => {
    const groupName = (g: string) => TOOL_GROUPS.find((x) => x.id === g)?.name[language] || g;
    const openTool = (toolId: string) => {
      const tool = TOOLS.find((x) => x.id === toolId)!;
      navigate(tool.screen, { tab: tool.tab });
      const next = [toolId, ...recentIds.filter((r) => r !== toolId)].slice(0, 8);
      updateSettings({ recentTools: next } as any);
    };
    const toolCmds: Command[] = TOOLS.map((tool) => ({
      id: `tool:${tool.id}`,
      title: tool.name[language],
      subtitle: tool.desc[language],
      group: groupName(tool.group),
      icon: tool.icon,
      keywords: `${tool.name.vi} ${tool.name.en} ${tool.keywords || ''}`,
      run: () => openTool(tool.id)
    }));
    const actions: Command[] = [
      { id: 'nav:home', title: t('nav.home'), group: t('palette.navigate'), icon: Home, run: () => navigate('home') },
      { id: 'nav:all', title: t('nav.all'), group: t('palette.navigate'), icon: Grid, run: () => navigate('all') },
      { id: 'nav:history', title: t('nav.history'), group: t('palette.navigate'), icon: Clock, keywords: 'history log', run: () => navigate('history') },
      { id: 'nav:settings', title: t('nav.settings'), group: t('palette.navigate'), icon: Settings, keywords: 'settings preferences', run: () => navigate('settings') },
      {
        id: 'act:theme',
        title: actualTheme === 'dark' ? t('palette.theme_light') : t('palette.theme_dark'),
        group: t('palette.actions'),
        icon: Moon,
        keywords: 'theme dark light giao dien',
        run: () => setTheme(actualTheme === 'dark' ? 'light' : 'dark')
      },
      {
        id: 'act:lang',
        title: language === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt',
        group: t('palette.actions'),
        icon: Languages,
        keywords: 'language ngon ngu',
        run: () => setLanguage(language === 'vi' ? 'en' : 'vi')
      },
      {
        id: 'act:output',
        title: t('palette.open_output'),
        subtitle: settings.defaultOutputDir,
        group: t('palette.actions'),
        icon: FolderOpen,
        keywords: 'output folder downloads',
        run: () => settings.defaultOutputDir && api?.openFile(settings.defaultOutputDir)
      },
      { id: 'act:shortcuts', title: t('nav.shortcuts'), group: t('palette.actions'), icon: Keyboard, keywords: 'keyboard', run: onOpenShortcuts },
      {
        id: 'act:clear',
        title: t('history.clear_all'),
        group: t('palette.actions'),
        icon: Trash2,
        keywords: 'clear history xoa',
        run: () => {
          if (window.confirm(t('history.confirm_clear'))) clearHistory();
        }
      }
    ];
    return [...toolCmds, ...actions];
  }, [language, actualTheme, settings, recentIds, navigate, t, setTheme, setLanguage, updateSettings, clearHistory, onOpenShortcuts]);

  const results = useMemo(() => {
    if (!query.trim()) {
      const recent = recentIds
        .map((id) => commands.find((c) => c.id === `tool:${id}`))
        .filter(Boolean)
        .map((c) => ({ ...(c as Command), group: t('palette.recent') }));
      const rest = commands.filter((c) => !recent.some((r) => r.id === c.id));
      return [...recent, ...rest];
    }
    return commands.filter((c) => fuzzyMatch(`${c.title} ${c.subtitle || ''} ${c.group} ${c.keywords || ''}`, query));
  }, [commands, query, recentIds, t]);

  useEffect(() => setSelected(0), [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${selected}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  if (!isOpen) return null;

  const exec = (c?: Command) => {
    if (!c) return;
    onClose();
    c.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => Math.min(results.length - 1, s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => Math.max(0, s - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      exec(results[selected]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  let lastGroup = '';
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] p-4 animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('app.search_placeholder')}
        className="w-full max-w-xl bg-surface border border-default rounded-xl shadow-2xl overflow-hidden animate-pop-in"
      >
        <div className="p-3 px-4 flex items-center gap-3 border-b border-default">
          <Search className="w-4 h-4 text-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={`palette-item-${selected}`}
            placeholder={t('app.search_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            className="flex-1 bg-transparent text-sm text-primary placeholder:text-[var(--text-muted)] outline-none"
          />
          <kbd className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-subtle border border-default text-muted">ESC</kbd>
        </div>

        <div ref={listRef} id="palette-list" role="listbox" className="max-h-[52vh] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <p className="p-6 text-xs text-muted text-center">{t('palette.no_results')}</p>
          ) : (
            results.map((c, idx) => {
              const header = c.group !== lastGroup ? c.group : null;
              lastGroup = c.group;
              const Icon = c.icon;
              const active = idx === selected;
              return (
                <React.Fragment key={`${c.id}-${idx}`}>
                  {header && (
                    <p className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{header}</p>
                  )}
                  <div
                    id={`palette-item-${idx}`}
                    data-idx={idx}
                    role="option"
                    aria-selected={active}
                    onMouseMove={() => setSelected(idx)}
                    onClick={() => exec(c)}
                    className={`px-2.5 py-2 rounded-lg flex items-center gap-3 cursor-pointer ${
                      active ? 'bg-surface-active text-primary' : 'text-secondary'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-md bg-subtle border border-default flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-primary truncate">{c.title}</p>
                      {c.subtitle && <p className="text-[11px] text-muted truncate">{c.subtitle}</p>}
                    </div>
                    {active && <CornerDownLeft className="w-3.5 h-3.5 text-muted shrink-0" />}
                  </div>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-default flex items-center gap-4 text-[10px] text-muted">
          <span>↑↓ {t('palette.hint_move')}</span>
          <span>↵ {t('palette.hint_open')}</span>
          <span className="ml-auto">{results.length} {t('palette.results')}</span>
        </div>
      </div>
    </div>
  );
};
