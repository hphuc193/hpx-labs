import React, { useEffect, useRef, useState } from 'react';
import {
  Settings,
  Moon,
  Sun,
  Laptop,
  Languages,
  FolderOpen,
  Cpu,
  ShieldCheck,
  RotateCcw,
  Folder,
  Bell,
  FileWarning,
  Stethoscope,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  Upload,
  Trash2,
  Info,
  Copy,
  PanelTop,
  SlidersHorizontal
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { Logo } from '../components/Logo';
import { useTheme } from '../contexts/ThemeContext';
import { useSettings, GlobalSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { api, AppInfo } from '../lib/api';
import { UpdatePanel } from '../components/UpdateButton';
import { formatBytes } from '../lib/format';
import { useAppState } from '../contexts/AppStateContext';
import { normalizeNotch } from '../notch/config';

interface DiagCheck {
  id: string;
  name: string;
  available: boolean;
  version: string | null;
  purpose: string;
  required: boolean;
  install_hint: string | null;
}

interface Diagnostics {
  python_version: string;
  python_executable: string;
  platform: string;
  frozen: boolean;
  checks: DiagCheck[];
  healthy: boolean;
  missing_required: string[];
}

const Section: React.FC<{ icon: React.ComponentType<{ className?: string }>; title: string; desc?: string; children: React.ReactNode; right?: React.ReactNode }> = ({
  icon: Icon,
  title,
  desc,
  children,
  right
}) => (
  <section className="p-5 rounded-xl bg-surface border border-default space-y-3">
    <div className="flex justify-between items-start gap-3">
      <div>
        <h2 className="text-xs font-semibold text-primary flex items-center gap-2">
          <Icon className="w-4 h-4" />
          <span>{title}</span>
        </h2>
        {desc && <p className="text-[11px] text-muted mt-1">{desc}</p>}
      </div>
      {right}
    </div>
    {children}
  </section>
);

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; desc?: string }> = ({ checked, onChange, label, desc }) => (
  <label className="p-3 bg-subtle rounded-lg border border-default flex items-center justify-between gap-3 cursor-pointer">
    <div>
      <div className="text-xs font-medium text-primary">{label}</div>
      {desc && <div className="text-[11px] text-muted">{desc}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors shrink-0 cursor-pointer ${checked ? 'bg-[var(--text-primary)]' : 'bg-surface-active border border-default'}`}
    >
      <span className={`absolute top-0.5 w-4 h-4 rounded-full transition-all ${checked ? 'left-[18px] bg-[var(--bg-canvas)]' : 'left-0.5 bg-[var(--text-muted)]'}`} />
    </button>
  </label>
);

export const SettingsScreen: React.FC = () => {
  const { t, language, setLanguage } = useI18n();
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings, reload } = useSettings();
  const { toast } = useToast();
  const { navigate } = useAppState();
  const vi = language === 'vi';
  const [diag, setDiag] = useState<Diagnostics | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState('');
  const [info, setInfo] = useState<AppInfo | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const saved = () => toast({ kind: 'success', title: t('common.saved'), duration: 1800 });

  const runDiagnostics = async () => {
    setDiagLoading(true);
    setDiagError('');
    const res = await api?.executeTask<Diagnostics>({ action: 'system:diagnostics', params: {}, silent: true });
    setDiagLoading(false);
    if (res?.success && res.data) setDiag(res.data);
    else setDiagError(res?.error || 'Python worker unavailable');
  };

  useEffect(() => {
    api?.getAppInfo?.().then(setInfo).catch(() => {});
    runDiagnostics();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pickOutputDir = async () => {
    const res = await api?.pickFiles({ title: t('settings.output_dir'), properties: ['openDirectory'] });
    if (res && !res.canceled && res.filePaths.length > 0) {
      updateSettings({ defaultOutputDir: res.filePaths[0] });
      saved();
    }
  };

  const cleanTemp = async () => {
    const res = await api?.cleanTemp();
    toast({
      kind: 'success',
      title: t('settings.clean_done'),
      message: t('settings.clean_result', { count: res?.removed || 0, size: formatBytes(res?.freedBytes || 0) })
    });
  };

  const exportSettings = () => {
    const { favorites, recentTools, ...rest } = settings;
    const data = { format: 'hpx-settings', version: 1, settings: { ...rest, favorites } };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hpx-labs-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importSettings = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data.format !== 'hpx-settings' || typeof data.settings !== 'object') throw new Error(t('workflow.invalid_file'));
      await api?.saveSettings(data.settings);
      await reload();
      if (data.settings.theme) setTheme(data.settings.theme);
      if (data.settings.language) setLanguage(data.settings.language);
      toast({ kind: 'success', title: t('settings.imported') });
    } catch (e: any) {
      toast({ kind: 'error', title: t('workflow.import_failed'), message: e.message });
    }
  };

  const resetAll = async () => {
    if (!window.confirm(t('settings.confirm_reset'))) return;
    await api?.resetSettings();
    await reload();
    setTheme('system');
    toast({ kind: 'success', title: t('settings.reset_done') });
  };

  const copyDiagnostics = () => {
    const report = { app: info, diagnostics: diag, settings: { ...settings, defaultOutputDir: '<redacted>' } };
    navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    toast({ kind: 'success', title: t('action.copied') });
  };

  const cores = info?.cpus || 8;

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-12">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
          <Settings className="w-5 h-5" />
          <span>{t('settings.title')}</span>
        </h1>
        <p className="text-secondary text-xs mt-1">{t('settings.subtitle')}</p>
      </div>

      <Section icon={Moon} title={t('settings.appearance')}>
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'dark', label: t('settings.theme_dark'), icon: Moon },
            { id: 'light', label: t('settings.theme_light'), icon: Sun },
            { id: 'system', label: t('settings.theme_system'), icon: Laptop }
          ].map((item) => {
            const Icon = item.icon;
            const sel = theme === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTheme(item.id as any)}
                aria-pressed={sel}
                className={`p-3.5 rounded-lg border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                  sel ? 'bg-subtle border-[var(--text-primary)] text-primary font-medium' : 'bg-surface border-default text-secondary hover:text-primary hover:border-hover'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs">{item.label}</span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section icon={Languages} title={t('settings.language')}>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          {[
            { id: 'vi', label: 'Tiếng Việt' },
            { id: 'en', label: 'English' }
          ].map((lang) => (
            <button
              key={lang.id}
              onClick={() => setLanguage(lang.id as any)}
              aria-pressed={language === lang.id}
              className={`p-3 rounded-lg border text-center transition-all cursor-pointer text-xs ${
                language === lang.id ? 'bg-subtle border-[var(--text-primary)] text-primary font-medium' : 'bg-surface border-default text-secondary hover:text-primary hover:border-hover'
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>
      </Section>

      <Section icon={Folder} title={t('settings.output_dir')} desc={t('settings.output_dir_desc')}>
        <div className="flex gap-2">
          <input type="text" readOnly value={settings.defaultOutputDir} className="field font-mono flex-1" aria-label={t('settings.output_dir')} />
          <Button variant="secondary" onClick={pickOutputDir} icon={<FolderOpen className="w-3.5 h-3.5" />}>
            {t('output.select_custom')}
          </Button>
          <Button variant="ghost" onClick={() => api?.openFile(settings.defaultOutputDir)} title={t('action.open_folder')} icon={<FolderOpen className="w-3.5 h-3.5" />} />
        </div>
      </Section>

      <Section icon={FileWarning} title={t('settings.overwrite_title')} desc={t('settings.overwrite_desc')}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(['rename', 'ask', 'overwrite'] as GlobalSettings['overwriteAction'][]).map((opt) => (
            <button
              key={opt}
              onClick={() => {
                updateSettings({ overwriteAction: opt });
                saved();
              }}
              aria-pressed={settings.overwriteAction === opt}
              className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                settings.overwriteAction === opt ? 'bg-subtle border-[var(--text-primary)]' : 'bg-surface border-default hover:border-hover'
              }`}
            >
              <p className="text-xs font-medium text-primary">{t(`settings.overwrite_${opt}`)}</p>
              <p className="text-[11px] text-muted mt-0.5">{t(`settings.overwrite_${opt}_desc`)}</p>
            </button>
          ))}
        </div>
      </Section>

      <Section
        icon={Cpu}
        title={t('settings.concurrency')}
        desc={t('settings.concurrency_desc', { cores })}
        right={<Badge variant="outline">{t('settings.parallel_value', { count: settings.maxParallelTasks })}</Badge>}
      >
        <input
          type="range"
          min={1}
          max={8}
          value={settings.maxParallelTasks}
          onChange={(e) => updateSettings({ maxParallelTasks: Number(e.target.value) })}
          className="slider-minimal"
          aria-label={t('settings.concurrency')}
        />
        <div className="flex justify-between text-[10px] text-muted font-mono">
          <span>1</span>
          <span>{t('settings.recommended', { count: Math.max(1, Math.min(4, Math.floor(cores / 2))) })}</span>
          <span>8</span>
        </div>
      </Section>

      <Section icon={Bell} title={t('settings.behavior')}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Toggle
            checked={settings.notifyOnComplete}
            onChange={(v) => updateSettings({ notifyOnComplete: v })}
            label={t('settings.notify')}
            desc={t('settings.notify_desc')}
          />
          <Toggle
            checked={settings.autoOpenFolder}
            onChange={(v) => updateSettings({ autoOpenFolder: v })}
            label={t('settings.auto_open')}
            desc={t('settings.auto_open_desc')}
          />
          <Toggle
            checked={settings.zoomToCursor}
            onChange={(v) => updateSettings({ zoomToCursor: v })}
            label={t('settings.zoom_cursor')}
            desc={t('settings.zoom_cursor_desc')}
          />
          <Toggle checked={settings.snapToGrid} onChange={(v) => updateSettings({ snapToGrid: v })} label={t('settings.snap')} desc={t('settings.snap_desc')} />
        </div>
      </Section>

      <Section
        icon={PanelTop}
        title={vi ? 'Vùng tai thỏ' : 'Notch'}
        desc={vi ? 'Một vùng nhỏ ở mép trên màn hình: kéo tệp tới là đổi định dạng, cất tạm, hoặc mở tiện ích nhanh.' : 'A small area at the top edge of the screen: drag files there to convert them, keep them for later or use quick utilities.'}
        right={
          <Button size="sm" variant="outline" onClick={() => navigate('notch')} icon={<SlidersHorizontal className="w-3 h-3" />}>
            {vi ? 'Tùy chỉnh' : 'Customize'}
          </Button>
        }
      >
        <Toggle checked={settings.notch?.enabled === true} onChange={(v) => updateSettings({ notch: { ...normalizeNotch(settings.notch), enabled: v } })} label={vi ? 'Bật vùng tai thỏ' : 'Turn on the notch'} />
        {settings.notch?.enabled === true && (
          <Toggle
            checked={settings.notch?.hideOnDesktop === true}
            onChange={(v) => updateSettings({ notch: { ...normalizeNotch(settings.notch), hideOnDesktop: v } })}
            label={vi ? 'Ẩn tai thỏ khi đang ở màn hình desktop, tự hiện khi kéo tệp tới gần' : 'Hide the notch on the desktop, show it when a file is dragged close'}
          />
        )}
      </Section>

      <Section icon={RefreshCw} title={t('settings.updates')} desc={t('settings.updates_desc')}>
        <UpdatePanel />
        <Toggle checked={settings.autoUpdate} onChange={(v) => updateSettings({ autoUpdate: v })} label={t('settings.auto_update')} desc={t('settings.auto_update_desc')} />
      </Section>

      <Section
        icon={Stethoscope}
        title={t('settings.system_status')}
        desc={t('settings.system_status_desc')}
        right={
          <div className="flex gap-1.5">
            <Button size="sm" variant="ghost" onClick={copyDiagnostics} icon={<Copy className="w-3 h-3" />} disabled={!diag}>
              {t('action.copy')}
            </Button>
            <Button size="sm" variant="outline" onClick={runDiagnostics} loading={diagLoading} icon={<RefreshCw className="w-3 h-3" />}>
              {t('settings.recheck')}
            </Button>
          </div>
        }
      >
        {diagError && (
          <div className="p-3 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-subtle)] text-[11px] text-[var(--danger)] space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" /> {t('settings.worker_down')}
            </p>
            <p className="font-mono break-all">{diagError}</p>
            <p className="text-secondary">{t('settings.worker_down_hint')}</p>
          </div>
        )}
        {!diag && diagLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 rounded-lg skeleton" />
            ))}
          </div>
        )}
        {diag && (
          <>
            <div
              className={`p-2.5 rounded-lg text-[11px] flex items-center gap-2 ${
                diag.healthy ? 'bg-[var(--success-subtle)] text-[var(--success)]' : 'bg-[var(--warning-subtle)] text-[var(--warning)]'
              }`}
            >
              {diag.healthy ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              {diag.healthy ? t('settings.healthy') : t('settings.missing', { list: diag.missing_required.join(', ') })}
              <span className="ml-auto text-muted font-mono">Python {diag.python_version}{diag.frozen ? ' (bundled)' : ''}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {diag.checks.map((c) => (
                <div key={c.id} className="p-2.5 bg-subtle rounded-lg border border-default flex justify-between items-center gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-primary block">
                      {c.name}
                      {!c.required && <span className="text-[10px] text-muted font-normal"> ({t('settings.optional')})</span>}
                    </span>
                    <span className="text-[10px] text-muted block truncate" title={c.version || c.install_hint || ''}>
                      {c.available ? c.version || c.purpose : c.install_hint}
                    </span>
                  </div>
                  {c.available ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
                  ) : c.required ? (
                    <XCircle className="w-4 h-4 text-[var(--danger)] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </Section>

      <Section icon={ShieldCheck} title={t('settings.maintenance')} desc={t('settings.maintenance_desc')}>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={cleanTemp} icon={<Trash2 className="w-3.5 h-3.5" />}>
            {t('settings.clean_temp')}
          </Button>
          <Button variant="secondary" onClick={() => api?.openLogsFolder()} icon={<FolderOpen className="w-3.5 h-3.5" />}>
            {t('settings.open_data')}
          </Button>
          <input
            ref={importRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importSettings(f);
              e.target.value = '';
            }}
          />
          <Button variant="outline" onClick={exportSettings} icon={<Download className="w-3.5 h-3.5" />}>
            {t('settings.export')}
          </Button>
          <Button variant="outline" onClick={() => importRef.current?.click()} icon={<Upload className="w-3.5 h-3.5" />}>
            {t('settings.import')}
          </Button>
          <Button variant="danger" onClick={resetAll} icon={<RotateCcw className="w-3.5 h-3.5" />}>
            {t('settings.reset')}
          </Button>
        </div>
      </Section>

      <section className="p-5 rounded-xl bg-surface border border-default flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Logo size={42} />
          <div>
            <h4 className="text-sm font-bold text-primary tracking-tight">HPX labs {info ? `v${info.version}` : ''}</h4>
            <p className="text-xs text-muted">{t('app.tagline')}</p>
            {info && (
              <p className="text-[10px] text-muted font-mono mt-1 flex items-center gap-1">
                <Info className="w-3 h-3" />
                Electron {info.electron}, Chromium {info.chrome.split('.')[0]}, {info.platform}-{info.arch}, {info.cpus} CPU, {info.totalMemGb} GB
              </p>
            )}
          </div>
        </div>
        <Badge variant="monochrome" className="font-mono text-[10px]">
          {t('settings.local_first')}
        </Badge>
      </section>
    </div>
  );
};
