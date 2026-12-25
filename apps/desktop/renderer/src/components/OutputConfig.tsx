import React, { useState } from 'react';
import { Folder, FolderOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from './ui/Button';
import { useSettings } from '../contexts/SettingsContext';
import { useI18n } from '../contexts/I18nContext';
import { stem } from '../lib/format';

export interface OutputSettings {
  mode: 'source' | 'default' | 'custom';
  customDir: string;
  suffix: string;
  prefix: string;
  autoOpen: boolean;
}

interface OutputConfigProps {
  settings: OutputSettings;
  onChange: (settings: OutputSettings) => void;
  defaultSuffix?: string;
  sampleSourceFile?: string;
  /** Shows an example file name when known */
  sampleExt?: string;
}

export const OutputConfig: React.FC<OutputConfigProps> = ({
  settings,
  onChange,
  defaultSuffix = '_processed',
  sampleSourceFile,
  sampleExt
}) => {
  const { t } = useI18n();
  const { settings: globalSettings } = useSettings();
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const handlePickCustomDir = async () => {
    try {
      if ((window as any).api?.pickFiles) {
        const res = await (window as any).api.pickFiles({
          title: t('output.title'),
          properties: ['openDirectory']
        });
        if (res && !res.canceled && res.filePaths.length > 0) {
          onChange({
            ...settings,
            mode: 'custom',
            customDir: res.filePaths[0]
          });
        }
      }
    } catch (e) {}
  };

  // Compute resolved sample path
  const getResolvedDestination = () => {
    let baseDir = globalSettings.defaultOutputDir || 'Downloads';
    if (settings.mode === 'source' && sampleSourceFile) {
      baseDir = sampleSourceFile.substring(0, Math.max(sampleSourceFile.lastIndexOf('\\'), sampleSourceFile.lastIndexOf('/')));
    } else if (settings.mode === 'custom' && settings.customDir) {
      baseDir = settings.customDir;
    }
    return baseDir;
  };

  return (
    <div className="bg-surface rounded-xl border border-default text-xs overflow-hidden">
      {/* Header bar */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-3 px-4 flex items-center justify-between cursor-pointer hover:bg-surface-hover transition-colors select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Folder className="w-4 h-4 text-secondary shrink-0" />
          <span className="font-medium text-primary whitespace-nowrap">{t('output.title')}</span>
          <span className="text-muted text-[11px] truncate" title={getResolvedDestination()}>
            {settings.mode === 'source' ? t('output.mode_source') : getResolvedDestination()}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted">
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </div>

      {/* Expanded body */}
      {isExpanded && (
        <div className="p-4 pt-2 border-t border-subtle bg-subtle space-y-3.5">
          {/* Destination mode radio */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: 'source', label: t('output.mode_source') },
              { id: 'default', label: t('output.mode_default') },
              { id: 'custom', label: t('output.mode_custom') }
            ].map((opt) => (
              <label
                key={opt.id}
                className={`p-2 px-3 rounded-lg border text-xs cursor-pointer flex items-center gap-2 transition-all ${
                  settings.mode === opt.id
                    ? 'border-primary bg-surface font-medium text-primary'
                    : 'border-default text-secondary hover:border-hover'
                }`}
              >
                <input
                  type="radio"
                  name="output_mode"
                  checked={settings.mode === opt.id}
                  onChange={() => onChange({ ...settings, mode: opt.id as any })}
                  className="accent-primary"
                />
                <span className="truncate">{opt.label}</span>
              </label>
            ))}
          </div>

          {/* Custom Folder Browser */}
          {settings.mode === 'custom' && (
            <div className="flex gap-2 items-center">
              <input
                type="text"
                readOnly
                value={settings.customDir || ''}
                placeholder={t('action.browse_folder')}
                className="flex-1 bg-surface border border-default rounded-lg px-3 py-1.5 text-xs text-primary font-mono outline-none"
              />
              <Button size="sm" onClick={handlePickCustomDir} icon={<FolderOpen className="w-3.5 h-3.5" />}>
                {t('action.browse_folder')}
              </Button>
            </div>
          )}

          {/* Suffix / Prefix */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-muted mb-1">{t('output.prefix_label')}</label>
              <input
                type="text"
                value={settings.prefix || ''}
                onChange={(e) => onChange({ ...settings, prefix: e.target.value })}
                placeholder="VD: export_"
                className="w-full bg-surface border border-default rounded-lg px-2.5 py-1 text-xs text-primary font-mono outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">{t('output.suffix_label')}</label>
              <input
                type="text"
                value={settings.suffix || defaultSuffix}
                onChange={(e) => onChange({ ...settings, suffix: e.target.value })}
                placeholder={defaultSuffix}
                className="w-full bg-surface border border-default rounded-lg px-2.5 py-1 text-xs text-primary font-mono outline-none"
              />
            </div>
          </div>

          {sampleSourceFile && sampleExt && (
            <p className="text-[11px] text-muted truncate selectable">
              {`${settings.prefix || ''}${stem(sampleSourceFile)}${settings.suffix || defaultSuffix}.${sampleExt}`}
            </p>
          )}

          {/* Auto open toggle */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="auto_open_cb"
              checked={settings.autoOpen}
              onChange={(e) => onChange({ ...settings, autoOpen: e.target.checked })}
              className="accent-primary cursor-pointer"
            />
            <label htmlFor="auto_open_cb" className="text-xs text-secondary cursor-pointer">
              {t('output.auto_open')}
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
