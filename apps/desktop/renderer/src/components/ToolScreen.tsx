import React, { useState } from 'react';
import { useI18n } from '../contexts/I18nContext';
import { useNavIntent } from '../contexts/AppStateContext';
import { extname } from '../lib/format';
import { SPECS } from '../lib/toolSpecs';
import { TOOLS, ToolDef } from '../lib/toolRegistry';
import type { NavItem } from '../types';
import { ToolPanel } from './ToolPanel';

export interface ToolCtx {
  tool: ToolDef;
  files: string[];
  setFiles: (f: string[]) => void;
}

/** Wrapped tool switcher, grouped by purpose. */
export const ToolSwitcher: React.FC<{ tools: ToolDef[]; active: string; onChange: (tab: string) => void }> = ({ tools, active, onChange }) => {
  const { language } = useI18n();
  const groups: { name: string; tools: ToolDef[] }[] = [];
  for (const tool of tools) {
    const name = tool.section?.[language] || '';
    const g = groups.find((x) => x.name === name);
    if (g) g.tools.push(tool);
    else groups.push({ name, tools: [tool] });
  }
  return (
    <div role="tablist" className="panel p-3 grid gap-y-2" style={{ gridTemplateColumns: groups.some((g) => g.name) ? 'max-content minmax(0,1fr)' : 'minmax(0,1fr)' }}>
      {groups.map((g) => (
        <React.Fragment key={g.name}>
          {g.name && <span className="text-[11px] text-muted pt-1.5 pr-4">{g.name}</span>}
          <div className="flex flex-wrap gap-1.5">
            {g.tools.map((tool) => {
              const Icon = tool.icon;
              const on = tool.tab === active;
              return (
                <button key={tool.id} role="tab" aria-selected={on} title={tool.desc[language]} onClick={() => onChange(tool.tab!)} className={`chip tool ${on ? 'on' : ''}`}>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{(tool.short || tool.name)[language]}</span>
                </button>
              );
            })}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
};

interface Props {
  screen: NavItem;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Tools that need their own interface, by tab */
  custom?: Record<string, (ctx: ToolCtx) => React.ReactNode>;
  /** Extra block between the files and the options, by tab */
  extras?: Record<string, (ctx: { file: string }) => React.ReactNode>;
  initial?: string;
}

export const ToolScreen: React.FC<Props> = ({ screen, title, subtitle, icon: Icon, custom = {}, extras = {}, initial }) => {
  const { language } = useI18n();
  const tools = TOOLS.filter((x) => x.screen === screen && x.tab);
  const [tab, setTab] = useState(initial || tools[0].tab!);
  const [files, setFiles] = useState<string[]>([]);
  const tool = tools.find((x) => x.tab === tab) || tools[0];
  const spec = SPECS[tool.id];

  useNavIntent(screen, (intent) => {
    if (intent.tab && tools.some((x) => x.tab === intent.tab)) setTab(intent.tab);
    if (intent.files?.length) setFiles(intent.files);
  });

  // Files a tool cannot read stay in the list for the other tools
  const update = (next: string[]) => {
    const hidden = spec?.accepts.length ? files.filter((f) => !spec.accepts.includes(extname(f))) : [];
    setFiles([...next, ...hidden.filter((f) => !next.includes(f))]);
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-12">
      <header className="flex items-end justify-between gap-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2.5">
            <Icon className="w-5 h-5" />
            {title}
          </h1>
          <p className="text-xs text-muted mt-1">{subtitle}</p>
        </div>
      </header>
      <ToolSwitcher tools={tools} active={tool.tab!} onChange={setTab} />
      <div>
        <h2 className="text-sm font-semibold text-primary">{tool.name[language]}</h2>
        <p className="text-xs text-muted mt-0.5">{tool.desc[language]}</p>
      </div>
      {custom[tool.tab!] ? <React.Fragment key={tool.id}>{custom[tool.tab!]({ tool, files, setFiles })}</React.Fragment> : <ToolPanel key={tool.id} tool={tool} spec={spec} files={files} onFiles={update} extra={extras[tool.tab!]} />}
    </div>
  );
};
