import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, FolderOpen, ExternalLink, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { suggestToolsForFiles } from '../lib/toolRegistry';
import { useAppState } from '../contexts/AppStateContext';
import { useI18n } from '../contexts/I18nContext';
import { api } from '../lib/api';
import { formatBytes, formatDuration } from '../lib/format';

interface ResultCardProps {
  success: boolean;
  message?: string;
  outputPath?: string;
  error?: string;
  details?: string;
  inputSize?: number;
  outputSize?: number;
  reductionPercent?: number;
  durationMs?: number;
  /** Additional output files (e.g. split PDF parts) */
  extraFiles?: string[];
  /** Offer other tools that can open the result */
  handOff?: boolean;
}

export const ResultCard: React.FC<ResultCardProps> = ({
  success,
  message,
  outputPath,
  error,
  details,
  inputSize,
  outputSize,
  reductionPercent,
  durationMs,
  extraFiles,
  handOff
}) => {
  const { t, language } = useI18n();
  const { navigate } = useAppState();
  const next = handOff && outputPath ? suggestToolsForFiles([outputPath], 6) : [];
  const [copied, setCopied] = useState<boolean>(false);
  const [showDetails, setShowDetails] = useState(false);

  const handleCopy = () => {
    if (outputPath) {
      navigator.clipboard.writeText(outputPath);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!success) {
    const cancelled = /hủy|cancel/i.test(error || '');
    return (
      <div
        role="alert"
        className={`p-4 rounded-xl border text-xs space-y-1.5 animate-fade-in ${
          cancelled
            ? 'border-default bg-subtle text-secondary'
            : 'border-[var(--danger)]/30 bg-[var(--danger-subtle)] text-[var(--danger)]'
        }`}
      >
        <div className="flex items-center gap-2 font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{cancelled ? t('result.cancelled_title') : t('result.failed_title')}</span>
        </div>
        <p className="font-mono text-[11px] break-all whitespace-pre-wrap selectable">{error || 'Unknown error'}</p>
        {details && (
          <>
            <button onClick={() => setShowDetails((s) => !s)} className="flex items-center gap-1 text-[11px] opacity-80 cursor-pointer">
              {showDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {t('result.technical_details')}
            </button>
            {showDetails && (
              <pre className="text-[10px] overflow-x-auto p-2 bg-black/20 rounded mt-1 max-h-48 selectable">{details}</pre>
            )}
          </>
        )}
      </div>
    );
  }

  const computedReduction =
    reductionPercent ?? (inputSize && outputSize !== undefined ? Math.round((1 - outputSize / inputSize) * 1000) / 10 : undefined);

  return (
    <div className="p-4 rounded-xl border border-[var(--success)]/30 bg-[var(--success-subtle)] text-xs space-y-3 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-[var(--success)]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t('result.success_title')}</span>
        </div>

        <div className="flex items-center gap-2">
          {computedReduction !== undefined && computedReduction > 0 && (
            <Badge variant="success">
              {t('result.saved_percent')} -{computedReduction}%
            </Badge>
          )}
          {durationMs !== undefined && <span className="text-[11px] text-muted">{formatDuration(durationMs)}</span>}
        </div>
      </div>

      {(outputPath || message) && (
        <div className="bg-surface rounded-lg p-2.5 border border-default space-y-1.5">
          {message && <p className="text-primary text-xs leading-relaxed">{message}</p>}
          {outputPath && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-primary font-mono text-[11px] truncate flex-1 selectable" title={outputPath}>
                {outputPath}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCopy}
                  icon={copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                >
                  {copied ? t('action.copied') : t('action.copy')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => api?.openFile(outputPath)} icon={<ExternalLink className="w-3 h-3" />}>
                  {t('action.open')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => api?.revealFile(outputPath)} icon={<FolderOpen className="w-3.5 h-3.5" />}>
                  {t('action.open_folder')}
                </Button>
              </div>
            </div>
          )}
          {extraFiles && extraFiles.length > 1 && (
            <p className="text-[11px] text-muted">{t('result.files_created', { count: extraFiles.length })}</p>
          )}

          {(inputSize !== undefined || outputSize !== undefined) && (
            <div className="flex gap-4 text-[11px] text-muted pt-1 border-t border-subtle">
              {inputSize !== undefined && (
                <span>
                  {t('result.input')}: <strong className="text-secondary">{formatBytes(inputSize)}</strong>
                </span>
              )}
              {outputSize !== undefined && (
                <span>
                  {t('result.output')}: <strong className="text-[var(--success)]">{formatBytes(outputSize)}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {next.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted mr-1">{language === 'vi' ? 'Dùng tiếp tệp này:' : 'Continue with this file:'}</span>
          {next.map((tool) => {
            const Icon = tool.icon;
            return (
              <button key={tool.id} onClick={() => navigate(tool.screen, { tab: tool.tab, files: [outputPath!] })} className="chip !h-6 !px-2 !text-[11px]">
                <Icon className="w-3 h-3" />
                {(tool.short || tool.name)[language]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
