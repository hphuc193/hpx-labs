import React, { useMemo, useState } from 'react';
import { Grid, Search, Star, ArrowRight } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useAppState } from '../contexts/AppStateContext';
import { TOOLS, TOOL_GROUPS, ToolGroup, ToolDef } from '../lib/toolRegistry';
import { fuzzyMatch } from '../lib/format';

export const AllToolsScreen: React.FC = () => {
  const { t, language } = useI18n();
  const { settings, updateSettings, toggleFavorite } = useSettings();
  const { navigate } = useAppState();
  const [search, setSearch] = useState<string>('');
  const [filter, setFilter] = useState<ToolGroup | 'all' | 'favorites'>('all');

  const favs = settings.favorites || [];

  const filtered = useMemo(
    () =>
      TOOLS.filter((tool) => {
        const matchCat = filter === 'all' || (filter === 'favorites' ? favs.includes(tool.id) : tool.group === filter);
        const matchSearch =
          !search.trim() ||
          fuzzyMatch(`${tool.name.vi} ${tool.name.en} ${tool.desc.vi} ${tool.desc.en} ${tool.keywords || ''}`, search);
        return matchCat && matchSearch;
      }),
    [filter, search, favs]
  );

  const openTool = (tool: ToolDef) => {
    navigate(tool.screen, { tab: tool.tab });
    const next = [tool.id, ...(settings.recentTools || []).filter((r) => r !== tool.id)].slice(0, 8);
    updateSettings({ recentTools: next });
  };

  const grouped = TOOL_GROUPS.map((g) => ({ group: g, tools: filtered.filter((x) => x.group === g.id) })).filter((g) => g.tools.length > 0);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
            <Grid className="w-5 h-5" />
            <span>
              {t('nav.all')} ({TOOLS.length})
            </span>
          </h1>
          <p className="text-secondary text-xs mt-1">{t('all.subtitle')}</p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            autoFocus
            type="search"
            placeholder={t('all.search_placeholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="field pl-9"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-default pb-3" role="tablist">
        {[
          { id: 'all', label: t('all.filter_all') },
          { id: 'favorites', label: `★ ${t('home.favorites')}` },
          ...TOOL_GROUPS.map((g) => ({ id: g.id, label: g.name[language] }))
        ].map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={filter === c.id}
            onClick={() => setFilter(c.id as any)}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
              filter === c.id ? 'btn-primary' : 'bg-subtle text-secondary hover:text-primary border border-default hover:bg-surface-hover'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 && <p className="text-xs text-muted text-center py-12">{t('palette.no_results')}</p>}

      {grouped.map(({ group, tools }) => (
        <section key={group.id} className="space-y-2.5">
          <h2 className="text-[11px] font-semibold text-muted uppercase tracking-wider">{group.name[language]}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tools.map((tool) => {
              const Icon = tool.icon;
              const isFav = favs.includes(tool.id);
              return (
                <div
                  key={tool.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openTool(tool)}
                  onKeyDown={(e) => e.key === 'Enter' && openTool(tool)}
                  className="group p-4 rounded-xl bg-surface hover:bg-surface-hover border border-default hover:border-hover transition-all cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <div className="w-8 h-8 rounded-lg bg-subtle flex items-center justify-center border border-default text-primary">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        {tool.isNew && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded font-semibold bg-[var(--success-subtle)] text-[var(--success)]">NEW</span>
                        )}
                        {tool.badge && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded font-mono bg-surface-active text-muted border border-default">{tool.badge}</span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(tool.id);
                          }}
                          aria-label={isFav ? 'Unpin' : 'Pin'}
                          className={`p-0.5 rounded cursor-pointer ${isFav ? 'text-[var(--warning)]' : 'text-muted opacity-0 group-hover:opacity-100 hover:text-primary'}`}
                        >
                          <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>
                    <h3 className="font-semibold text-primary text-xs mt-3">{tool.name[language]}</h3>
                    <p className="text-[11px] text-muted mt-1 line-clamp-2 leading-relaxed">{tool.desc[language]}</p>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-secondary group-hover:text-primary pt-2 border-t border-subtle">
                    <span>{t('home.open_tool')}</span>
                    <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
