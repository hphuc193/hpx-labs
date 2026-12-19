import React, { useState } from 'react';
import { UploadCloud, File, X, Plus, FolderOpen } from 'lucide-react';
import { Button } from './ui/Button';
import { useI18n } from '../contexts/I18nContext';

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
  subtitle
}) => {
  const { t } = useI18n();
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const allowMultiple = multiple && maxFiles !== 1;

  const handlePick = async () => {
    try {
      if ((window as any).api?.pickFiles) {
        const res = await (window as any).api.pickFiles({
          title: title || t('dropzone.title'),
          filters,
          properties: allowMultiple ? ['openFile', 'multiSelections'] : ['openFile']
        });
        if (res && !res.canceled && res.filePaths.length > 0) {
          if (allowMultiple) {
            const combined = Array.from(new Set([...files, ...res.filePaths]));
            onFilesChange(maxFiles ? combined.slice(0, maxFiles) : combined);
          } else {
            onFilesChange([res.filePaths[0]]);
          }
        }
      }
    } catch (e) {}
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const droppedFiles = Array.from(e.dataTransfer.files).map((f: any) => f.path || f.name);
    if (droppedFiles.length > 0) {
      if (allowMultiple) {
        const combined = Array.from(new Set([...files, ...droppedFiles]));
        onFilesChange(maxFiles ? combined.slice(0, maxFiles) : combined);
      } else {
        onFilesChange([droppedFiles[0]]);
      }
    }
  };

  const removeFile = (index: number) => {
    const updated = files.filter((_, i) => i !== index);
    onFilesChange(updated);
  };

  const getFilename = (fp: string) => fp.split('\\').pop()?.split('/').pop() || fp;

  return (
    <div className="space-y-3">
      {/* Drop Target Area */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        onClick={handlePick}
        className={`relative border border-dashed rounded-xl p-6 text-center transition-all cursor-pointer group select-none ${
          isDragOver
            ? 'border-primary bg-surface-hover scale-[1.005]'
            : 'border-default hover:border-hover bg-subtle'
        }`}
      >
        <div className="max-w-md mx-auto space-y-2">
          <div className="w-10 h-10 rounded-lg bg-surface border border-default flex items-center justify-center mx-auto text-secondary group-hover:text-primary transition-colors">
            <UploadCloud className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-primary">
              {t('dropzone.title')}
            </p>
            <p className="text-[11px] text-muted mt-0.5">
              {subtitle || acceptLabel || (accept ? `Định dạng: ${accept}` : t('dropzone.subtitle'))}
            </p>
          </div>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-medium bg-surface border border-default text-secondary group-hover:text-primary">
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{t('action.browse')}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Selected Files List */}
      {files.length > 0 && (
        <div className="bg-surface rounded-xl border border-default divide-y divide-subtle overflow-hidden">
          <div className="p-2.5 px-3.5 bg-subtle flex justify-between items-center text-xs">
            <span className="text-secondary font-medium">
              {t('dropzone.files_selected', { count: files.length })}
            </span>
            <div className="flex gap-2">
              {multiple && (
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
              <div key={i} className="p-2 px-3 flex items-center justify-between text-xs hover:bg-surface-hover gap-3 transition-colors">
                <div className="flex items-center gap-2.5 min-w-0">
                  <File className="w-3.5 h-3.5 text-muted shrink-0" />
                  <span className="text-primary truncate font-mono text-[11px]">{getFilename(fp)}</span>
                  <span className="text-muted text-[10px] truncate max-w-[200px] hidden sm:inline">{fp}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                  className="p-1 rounded text-muted hover:text-primary hover:bg-surface-active transition-colors shrink-0"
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
