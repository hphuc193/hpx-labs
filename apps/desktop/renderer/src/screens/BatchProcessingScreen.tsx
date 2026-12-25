import React, { useMemo, useState } from 'react';
import { Zap, Play, Square, RotateCcw, Download, Copy, Check, Image as ImageIcon, FileText, Video, Music, Hash, FileType2, FileSpreadsheet } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { useNavIntent } from '../contexts/AppStateContext';
import { FileDropZone } from '../components/FileDropZone';
import { OutputConfig, OutputSettings } from '../components/OutputConfig';
import { Button } from '../components/ui/Button';
import { ParamsEditor, JobList, hideIrrelevantParams } from '../components/PipelineUI';
import { getStepDef, defaultParams, KIND_EXTS, kindOf, MediaKind, toWorkerSteps } from '../lib/pipelineSteps';
import { useBatchRunner, resolveOutputDir, outputStem, summarize, downloadCsv } from '../lib/batchRunner';
import { basename, extname } from '../lib/format';
import { api } from '../lib/api';

interface BatchOp {
  id: string;
  kind: MediaKind | 'any';
  step?: string;
  suffix: string;
  name: { vi: string; en: string };
}

const OPS: BatchOp[] = [
  { id: 'img_convert', kind: 'image', step: 'image.convert', suffix: '_converted', name: { vi: 'Chuyển định dạng / Nén ảnh', en: 'Convert / compress images' } },
  { id: 'img_resize', kind: 'image', step: 'image.resize', suffix: '_resized', name: { vi: 'Đổi kích thước ảnh', en: 'Resize images' } },
  { id: 'img_watermark', kind: 'image', step: 'image.watermark', suffix: '_wm', name: { vi: 'Đóng dấu chữ lên ảnh', en: 'Watermark images' } },
  { id: 'img_adjust', kind: 'image', step: 'image.adjust', suffix: '_adjusted', name: { vi: 'Chỉnh màu & làm nét', en: 'Adjust colors' } },
  { id: 'img_rembg', kind: 'image', step: 'image.remove_bg', suffix: '_nobg', name: { vi: 'Tách nền AI', en: 'AI background removal' } },
  { id: 'img_strip', kind: 'image', step: 'image.strip_metadata', suffix: '_clean', name: { vi: 'Xóa EXIF / GPS', en: 'Strip EXIF / GPS' } },
  { id: 'pdf_compress', kind: 'pdf', step: 'pdf.compress', suffix: '_compressed', name: { vi: 'Nén PDF', en: 'Compress PDFs' } },
  { id: 'pdf_watermark', kind: 'pdf', step: 'pdf.watermark', suffix: '_wm', name: { vi: 'Đóng dấu PDF', en: 'Watermark PDFs' } },
  { id: 'pdf_numbers', kind: 'pdf', step: 'pdf.page_numbers', suffix: '_numbered', name: { vi: 'Đánh số trang PDF', en: 'Number PDF pages' } },
  { id: 'img_pdf', kind: 'image', step: 'image.to_pdf', suffix: '', name: { vi: 'Ảnh sang PDF', en: 'Images to PDF' } },
  { id: 'pdf_word', kind: 'pdf', step: 'pdf.to_word', suffix: '', name: { vi: 'PDF sang Word', en: 'PDF to Word' } },
  { id: 'pdf_excel', kind: 'pdf', step: 'pdf.to_excel', suffix: '', name: { vi: 'PDF sang Excel', en: 'PDF to Excel' } },
  { id: 'pdf_ocr', kind: 'pdf', step: 'pdf.ocr', suffix: '_ocr', name: { vi: 'Đọc chữ bản scan (OCR)', en: 'OCR scanned PDFs' } },
  { id: 'word_pdf', kind: 'word', step: 'word.to_pdf', suffix: '', name: { vi: 'Word sang PDF', en: 'Word to PDF' } },
  { id: 'word_replace', kind: 'word', step: 'word.replace', suffix: '_replaced', name: { vi: 'Tìm và thay trong Word', en: 'Find and replace in Word' } },
  { id: 'excel_pdf', kind: 'excel', step: 'excel.to_pdf', suffix: '', name: { vi: 'Excel sang PDF', en: 'Excel to PDF' } },
  { id: 'excel_clean', kind: 'excel', step: 'excel.clean', suffix: '_clean', name: { vi: 'Làm sạch dữ liệu Excel', en: 'Clean Excel data' } },
  { id: 'video_compress', kind: 'video', step: 'video.compress', suffix: '_compressed', name: { vi: 'Nén / chuyển video', en: 'Compress videos' } },
  { id: 'video_audio', kind: 'video', step: 'video.extract_audio', suffix: '', name: { vi: 'Tách âm thanh từ video', en: 'Extract audio' } },
  { id: 'audio_convert', kind: 'audio', step: 'audio.convert', suffix: '', name: { vi: 'Chuyển đổi âm thanh', en: 'Convert audio' } },
  { id: 'audio_normalize', kind: 'audio', step: 'audio.normalize', suffix: '_normalized', name: { vi: 'Chuẩn hóa âm lượng', en: 'Normalize audio' } },
  { id: 'hash', kind: 'any', suffix: '', name: { vi: 'Tính mã băm SHA-256 / MD5', en: 'Compute SHA-256 / MD5 hashes' } }
];

const KIND_ICON = { image: ImageIcon, pdf: FileText, word: FileType2, excel: FileSpreadsheet, video: Video, audio: Music, any: Hash };

export const BatchProcessingScreen: React.FC = () => {
  const { t, language } = useI18n();
  const { settings } = useSettings();
  const { toast } = useToast();
  const [files, setFiles] = useState<string[]>([]);
  const [opId, setOpId] = useState<string>('img_convert');
  const [paramsByOp, setParamsByOp] = useState<Record<string, Record<string, any>>>({});
  const [output, setOutput] = useState<OutputSettings>({ mode: 'source', customDir: '', suffix: '', prefix: '', autoOpen: false });
  const [copied, setCopied] = useState<string | null>(null);
  const runner = useBatchRunner();

  useNavIntent('batch', (intent) => {
    if (intent.files?.length) {
      setFiles(intent.files);
      runner.reset(intent.files);
      const k = kindOf(intent.files[0]);
      const op = OPS.find((o) => o.kind === k);
      if (op) setOpId(op.id);
    }
  });

  const op = OPS.find((o) => o.id === opId)!;
  const stepDef = op.step ? getStepDef(op.step) : undefined;
  const params = paramsByOp[opId] || (op.step ? defaultParams(op.step) : {});

  const eligible = useMemo(
    () => files.filter((f) => op.kind === 'any' || KIND_EXTS[op.kind as MediaKind].includes(extname(f))),
    [files, op]
  );
  const ineligible = files.length - eligible.length;

  const counts = useMemo(() => {
    const c: Record<string, number> = { image: 0, pdf: 0, word: 0, excel: 0, video: 0, audio: 0 };
    files.forEach((f) => {
      const k = kindOf(f);
      if (k) c[k]++;
    });
    return c;
  }, [files]);

  const buildJob = (path: string) => {
    if (op.kind !== 'any' && !KIND_EXTS[op.kind as MediaKind].includes(extname(path))) {
      return language === 'vi' ? 'Bỏ qua: định dạng không phù hợp' : 'Skipped: unsupported format';
    }
    if (op.id === 'hash') {
      return { action: 'file:hashes', params: { input_path: path }, label: `${t('batch.hash_label')}: ${basename(path)}` };
    }
    return {
      action: 'pipeline:run',
      label: `${op.name[language]}: ${basename(path)}`,
      params: {
        input_path: path,
        steps: toWorkerSteps([{ uid: 'x', type: op.step!, params }]),
        output_dir: resolveOutputDir(output, path, settings.defaultOutputDir),
        output_stem: outputStem(output, path, op.suffix)
      }
    };
  };

  const start = async (onlyFailed = false) => {
    if (files.length === 0) return;
    const indices = onlyFailed
      ? runner.jobs.map((j, i) => (j.status === 'failed' || j.status === 'cancelled' ? i : -1)).filter((i) => i >= 0)
      : undefined;
    const results = await runner.run(files, buildJob, settings.maxParallelTasks || 2, indices);
    const s = summarize(results);
    toast({
      kind: s.failed > 0 ? 'warning' : 'success',
      title: t('batch.done_title'),
      message: t('batch.done_message', { success: s.success, failed: s.failed }),
      actions:
        s.success > 0 && results.find((r) => r.outputPath)
          ? [{ label: t('action.open_folder'), onClick: () => api?.revealFile(results.find((r) => r.outputPath)!.outputPath!) }]
          : undefined
    });
  };

  const exportReport = () => {
    const rows: (string | number | undefined)[][] = [['file', 'status', 'output', 'input_bytes', 'output_bytes', 'duration_ms', 'sha256', 'md5', 'error']];
    runner.jobs.forEach((j) =>
      rows.push([j.path, j.status, j.outputPath, j.inputSize, j.outputSize, j.durationMs, j.data?.sha256, j.data?.md5, j.error])
    );
    downloadCsv(`hpx_batch_${opId}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`, rows);
  };

  const failedCount = runner.jobs.filter((j) => j.status === 'failed' || j.status === 'cancelled').length;
  const hashJobs = op.id === 'hash' ? runner.jobs.filter((j) => j.status === 'success' && j.data?.sha256) : [];

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
          <Zap className="w-5 h-5" />
          <span>{t('batch.title')}</span>
        </h1>
        <p className="text-secondary text-xs mt-1">{t('batch.subtitle')}</p>
      </div>

      <FileDropZone
        files={files}
        onFilesChange={(f) => {
          setFiles(f);
          runner.reset(f);
        }}
        multiple
        subtitle={t('batch.drop_hint')}
      />

      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {(Object.keys(counts) as MediaKind[])
            .filter((k) => counts[k] > 0)
            .map((k) => {
              const Icon = KIND_ICON[k];
              return (
                <span key={k} className="px-2 py-0.5 rounded-md bg-subtle border border-default text-secondary flex items-center gap-1">
                  <Icon className="w-3 h-3" /> {counts[k]} {t(`batch.kind_${k}`)}
                </span>
              );
            })}
        </div>
      )}

      <div className="p-5 rounded-xl bg-surface border border-default space-y-4">
        <div>
          <p className="field-label">{t('batch.choose_op')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {OPS.map((o) => {
              const Icon = KIND_ICON[o.kind];
              const n = o.kind === 'any' ? files.length : counts[o.kind] || 0;
              return (
                <button
                  key={o.id}
                  onClick={() => setOpId(o.id)}
                  disabled={runner.running}
                  className={`px-3 py-2 rounded-lg border text-left text-xs flex items-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    opId === o.id ? 'border-[var(--text-primary)] bg-subtle text-primary font-medium' : 'border-default text-secondary hover:border-hover hover:text-primary'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate flex-1">{o.name[language]}</span>
                  {files.length > 0 && <span className={`text-[10px] font-mono ${n > 0 ? 'text-primary' : 'text-disabled'}`}>{n}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {stepDef && stepDef.params.length > 0 && (
          <div className="p-3.5 rounded-lg bg-subtle border border-default">
            <ParamsEditor
              defs={stepDef.params}
              values={params}
              onChange={(v) => setParamsByOp((prev) => ({ ...prev, [opId]: v }))}
              hide={hideIrrelevantParams}
            />
          </div>
        )}

        {op.id !== 'hash' && (
          <OutputConfig settings={output} onChange={setOutput} defaultSuffix={op.suffix} sampleSourceFile={eligible[0]} />
        )}

        {ineligible > 0 && (
          <p className="text-[11px] text-[var(--warning)]">{t('batch.ineligible', { count: ineligible })}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {!runner.running ? (
            <Button variant="primary" size="lg" onClick={() => start(false)} disabled={eligible.length === 0} icon={<Play className="w-4 h-4" />}>
              {t('batch.start', { count: eligible.length })}
            </Button>
          ) : (
            <Button variant="danger" size="lg" onClick={runner.cancel} icon={<Square className="w-4 h-4" />}>
              {t('batch.stop')}
            </Button>
          )}
          {!runner.running && failedCount > 0 && (
            <Button variant="outline" onClick={() => start(true)} icon={<RotateCcw className="w-3.5 h-3.5" />}>
              {t('batch.retry_failed', { count: failedCount })}
            </Button>
          )}
          {!runner.running && runner.finishedAt && (
            <Button variant="ghost" onClick={exportReport} icon={<Download className="w-3.5 h-3.5" />}>
              {t('batch.export_report')}
            </Button>
          )}
          <span className="text-[11px] text-muted ml-auto">{t('batch.parallel_hint', { count: settings.maxParallelTasks })}</span>
        </div>

        <JobList jobs={runner.jobs.filter((j) => j.status !== 'pending' || runner.running || runner.finishedAt)} startedAt={runner.startedAt} finishedAt={runner.finishedAt} />

        {hashJobs.length > 0 && (
          <div className="border border-default rounded-lg overflow-hidden">
            <table className="w-full text-[11px]">
              <thead className="bg-subtle text-muted">
                <tr>
                  <th className="text-left px-3 py-1.5 font-medium">{t('batch.file')}</th>
                  <th className="text-left px-3 py-1.5 font-medium">SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {hashJobs.map((j) => (
                  <tr key={j.path}>
                    <td className="px-3 py-1.5 font-mono text-primary truncate max-w-[200px]">{basename(j.path)}</td>
                    <td className="px-3 py-1.5 font-mono text-secondary">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(j.data.sha256);
                          setCopied(j.path);
                          setTimeout(() => setCopied(null), 1500);
                        }}
                        className="flex items-center gap-1.5 hover:text-primary cursor-pointer text-left break-all selectable"
                      >
                        {copied === j.path ? <Check className="w-3 h-3 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
                        {j.data.sha256}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
