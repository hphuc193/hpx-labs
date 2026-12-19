import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, FolderOpen, ExternalLink, Copy, Check } from 'lucide-react';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { useI18n } from '../contexts/I18nContext';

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
  durationMs
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState<boolean>(false);

  const formatBytes = (bytes?: number) => {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleReveal = () => {
    if (outputPath && (window as any).api?.revealFile) {
      (window as any).api.revealFile(outputPath);
    }
  };

  const handleCopy = () => {
    if (outputPath) {
      navigator.clipboard.writeText(outputPath);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!success) {
    return (
      <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/5 text-xs text-red-400 space-y-1.5 animate-in fade-in">
        <div className="flex items-center gap-2 font-semibold text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{t('result.failed_title')}</span>
        </div>
        <p className="font-mono text-[11px] break-all">{error || 'Unknown error'}</p>
        {details && <pre className="text-[10px] text-red-500/80 overflow-x-auto p-2 bg-black/20 rounded mt-1">{details}</pre>}
      </div>
    );
  }

  return (
    <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-xs text-emerald-400 space-y-3 animate-in fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t('result.success_title')}</span>
        </div>

        <div className="flex items-center gap-2">
          {reductionPercent !== undefined && reductionPercent > 0 && (
            <Badge variant="success">
              {t('result.saved_percent')} -{reductionPercent}%
            </Badge>
          )}
          {durationMs !== undefined && (
            <span className="text-[11px] text-muted">
              {durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(1)}s`}
            </span>
          )}
        </div>
      </div>

      {/* Path info and size comparison */}
      {(outputPath || message) && (
        <div className="bg-surface/60 rounded-lg p-2.5 border border-default/60 space-y-1.5">
          {message && <p className="text-primary text-xs leading-relaxed">{message}</p>}
          {outputPath && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-primary font-mono text-[11px] truncate flex-1">{outputPath}</span>
            <div className="flex items-center gap-1 shrink-0">
              <Button size="sm" variant="ghost" onClick={handleCopy} icon={copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}>
                {copied ? t('action.copied') : t('action.copy')}
              </Button>
              <Button size="sm" variant="outline" onClick={handleReveal} icon={<FolderOpen className="w-3.5 h-3.5" />}>
                {t('action.open_folder')}
              </Button>
            </div>
          </div>
        )}

          {(inputSize !== undefined || outputSize !== undefined) && (
            <div className="flex gap-4 text-[11px] text-muted pt-1 border-t border-subtle">
              {inputSize !== undefined && <span>{t('result.file_size')} <strong className="text-secondary">{formatBytes(inputSize)}</strong></span>}
              {outputSize !== undefined && <span>Đầu ra: <strong className="text-emerald-400">{formatBytes(outputSize)}</strong></span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
