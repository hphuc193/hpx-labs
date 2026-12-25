import React, { useEffect, useState } from 'react';
import { ArrowDownAZ, FilePlus2, GripVertical, X, Plus, FolderOpen, AlertTriangle } from 'lucide-react';
import { FileBadge } from './FileBadge';
import { Button } from './ui/Button';
import { useI18n } from '../contexts/I18nContext';
import { api, pathsFromDrop } from '../lib/api';
import { basename, extname, formatBytes } from '../lib/format';

interface FileDropZoneProps {
  files: string[];
  onFilesChange: (files: string[]) => void;
  multiple?: boolean;
  maxFiles?: number;
  accept?: string;
  acceptLabel?: string;
  filters?: { name: string; extensions: string[] }[];
  title?: string;
  subtitle?: string;
  /** Allow picking folders instead of files */
  directory?: boolean;
  /** The order matters: allow dragging rows and sorting by name */
  sortable?: boolean;
  selected?: string;
  onSelect?: (path: string) => void;
}

export const FileDropZone: React.FC<FileDropZoneProps> = ({
  files = [],
  onFilesChange,
  multiple = false,
  maxFiles,
  accept,
  acceptLabel,
  filters = [],
  title,
  subtitle,
  directory = false,
  sortable = false,
  selected,
  onSelect
}) => {
  const { t, language } = useI18n();
  const [dragRow, setDragRow] = useState<number | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const allowMultiple = multiple && maxFiles !== 1;

  const allowedExts = filters.flatMap((f) => f.extensions.map((e) => e.toLowerCase())).filter((e) => e !== '*');

  // Load file sizes for display
  useEffect(() => {
    const missing = files.filter((f) => sizes[f] === undefined);
    if (missing.length === 0 || !api?.statFiles) return;
    api.statFiles(missing).then((stats) => {
      setSizes((prev) => {
        const next = { ...prev };
        stats.forEach((s) => (next[s.path] = s.exists && !s.isDirectory ? s.size || 0 : -1));
        return next;
      });
    }).catch(() => {});
  }, [files]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyFiles = (incoming: string[]) => {
    let accepted = incoming;
    if (!directory && allowedExts.length > 0) {
      accepted = incoming.filter((p) => allowedExts.includes(extname(p)));
      setRejected(incoming.filter((p) => !accepted.includes(p)));
    } else {
      setRejected([]);
    }
    if (accepted.length === 0) return;
    if (allowMultiple) {
      const combined = Array.from(new Set([...files, ...accepted]));
      onFilesChange(maxFiles ? combined.slice(0, maxFiles) : combined);
    } else {
      onFilesChange([accepted[0]]);
    }
  };

  const handlePick = async () => {
    try {
      if (!api?.pickFiles) return;
      const props = directory ? ['openDirectory'] : allowMultiple ? ['openFile', 'multiSelections'] : ['openFile'];
      const res = await api.pickFiles({ title: title || t('dropzone.title'), filters, properties: props });
      if (res && !res.canceled && res.filePaths.length > 0) applyFiles(res.filePaths);
    } catch (e) {}
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const dropped = pathsFromDrop(e);
    if (dropped.length > 0) applyFiles(dropped);
  };

  const removeFile = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index));
  };

  const totalSize = files.reduce((s, f) => s + (sizes[f] > 0 ? sizes[f] : 0), 0);

  return (
    <div className="space-y-3">
      {/* Drop Target Area */}
      <div
        role="button"
        tabIndex={0}
        aria-label={t('dropzone.title')}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        onClick={handlePick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handlePick();
          }
        }}
        className={`relative border border-dashed rounded-xl ${files.length > 0 ? 'p-4' : 'p-6'} text-center transition-all cursor-pointer group select-none ${
          isDragOver ? 'border-[var(--text-primary)] bg-surface-hover scale-[1.005]' : 'border-default hover:border-hover bg-subtle'
        }`}
      >
        <div className={`max-w-md mx-auto ${files.length > 0 ? 'flex items-center justify-center gap-3' : 'space-y-2'}`}>
          <div className={`w-10 h-10 rounded-lg bg-surface border border-default flex items-center justify-center text-secondary group-hover:text-primary transition-colors shrink-0 ${files.length > 0 ? '' : 'mx-auto'}`}>
            <FilePlus2 className="w-5 h-5" />
          </div>
          <div className={files.length > 0 ? 'text-left' : ''}>
            <p className="text-xs font-semibold text-primary">
              {isDragOver ? t('dropzone.release') : directory ? t('dropzone.title_folder') : t('dropzone.title')}
            </p>
            <p className="text-[11px] text-muted mt-0.5">
              {subtitle || acceptLabel || (accept ? `${t('dropzone.formats')}: ${accept}` : t('dropzone.subtitle'))}
            </p>
          </div>
          {files.length === 0 && (
            <div className="pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-medium bg-surface border border-default text-secondary group-hover:text-primary">
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{directory ? t('action.browse_folder') : t('action.browse')}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {rejected.length > 0 && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg border border-[var(--warning)]/30 bg-[var(--warning-subtle)] text-[11px] text-[var(--warning)]">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="flex-1">
            {t('dropzone.rejected', { count: rejected.length })}: {rejected.slice(0, 3).map(basename).join(', ')}
            {rejected.length > 3 ? '...' : ''}
          </span>
          <button onClick={() => setRejected([])} className="cursor-pointer" aria-label="Dismiss">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Selected Files List */}
      {files.length > 0 && (
        <div className="bg-surface rounded-xl border border-default divide-y divide-subtle overflow-hidden">
          <div className="p-2 px-3.5 bg-subtle flex justify-between items-center text-xs">
            <span className="text-secondary font-medium">
              {t('dropzone.files_selected', { count: files.length })}
              {totalSize > 0 && <span className="text-muted font-normal">, {formatBytes(totalSize)}</span>}
            </span>
            <div className="flex gap-1">
              {sortable && files.length > 1 && (
                <Button size="sm" variant="ghost" icon={<ArrowDownAZ className="w-3 h-3" />} onClick={() => onFilesChange(files.slice().sort((a, b) => basename(a).localeCompare(basename(b), undefined, { numeric: true })))}>
                  {language === 'vi' ? 'Theo tên' : 'By name'}
                </Button>
              )}
              {allowMultiple && (
                <Button size="sm" variant="ghost" onClick={handlePick} icon={<Plus className="w-3 h-3" />}>
                  {t('dropzone.add_more')}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => onFilesChange([])}>
                {t('dropzone.clear_all')}
              </Button>
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-subtle">
            {files.map((fp, i) => (
              <div
                key={fp}
                draggable={sortable}
                onDragStart={(e) => {
                  setDragRow(i);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(i));
                }}
                onDragOver={(e) => {
                  if (dragRow === null) return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  if (dragRow === null) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const next = files.slice();
                  const [it] = next.splice(dragRow, 1);
                  next.splice(i, 0, it);
                  setDragRow(null);
                  onFilesChange(next);
                }}
                onDragEnd={() => setDragRow(null)}
                onClick={() => onSelect?.(fp)}
                aria-current={selected === fp && files.length > 1 ? 'true' : undefined}
                className={`p-2 px-3 flex items-center justify-between text-xs hover:bg-surface-hover gap-3 transition-colors ${onSelect ? 'cursor-pointer' : ''} ${dragRow === i ? 'opacity-40' : ''} ${selected === fp && files.length > 1 ? 'bg-surface-active' : ''}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {sortable && files.length > 1 && (
                    <span className="flex items-center text-muted shrink-0 cursor-grab">
                      <GripVertical className="w-3.5 h-3.5" />
                      <span className="tabular-nums w-4 text-right">{i + 1}</span>
                    </span>
                  )}
                  <FileBadge path={fp} size={20} />
                  <span className="text-primary truncate" title={fp}>
                    {basename(fp)}
                  </span>
                  {sizes[fp] === -1 ? (
                    <span className="text-[10px] text-[var(--danger)] shrink-0">{t('dropzone.missing')}</span>
                  ) : sizes[fp] !== undefined ? (
                    <span className="text-[10px] text-muted shrink-0">{formatBytes(sizes[fp])}</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  aria-label={t('action.remove')}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(i);
                  }}
                  className="p-1 rounded text-muted hover:text-primary hover:bg-surface-active transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
