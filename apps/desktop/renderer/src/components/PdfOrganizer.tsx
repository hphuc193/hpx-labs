import React, { useEffect, useState } from 'react';
import { ArrowRight, GripVertical, RotateCcw, RotateCw, Trash2, Undo2 } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useTaskRunner } from '../contexts/AppStateContext';
import { api } from '../lib/api';
import { basename, extname } from '../lib/format';
import { outputFile } from '../lib/batchRunner';
import { FileDropZone } from './FileDropZone';
import { OutputConfig, OutputSettings } from './OutputConfig';
import { ResultCard } from './ResultCard';
import { Button } from './ui/Button';
import type { ToolCtx } from './ToolScreen';

interface PageItem {
  page: number;
  thumbnail: string;
  rotate: number;
  deleted: boolean;
}

/** Page grid: drag to reorder, rotate, delete. */
export const PdfOrganizer: React.FC<ToolCtx> = ({ tool, files, setFiles }) => {
  const { t, language } = useI18n();
  const { settings } = useSettings();
  const runner = useTaskRunner();
  const vi = language === 'vi';
  const file = files.find((f) => extname(f) === 'pdf') || '';
  const [output, setOutput] = useState<OutputSettings>({ mode: 'source', customDir: '', suffix: '', prefix: '', autoOpen: settings.autoOpenFolder });
  const [pages, setPages] = useState<PageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagesError, setPagesError] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setPages([]);
    setResult(null);
    setError('');
    setPagesError('');
    if (!file) return;
    let alive = true;
    setLoading(true);
    api
      ?.executeTask({ action: 'pdf:thumbnails', params: { input_path: file, max_size: 200 }, silent: true })
      .then((res) => {
        if (!alive) return;
        if (res.success) setPages(res.data.pages.map((p: any) => ({ page: p.page, thumbnail: p.thumbnail, rotate: 0, deleted: false })));
        else setPagesError(res.error || 'Error');
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [file]);

  const kept = pages.filter((p) => !p.deleted);
  const reorder = (from: number, to: number) => {
    if (from === to) return;
    setPages((prev) => {
      const c = prev.slice();
      const [it] = c.splice(from, 1);
      c.splice(to, 0, it);
      return c;
    });
  };

  const run = async () => {
    setError('');
    setResult(null);
    if (!kept.length) return setError(t('pdf.no_pages_left'));
    const started = Date.now();
    const res = await runner.run(
      'pdf:organize',
      {
        input_path: file,
        output_path: outputFile(output, file, settings.defaultOutputDir, '_organized', 'pdf'),
        page_order: kept.map((p) => p.page),
        page_actions: kept.filter((p) => p.rotate % 360 !== 0).map((p) => ({ page: p.page, rotate: ((p.rotate % 360) + 360) % 360 }))
      },
      `${tool.name[language]}: ${basename(file)}`
    );
    if (!res.success) return setError(res.error || 'Error');
    setResult({ ...res.data, durationMs: Date.now() - started });
    if (output.autoOpen && res.data?.output_path) api?.revealFile(res.data.output_path);
  };

  return (
    <div className="space-y-4">
      <FileDropZone files={file ? [file] : []} onFilesChange={setFiles} filters={[{ name: 'PDF', extensions: ['pdf'] }]} subtitle="PDF" />
      {file && (
        <div className="panel p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">{loading ? t('pdf.loading_pages') : t('pdf.organizer_hint', { kept: kept.length, total: pages.length })}</p>
            {pages.length > 0 && (
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" onClick={() => setPages((p) => p.slice().reverse())}>
                  {vi ? 'Đảo thứ tự' : 'Reverse order'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPages((p) => p.map((x) => ({ ...x, deleted: x.page % 2 === 0 })))}>
                  {vi ? 'Chỉ trang lẻ' : 'Odd pages only'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPages((p) => p.map((x) => ({ ...x, deleted: x.page % 2 === 1 })))}>
                  {vi ? 'Chỉ trang chẵn' : 'Even pages only'}
                </Button>
                <Button size="sm" variant="ghost" icon={<RotateCcw className="w-3 h-3" />} onClick={() => setPages((p) => p.map((x) => ({ ...x, rotate: x.rotate - 90 })))}>
                  {t('pdf.rotate_all_left')}
                </Button>
                <Button size="sm" variant="ghost" icon={<RotateCw className="w-3 h-3" />} onClick={() => setPages((p) => p.map((x) => ({ ...x, rotate: x.rotate + 90 })))}>
                  {t('pdf.rotate_all_right')}
                </Button>
                <Button size="sm" variant="ghost" icon={<Undo2 className="w-3 h-3" />} onClick={() => setPages((p) => p.slice().sort((a, b) => a.page - b.page).map((x) => ({ ...x, rotate: 0, deleted: false })))}>
                  {t('pdf.reset_pages')}
                </Button>
              </div>
            )}
          </div>
          {pagesError && <ResultCard success={false} error={pagesError} />}
          {loading && (
            <div className="grid grid-cols-4 lg:grid-cols-7 gap-3">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="aspect-[3/4] rounded-lg skeleton" />
              ))}
            </div>
          )}
          {!loading && pages.length > 0 && (
            <div className="grid grid-cols-4 lg:grid-cols-7 gap-3 max-h-[560px] overflow-y-auto p-1">
              {pages.map((p, idx) => (
                <div
                  key={p.page}
                  draggable
                  onDragStart={(e) => {
                    setDragIdx(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragIdx !== null) reorder(dragIdx, idx);
                    setDragIdx(null);
                  }}
                  onDragEnd={() => setDragIdx(null)}
                  className={`group relative rounded-lg border p-1.5 bg-subtle transition-all cursor-grab active:cursor-grabbing ${
                    dragIdx === idx ? 'opacity-40' : ''
                  } ${p.deleted ? 'border-[var(--danger)]/40 opacity-50' : 'border-default hover:border-hover'}`}
                >
                  <div className="aspect-[3/4] flex items-center justify-center overflow-hidden rounded bg-white">
                    <img
                      src={p.thumbnail}
                      alt={`${t('pdf.page')} ${p.page}`}
                      draggable={false}
                      style={{ transform: `rotate(${p.rotate}deg)` }}
                      className="max-w-full max-h-full transition-transform duration-200"
                    />
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[10px]">
                    <span className="flex items-center gap-0.5 text-muted font-mono">
                      <GripVertical className="w-3 h-3" />
                      {idx + 1}
                      {p.page !== idx + 1 && <span className="text-disabled"> ({p.page})</span>}
                    </span>
                    <div className="flex gap-0.5">
                      <button onClick={() => setPages((ps) => ps.map((x, i) => (i === idx ? { ...x, rotate: x.rotate - 90 } : x)))} aria-label="Rotate left" className="p-0.5 rounded text-muted hover:text-primary cursor-pointer">
                        <RotateCcw className="w-3 h-3" />
                      </button>
                      <button onClick={() => setPages((ps) => ps.map((x, i) => (i === idx ? { ...x, rotate: x.rotate + 90 } : x)))} aria-label="Rotate right" className="p-0.5 rounded text-muted hover:text-primary cursor-pointer">
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setPages((ps) => ps.map((x, i) => (i === idx ? { ...x, deleted: !x.deleted } : x)))}
                        aria-label={p.deleted ? 'Restore' : 'Delete'}
                        className={`p-0.5 rounded cursor-pointer ${p.deleted ? 'text-[var(--danger)]' : 'text-muted hover:text-[var(--danger)]'}`}
                      >
                        {p.deleted ? <Undo2 className="w-3 h-3" /> : <Trash2 className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <OutputConfig settings={output} onChange={setOutput} defaultSuffix="_organized" sampleSourceFile={file} sampleExt="pdf" />
      <Button variant="primary" size="lg" loading={runner.running} disabled={!kept.length || runner.running} onClick={run} icon={<ArrowRight className="w-4 h-4" />}>
        {runner.running ? t('action.processing') : vi ? `Lưu PDF ${kept.length} trang` : `Save PDF with ${kept.length} pages`}
      </Button>
      {error && <ResultCard success={false} error={error} />}
      {result && <ResultCard success outputPath={result.output_path} inputSize={result.input_size} outputSize={result.output_size} durationMs={result.durationMs} handOff />}
    </div>
  );
};
