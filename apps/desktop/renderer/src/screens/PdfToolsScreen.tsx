import React, { useEffect, useState } from 'react';
import {
  FileText,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  RotateCw,
  RotateCcw,
  Trash2,
  Undo2,
  Square,
  Loader2,
  GripVertical
} from 'lucide-react';
import { Tabs, TabItem } from '../components/ui/Tabs';
import { Button } from '../components/ui/Button';
import { FileDropZone } from '../components/FileDropZone';
import { OutputConfig, OutputSettings } from '../components/OutputConfig';
import { ResultCard } from '../components/ResultCard';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useNavIntent, useTaskRunner } from '../contexts/AppStateContext';
import { api } from '../lib/api';
import { basename } from '../lib/format';
import { outputFile, resolveOutputDir } from '../lib/batchRunner';

interface PageItem {
  page: number;
  thumbnail: string;
  rotate: number;
  deleted: boolean;
  width: number;
  height: number;
}

const MULTI_TABS = ['merge', 'img_to_pdf'];

export const PdfToolsScreen: React.FC = () => {
  const { t } = useI18n();
  const { settings: globalSettings } = useSettings();
  const runner = useTaskRunner();

  const [activeTab, setActiveTab] = useState<string>('merge');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const selectedFile = selectedFiles[0] || '';

  const [outputSettings, setOutputSettings] = useState<OutputSettings>({
    mode: 'source',
    customDir: '',
    suffix: '',
    prefix: '',
    autoOpen: globalSettings.autoOpenFolder
  });

  const [pageRanges, setPageRanges] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [dpi, setDpi] = useState<number>(150);
  const [imgFormat, setImgFormat] = useState<string>('PNG');
  const [compressLevel, setCompressLevel] = useState<string>('balanced');
  const [wmText, setWmText] = useState<string>('BẢN NHÁP');
  const [wmOpacity, setWmOpacity] = useState<number>(0.18);
  const [wmColor, setWmColor] = useState<string>('#808080');
  const [wmSize, setWmSize] = useState<number>(56);
  const [numPos, setNumPos] = useState<string>('bottom-center');
  const [numFormat, setNumFormat] = useState<string>('{n} / {total}');
  const [numStart, setNumStart] = useState<number>(1);

  // Organizer
  const [pages, setPages] = useState<PageItem[]>([]);
  const [pagesLoading, setPagesLoading] = useState(false);
  const [pagesError, setPagesError] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  useNavIntent('pdf', (intent) => {
    if (intent.tab) setActiveTab(intent.tab);
    if (intent.files?.length) setSelectedFiles(intent.files);
  });

  const tabs: TabItem[] = [
    { id: 'merge', label: t('pdf.tab_merge') },
    { id: 'organize', label: t('pdf.tab_organize') },
    { id: 'split', label: t('pdf.tab_split') },
    { id: 'compress', label: t('pdf.tab_compress') },
    { id: 'watermark', label: t('pdf.tab_watermark') },
    { id: 'page_numbers', label: t('pdf.tab_page_numbers') },
    { id: 'img_to_pdf', label: t('pdf.tab_img_to_pdf') },
    { id: 'pdf_to_img', label: t('pdf.tab_pdf_to_img') },
    { id: 'password', label: t('pdf.tab_password') },
    { id: 'unlock', label: t('pdf.tab_unlock') },
    { id: 'extract_text', label: t('pdf.tab_extract_text') }
  ];

  const suffixFor: Record<string, string> = {
    merge: '_merged',
    organize: '_organized',
    compress: '_compressed',
    watermark: '_watermarked',
    page_numbers: '_numbered',
    img_to_pdf: '_document',
    password: '_protected',
    unlock: '_unlocked',
    extract_text: '_text'
  };

  // Switching between single/multi-file tabs keeps only what makes sense
  useEffect(() => {
    setResult(null);
    setError('');
    if (!MULTI_TABS.includes(activeTab) && selectedFiles.length > 1) {
      setSelectedFiles((f) => f.filter((p) => p.toLowerCase().endsWith('.pdf')).slice(0, 1));
    }
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load page thumbnails for the organizer
  useEffect(() => {
    if (activeTab !== 'organize' || !selectedFile || !selectedFile.toLowerCase().endsWith('.pdf')) {
      setPages([]);
      return;
    }
    let alive = true;
    setPagesLoading(true);
    setPagesError('');
    api
      ?.executeTask({ action: 'pdf:thumbnails', params: { input_path: selectedFile, max_size: 200 }, silent: true })
      .then((res) => {
        if (!alive) return;
        if (res.success) {
          setPages(res.data.pages.map((p: any) => ({ page: p.page, thumbnail: p.thumbnail, rotate: 0, deleted: false, width: p.width, height: p.height })));
        } else setPagesError(res.error || 'Error');
      })
      .finally(() => alive && setPagesLoading(false));
    return () => {
      alive = false;
    };
  }, [activeTab, selectedFile]);

  const out = (ext: string) =>
    outputFile(outputSettings, selectedFiles[0] || 'document.pdf', globalSettings.defaultOutputDir, suffixFor[activeTab] || '_pdf', ext);
  const outDir = (sub: string) => `${resolveOutputDir(outputSettings, selectedFile, globalSettings.defaultOutputDir)}\\${sub}`;

  const moveFile = (index: number, direction: -1 | 1) => {
    const ni = index + direction;
    if (ni < 0 || ni >= selectedFiles.length) return;
    const copy = [...selectedFiles];
    [copy[index], copy[ni]] = [copy[ni], copy[index]];
    setSelectedFiles(copy);
  };

  const handleExecute = async () => {
    setError('');
    setResult(null);
    let action = '';
    let params: any = {};
    const base = (selectedFile && basename(selectedFile)) || '';

    switch (activeTab) {
      case 'merge':
        if (selectedFiles.length < 2) return setError(t('pdf.need_two'));
        action = 'pdf:merge';
        params = { file_list: selectedFiles, output_path: out('pdf') };
        break;
      case 'organize': {
        const kept = pages.filter((p) => !p.deleted);
        if (kept.length === 0) return setError(t('pdf.no_pages_left'));
        action = 'pdf:organize';
        params = {
          input_path: selectedFile,
          output_path: out('pdf'),
          page_order: kept.map((p) => p.page),
          page_actions: kept.filter((p) => p.rotate % 360 !== 0).map((p) => ({ page: p.page, rotate: ((p.rotate % 360) + 360) % 360 }))
        };
        break;
      }
      case 'split':
        action = 'pdf:split';
        params = { input_path: selectedFile, output_dir: outDir(`${basename(selectedFile).replace(/\.pdf$/i, '')}_split`), page_ranges: pageRanges || undefined };
        break;
      case 'img_to_pdf':
        action = 'pdf:images_to_pdf';
        params = { image_paths: selectedFiles, output_path: out('pdf') };
        break;
      case 'pdf_to_img':
        action = 'pdf:pdf_to_images';
        params = { input_path: selectedFile, output_dir: outDir(`${basename(selectedFile).replace(/\.pdf$/i, '')}_images`), dpi, format: imgFormat };
        break;
      case 'compress':
        action = 'pdf:compress';
        params = { input_path: selectedFile, output_path: out('pdf'), level: compressLevel };
        break;
      case 'watermark':
        if (!wmText.trim()) return setError(t('pdf.need_text'));
        action = 'pdf:watermark';
        params = { input_path: selectedFile, output_path: out('pdf'), text: wmText, opacity: wmOpacity, color: wmColor, font_size: wmSize };
        break;
      case 'page_numbers':
        action = 'pdf:page_numbers';
        params = { input_path: selectedFile, output_path: out('pdf'), position: numPos, format: numFormat, start_number: numStart };
        break;
      case 'password':
        if (!password) return setError(t('pdf.need_password'));
        action = 'pdf:protect';
        params = { input_path: selectedFile, output_path: out('pdf'), password };
        break;
      case 'unlock':
        if (!password) return setError(t('pdf.need_password'));
        action = 'pdf:unlock';
        params = { input_path: selectedFile, output_path: out('pdf'), password };
        break;
      case 'extract_text':
        action = 'pdf:extract_text';
        params = { input_path: selectedFile, output_path: out('txt') };
        break;
    }

    const label = `${tabs.find((x) => x.id === activeTab)?.label}${base ? `: ${base}` : ''}`;
    const started = Date.now();
    const res = await runner.run(action, params, label);
    if (res.success) {
      setResult({ ...res.data, durationMs: Date.now() - started });
      const p = res.data?.output_path || res.data?.output_files?.[0];
      if (outputSettings.autoOpen && p) api?.revealFile(p);
      if (activeTab === 'password' || activeTab === 'unlock') setPassword('');
    } else {
      setError(res.error || 'Error');
    }
  };

  const isMulti = MULTI_TABS.includes(activeTab);
  const canRun = isMulti ? selectedFiles.length > 0 : !!selectedFile && (activeTab !== 'organize' || pages.length > 0);

  const reorder = (from: number, to: number) => {
    if (from === to) return;
    setPages((prev) => {
      const c = prev.slice();
      const [it] = c.splice(from, 1);
      c.splice(to, 0, it);
      return c;
    });
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <FileText className="w-5 h-5" />
          <span>{t('pdf.title')}</span>
        </h1>
        <p className="text-xs text-muted mt-0.5">{t('pdf.subtitle')}</p>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <FileDropZone
        files={selectedFiles}
        onFilesChange={setSelectedFiles}
        multiple={isMulti}
        acceptLabel={activeTab === 'img_to_pdf' ? 'PNG, JPG, WebP, BMP, TIFF' : 'PDF (*.pdf)'}
        filters={
          activeTab === 'img_to_pdf'
            ? [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tif', 'tiff'] }]
            : [{ name: 'PDF Documents', extensions: ['pdf'] }]
        }
      />

      {/* Merge / images order */}
      {isMulti && selectedFiles.length > 1 && (
        <div className="p-4 bg-surface rounded-xl border border-default space-y-2">
          <p className="text-xs text-muted font-medium">{t('pdf.merge_queue_desc')}</p>
          <div className="space-y-1 max-h-56 overflow-y-auto">
            {selectedFiles.map((fp, i) => (
              <div key={fp} className="flex items-center justify-between p-2 rounded-lg bg-subtle border border-default text-xs">
                <span className="font-mono text-primary truncate max-w-[75%]">
                  {i + 1}. {basename(fp)}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button disabled={i === 0} onClick={() => moveFile(i, -1)} aria-label="Move up" className="p-1 rounded text-muted hover:text-primary disabled:opacity-30 cursor-pointer">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button disabled={i === selectedFiles.length - 1} onClick={() => moveFile(i, 1)} aria-label="Move down" className="p-1 rounded text-muted hover:text-primary disabled:opacity-30 cursor-pointer">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Page organizer */}
      {activeTab === 'organize' && selectedFile && (
        <div className="p-4 bg-surface rounded-xl border border-default space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">
              {pagesLoading
                ? t('pdf.loading_pages')
                : t('pdf.organizer_hint', { kept: pages.filter((p) => !p.deleted).length, total: pages.length })}
            </p>
            {pages.length > 0 && (
              <div className="flex gap-1">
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
          {pagesLoading && (
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[3/4] rounded-lg skeleton" />
              ))}
            </div>
          )}
          {!pagesLoading && pages.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3 max-h-[520px] overflow-y-auto p-1">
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

      {/* Options */}
      <div className="p-5 rounded-xl bg-surface border border-default space-y-4">
        {activeTab === 'split' && (
          <div>
            <label className="field-label">{t('pdf.split_ranges_label')}</label>
            <input type="text" value={pageRanges} onChange={(e) => setPageRanges(e.target.value)} placeholder={t('pdf.split_placeholder')} className="field font-mono" />
          </div>
        )}

        {activeTab === 'compress' && (
          <div>
            <p className="field-label">{t('pdf.compress_level')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {['lossless', 'light', 'balanced', 'strong'].map((lv) => (
                <button
                  key={lv}
                  onClick={() => setCompressLevel(lv)}
                  aria-pressed={compressLevel === lv}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer ${compressLevel === lv ? 'border-[var(--text-primary)] bg-subtle' : 'border-default hover:border-hover'}`}
                >
                  <p className="text-xs font-medium text-primary">{t(`pdf.level_${lv}`)}</p>
                  <p className="text-[10px] text-muted">{t(`pdf.level_${lv}_desc`)}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'watermark' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="field-label">{t('pdf.wm_text')}</label>
              <input value={wmText} onChange={(e) => setWmText(e.target.value)} className="field" />
            </div>
            <div>
              <label className="field-label">
                {t('pdf.wm_opacity')}: {Math.round(wmOpacity * 100)}%
              </label>
              <input type="range" min={0.05} max={0.8} step={0.01} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="slider-minimal" />
            </div>
            <div>
              <label className="field-label">
                {t('pdf.wm_size')}: {wmSize}pt
              </label>
              <input type="range" min={16} max={120} value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} className="slider-minimal" />
            </div>
            <div className="flex items-center gap-2">
              <input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="h-8 w-10 rounded border border-default bg-transparent cursor-pointer" />
              <span className="text-xs text-muted font-mono">{wmColor}</span>
            </div>
          </div>
        )}

        {activeTab === 'page_numbers' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="field-label">{t('pdf.num_position')}</label>
              <select value={numPos} onChange={(e) => setNumPos(e.target.value)} className="field">
                {['bottom-center', 'bottom-right', 'bottom-left', 'top-center', 'top-right', 'top-left'].map((p) => (
                  <option key={p} value={p}>
                    {t(`pdf.pos_${p}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">{t('pdf.num_format')}</label>
              <select value={numFormat} onChange={(e) => setNumFormat(e.target.value)} className="field">
                <option value="{n} / {total}">1 / 10</option>
                <option value="{n}">1</option>
                <option value="Trang {n}">Trang 1</option>
                <option value="Trang {n} / {total}">Trang 1 / 10</option>
                <option value="Page {n} of {total}">Page 1 of 10</option>
                <option value="- {n} -">- 1 -</option>
              </select>
            </div>
            <div>
              <label className="field-label">{t('pdf.num_start')}</label>
              <input type="number" min={0} value={numStart} onChange={(e) => setNumStart(Number(e.target.value) || 1)} className="field font-mono" />
            </div>
          </div>
        )}

        {(activeTab === 'password' || activeTab === 'unlock') && (
          <div>
            <label className="field-label">{activeTab === 'password' ? t('pdf.password_label') : t('pdf.unlock_label')}</label>
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field" />
            {activeTab === 'unlock' && <p className="text-[11px] text-muted mt-1.5">{t('pdf.unlock_note')}</p>}
          </div>
        )}

        {activeTab === 'pdf_to_img' && (
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <div>
              <label className="field-label">DPI</label>
              <select value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="field">
                <option value="96">96 (Web)</option>
                <option value="150">150 ({t('pdf.dpi_standard')})</option>
                <option value="200">200 ({t('pdf.dpi_sharp')})</option>
                <option value="300">300 ({t('pdf.dpi_print')})</option>
              </select>
            </div>
            <div>
              <label className="field-label">{t('pdf.image_format')}</label>
              <select value={imgFormat} onChange={(e) => setImgFormat(e.target.value)} className="field">
                <option value="PNG">PNG</option>
                <option value="JPG">JPG</option>
              </select>
            </div>
          </div>
        )}

        <OutputConfig settings={outputSettings} onChange={setOutputSettings} defaultSuffix={suffixFor[activeTab] || '_pdf'} sampleSourceFile={selectedFile} />

        <div className="flex items-center gap-2 pt-1">
          <Button variant="primary" size="lg" loading={runner.running} disabled={runner.running || !canRun} onClick={handleExecute} icon={<ArrowRight className="w-4 h-4" />}>
            {runner.running ? t('action.processing') : t('action.execute')}
          </Button>
          {runner.running && (
            <Button variant="outline" onClick={runner.cancel} icon={<Square className="w-3.5 h-3.5" />}>
              {t('action.cancel')}
            </Button>
          )}
          {runner.running && runner.message && (
            <span className="text-[11px] text-muted flex items-center gap-1.5">
              <Loader2 className="w-3 h-3 animate-spin" /> {runner.message}
            </span>
          )}
        </div>

        {result && (
          <ResultCard
            success
            outputPath={result.output_path || (result.output_files ? result.output_files[0] : undefined)}
            extraFiles={result.output_files}
            inputSize={result.input_size}
            outputSize={result.output_size}
            reductionPercent={result.reduction_percent}
            durationMs={result.durationMs}
            message={
              result.output_files
                ? t('result.files_created', { count: result.output_files.length })
                : result.page_count
                ? t('pdf.page_count_result', { count: result.page_count })
                : undefined
            }
          />
        )}
        {error && <ResultCard success={false} error={error} />}
      </div>
    </div>
  );
};
