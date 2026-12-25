import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Play,
  Square,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Upload,
  Download,
  Copy,
  AlertTriangle,
  RotateCcw,
  BookmarkCheck,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { useNavIntent } from '../contexts/AppStateContext';
import { FileDropZone } from '../components/FileDropZone';
import { OutputConfig, OutputSettings } from '../components/OutputConfig';
import { Button } from '../components/ui/Button';
import { ParamsEditor, JobList, hideIrrelevantParams } from '../components/PipelineUI';
import {
  STEP_DEFS,
  getStepDef,
  newStep,
  PipelineStep,
  validatePipeline,
  toWorkerSteps,
  KIND_EXTS,
  MediaKind,
  kindAfter
} from '../lib/pipelineSteps';
import { useBatchRunner, resolveOutputDir, outputStem, summarize } from '../lib/batchRunner';
import { basename, extname } from '../lib/format';
import { api } from '../lib/api';

interface Workflow {
  id: string;
  name: string;
  description?: string;
  builtin?: boolean;
  steps: PipelineStep[];
}

const STORAGE_KEY = 'hpx_workflows_v2';

const TEMPLATES = (lang: 'vi' | 'en'): Workflow[] => [
  {
    id: 'tpl_contract',
    builtin: true,
    name: lang === 'vi' ? 'Hợp đồng Word thành PDF' : 'Word contract to PDF',
    description: lang === 'vi' ? 'Word → PDF → đánh số trang → nén' : 'Word → PDF → page numbers → compress',
    steps: [newStep('word.to_pdf'), newStep('pdf.page_numbers'), newStep('pdf.compress', { level: 'light' })]
  },
  {
    id: 'tpl_excel_report',
    builtin: true,
    name: lang === 'vi' ? 'Báo cáo Excel gọn gàng' : 'Tidy Excel report',
    description: lang === 'vi' ? 'Làm sạch dữ liệu → PDF' : 'Clean data → PDF',
    steps: [newStep('excel.clean'), newStep('excel.to_pdf')]
  },
  {
    id: 'tpl_scan_word',
    builtin: true,
    name: lang === 'vi' ? 'Bản scan thành Word' : 'Scan to Word',
    description: lang === 'vi' ? 'Đọc chữ OCR → Word chỉnh sửa được' : 'OCR → editable Word',
    steps: [newStep('pdf.ocr'), newStep('pdf.to_word')]
  },
  {
    id: 'tpl_ecommerce',
    builtin: true,
    name: lang === 'vi' ? 'Ảnh sản phẩm TMĐT' : 'E-commerce product photos',
    description: lang === 'vi' ? 'Tách nền trắng → 1000px → WebP' : 'White background → 1000px → WebP',
    steps: [
      newStep('image.remove_bg', { bg_color: '#FFFFFF' }),
      newStep('image.resize', { mode: 'fit', width: 1000, height: 1000 }),
      newStep('image.convert', { format: 'WEBP', quality: 85 })
    ]
  },
  {
    id: 'tpl_social',
    builtin: true,
    name: lang === 'vi' ? 'Chia sẻ mạng xã hội' : 'Social media ready',
    description: lang === 'vi' ? 'Xóa GPS → 1080px → watermark → JPEG' : 'Strip GPS → 1080px → watermark → JPEG',
    steps: [
      newStep('image.strip_metadata'),
      newStep('image.resize', { mode: 'fit', width: 1080, height: 1080 }),
      newStep('image.watermark', { text: '© HPX labs', position: 'bottom-right' }),
      newStep('image.convert', { format: 'JPEG', quality: 85 })
    ]
  },
  {
    id: 'tpl_web',
    builtin: true,
    name: lang === 'vi' ? 'Tối ưu ảnh cho website' : 'Web image optimization',
    description: lang === 'vi' ? 'Giới hạn 1920px → làm nét → WebP 80%' : 'Max 1920px → sharpen → WebP 80%',
    steps: [
      newStep('image.resize', { mode: 'fit', width: 1920, height: 1920 }),
      newStep('image.adjust', { sharpen: true }),
      newStep('image.convert', { format: 'WEBP', quality: 80 })
    ]
  },
  {
    id: 'tpl_pdf_share',
    builtin: true,
    name: lang === 'vi' ? 'Chuẩn bị PDF gửi đi' : 'PDF ready to share',
    description: lang === 'vi' ? 'Đánh số trang → đóng dấu → nén' : 'Page numbers → watermark → compress',
    steps: [
      newStep('pdf.page_numbers'),
      newStep('pdf.watermark', { text: lang === 'vi' ? 'BẢN SAO' : 'COPY' }),
      newStep('pdf.compress', { level: 'balanced' })
    ]
  },
  {
    id: 'tpl_podcast',
    builtin: true,
    name: lang === 'vi' ? 'Video thành podcast' : 'Video to podcast',
    description: lang === 'vi' ? 'Tách âm thanh → chuẩn hóa âm lượng' : 'Extract audio → normalize loudness',
    steps: [newStep('video.extract_audio', { format: 'mp3', bitrate: '192k' }), newStep('audio.normalize')]
  }
];

function loadUserWorkflows(): Workflow[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((w) => w && Array.isArray(w.steps)) : [];
  } catch (e) {
    return [];
  }
}

function saveUserWorkflows(list: Workflow[]) {
  // Never persist passwords inside saved workflows
  const safe = list.map((w) => ({
    ...w,
    steps: w.steps.map((s) => (s.type === 'pdf.protect' ? { ...s, params: { ...s.params, password: '' } } : s))
  }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
}

export const WorkflowsScreen: React.FC = () => {
  const { t, language } = useI18n();
  const { settings } = useSettings();
  const { toast } = useToast();
  const templates = useMemo(() => TEMPLATES(language), [language]);
  const [userFlows, setUserFlows] = useState<Workflow[]>(loadUserWorkflows);
  const [current, setCurrent] = useState<Workflow>(() => ({ ...templates[0], steps: templates[0].steps.map((s) => ({ ...s })) }));
  const [dirty, setDirty] = useState(false);
  const [expandedStep, setExpandedStep] = useState<string | null>(null);
  const [addType, setAddType] = useState<string>('');
  const [files, setFiles] = useState<string[]>([]);
  const [output, setOutput] = useState<OutputSettings>({ mode: 'source', customDir: '', suffix: '', prefix: '', autoOpen: false });
  const runner = useBatchRunner();
  const importRef = useRef<HTMLInputElement>(null);

  useNavIntent('workflow', (intent) => {
    if (intent.files?.length) {
      setFiles(intent.files);
      runner.reset(intent.files);
    }
  });

  useEffect(() => saveUserWorkflows(userFlows), [userFlows]);

  const errors = validatePipeline(current.steps, language);
  const inputKind: MediaKind | null = current.steps.length ? getStepDef(current.steps[0].type)?.kind || null : null;
  const outKind = kindAfter(current.steps, inputKind);
  const eligible = files.filter((f) => inputKind && KIND_EXTS[inputKind].includes(extname(f)));

  const update = (steps: PipelineStep[]) => {
    setCurrent((c) => ({ ...c, steps }));
    setDirty(true);
  };

  const selectFlow = (w: Workflow) => {
    if (dirty && !window.confirm(t('workflow.discard_changes'))) return;
    setCurrent({ ...w, steps: w.steps.map((s) => ({ ...s, params: { ...s.params } })) });
    setDirty(false);
    setExpandedStep(null);
  };

  const save = () => {
    const name = (current.name || '').trim() || t('workflow.untitled');
    if (current.builtin || !userFlows.some((w) => w.id === current.id)) {
      const wf: Workflow = { ...current, id: `wf_${Date.now().toString(36)}`, builtin: false, name: current.builtin ? `${name} (${t('workflow.copy')})` : name };
      setUserFlows((prev) => [...prev, wf]);
      setCurrent(wf);
    } else {
      setUserFlows((prev) => prev.map((w) => (w.id === current.id ? { ...current, name } : w)));
    }
    setDirty(false);
    toast({ kind: 'success', title: t('workflow.saved') });
  };

  const remove = (id: string) => {
    if (!window.confirm(t('workflow.confirm_delete'))) return;
    setUserFlows((prev) => prev.filter((w) => w.id !== id));
    if (current.id === id) selectFlow(templates[0]);
  };

  const exportFlow = () => {
    const data = { format: 'hpx-workflow', version: 1, name: current.name, description: current.description, steps: current.steps.map(({ type, params }) => ({ type, params: type === 'pdf.protect' ? { ...params, password: '' } : params })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(current.name || 'workflow').replace(/[^\w\-]+/g, '_')}.hpxflow.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFlow = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data.format !== 'hpx-workflow' || !Array.isArray(data.steps)) throw new Error(t('workflow.invalid_file'));
      const steps = data.steps.filter((s: any) => getStepDef(s?.type)).map((s: any) => newStep(s.type, s.params));
      if (steps.length === 0) throw new Error(t('workflow.invalid_file'));
      const wf: Workflow = { id: `wf_${Date.now().toString(36)}`, name: String(data.name || t('workflow.untitled')).slice(0, 80), description: data.description, steps };
      setUserFlows((prev) => [...prev, wf]);
      setCurrent(wf);
      setDirty(false);
      toast({ kind: 'success', title: t('workflow.imported'), message: wf.name });
    } catch (e: any) {
      toast({ kind: 'error', title: t('workflow.import_failed'), message: e.message });
    }
  };

  const run = async (onlyFailed = false) => {
    if (errors.length || eligible.length === 0) return;
    const workerSteps = toWorkerSteps(current.steps);
    const indices = onlyFailed
      ? runner.jobs.map((j, i) => (j.status === 'failed' || j.status === 'cancelled' ? i : -1)).filter((i) => i >= 0)
      : undefined;
    const results = await runner.run(
      files,
      (path) => {
        if (!inputKind || !KIND_EXTS[inputKind].includes(extname(path))) {
          return language === 'vi' ? 'Bỏ qua: không phù hợp bước đầu tiên' : 'Skipped: not valid for first step';
        }
        return {
          action: 'pipeline:run',
          label: `${current.name}: ${basename(path)}`,
          params: {
            input_path: path,
            steps: workerSteps,
            output_dir: resolveOutputDir(output, path, settings.defaultOutputDir),
            output_stem: outputStem(output, path, '_final')
          }
        };
      },
      settings.maxParallelTasks || 2,
      indices
    );
    const s = summarize(results);
    const first = results.find((r) => r.outputPath);
    toast({
      kind: s.failed ? 'warning' : 'success',
      title: t('workflow.finished', { name: current.name }),
      message: t('batch.done_message', { success: s.success, failed: s.failed }),
      actions: first ? [{ label: t('action.open_folder'), onClick: () => api?.revealFile(first.outputPath!) }] : undefined
    });
  };

  const compatibleAdds = STEP_DEFS.filter((d) => !outKind || d.kind === outKind);
  const failedCount = runner.jobs.filter((j) => j.status === 'failed' || j.status === 'cancelled').length;

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-12">
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
            <Sparkles className="w-5 h-5" />
            <span>{t('workflow.title')}</span>
          </h1>
          <p className="text-secondary text-xs mt-1">{t('workflow.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importFlow(f);
              e.target.value = '';
            }}
          />
          <Button variant="outline" onClick={() => importRef.current?.click()} icon={<Upload className="w-3.5 h-3.5" />}>
            {t('workflow.import')}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setCurrent({ id: `new_${Date.now()}`, name: t('workflow.untitled'), steps: [] });
              setDirty(true);
            }}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            {t('workflow.new')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5">
        {/* Library */}
        <aside className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{t('workflow.templates')}</p>
            {templates.map((w) => (
              <button
                key={w.id}
                onClick={() => selectFlow(w)}
                className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                  current.id === w.id ? 'border-[var(--text-primary)] bg-subtle' : 'border-default bg-surface hover:border-hover'
                }`}
              >
                <p className="text-xs font-medium text-primary flex items-center gap-1.5">
                  <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{w.name}</span>
                </p>
                <p className="text-[10px] text-muted mt-0.5 line-clamp-1">{w.description}</p>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{t('workflow.my_workflows')}</p>
            {userFlows.length === 0 && <p className="text-[11px] text-muted px-1">{t('workflow.none_saved')}</p>}
            {userFlows.map((w) => (
              <div
                key={w.id}
                className={`group flex items-center gap-1 p-2.5 rounded-lg border transition-colors ${
                  current.id === w.id ? 'border-[var(--text-primary)] bg-subtle' : 'border-default bg-surface hover:border-hover'
                }`}
              >
                <button onClick={() => selectFlow(w)} className="flex-1 min-w-0 text-left cursor-pointer">
                  <p className="text-xs font-medium text-primary truncate">{w.name}</p>
                  <p className="text-[10px] text-muted">{t('workflow.step_count', { count: w.steps.length })}</p>
                </button>
                <button onClick={() => remove(w.id)} aria-label={t('action.remove')} className="p-1 rounded text-muted hover:text-[var(--danger)] opacity-0 group-hover:opacity-100 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        {/* Editor & runner */}
        <div className="space-y-4 min-w-0">
          <div className="p-4 rounded-xl bg-surface border border-default space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={current.name}
                onChange={(e) => {
                  setCurrent((c) => ({ ...c, name: e.target.value }));
                  setDirty(true);
                }}
                aria-label={t('workflow.name')}
                className="field flex-1 min-w-[200px] text-sm font-semibold"
              />
              <Button variant={dirty ? 'primary' : 'outline'} onClick={save} icon={<Save className="w-3.5 h-3.5" />}>
                {current.builtin ? t('workflow.save_copy') : t('action.save')}
              </Button>
              <Button variant="ghost" onClick={exportFlow} icon={<Download className="w-3.5 h-3.5" />} title={t('workflow.export')} />
              <Button
                variant="ghost"
                onClick={() => {
                  const copy = { ...current, id: `new_${Date.now()}`, builtin: false, name: `${current.name} (${t('workflow.copy')})`, steps: current.steps.map((s) => newStep(s.type, s.params)) };
                  setCurrent(copy);
                  setDirty(true);
                }}
                icon={<Copy className="w-3.5 h-3.5" />}
                title={t('workflow.duplicate')}
              />
            </div>

            {/* Steps */}
            <ol className="space-y-2">
              {current.steps.map((st, i) => {
                const def = getStepDef(st.type);
                const open = expandedStep === st.uid;
                return (
                  <li key={st.uid} className="rounded-lg border border-default bg-subtle">
                    <div className="flex items-center gap-2.5 p-2.5">
                      <span className="w-6 h-6 rounded-full bg-surface border border-default text-[11px] font-mono font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                      <button onClick={() => setExpandedStep(open ? null : st.uid)} className="flex-1 min-w-0 text-left flex items-center gap-1.5 cursor-pointer">
                        {def && def.params.length > 0 ? (open ? <ChevronDown className="w-3.5 h-3.5 text-muted" /> : <ChevronRight className="w-3.5 h-3.5 text-muted" />) : <span className="w-3.5" />}
                        <span className="text-xs font-medium text-primary truncate">{def?.name[language] || st.type}</span>
                        <span className="text-[10px] text-muted uppercase font-mono shrink-0">{def?.kind}</span>
                      </button>
                      <div className="flex items-center shrink-0">
                        <button disabled={i === 0} onClick={() => update(swap(current.steps, i, i - 1))} aria-label="Move up" className="p-1 rounded text-muted hover:text-primary disabled:opacity-30 cursor-pointer">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button disabled={i === current.steps.length - 1} onClick={() => update(swap(current.steps, i, i + 1))} aria-label="Move down" className="p-1 rounded text-muted hover:text-primary disabled:opacity-30 cursor-pointer">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => update(current.steps.filter((s) => s.uid !== st.uid))} aria-label={t('action.remove')} className="p-1 rounded text-muted hover:text-[var(--danger)] cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {open && def && (
                      <div className="px-3 pb-3 pt-1 border-t border-default animate-fade-in">
                        <ParamsEditor
                          defs={def.params}
                          values={st.params}
                          hide={hideIrrelevantParams}
                          onChange={(v) => update(current.steps.map((s) => (s.uid === st.uid ? { ...s, params: v } : s)))}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="flex gap-2">
              <select value={addType} onChange={(e) => setAddType(e.target.value)} className="field flex-1" aria-label={t('workflow.add_step')}>
                <option value="">{t('workflow.add_step_placeholder')}</option>
                {(['word', 'excel', 'pdf', 'image', 'video', 'audio'] as MediaKind[]).map((k) => {
                  const list = compatibleAdds.filter((d) => d.kind === k);
                  if (!list.length) return null;
                  return (
                    <optgroup key={k} label={t(`batch.kind_${k}`)}>
                      {list.map((d) => (
                        <option key={d.type} value={d.type}>
                          {d.name[language]}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              <Button
                disabled={!addType}
                onClick={() => {
                  const st = newStep(addType);
                  update([...current.steps, st]);
                  setExpandedStep(getStepDef(addType)!.params.length ? st.uid : null);
                  setAddType('');
                }}
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                {t('workflow.add_step')}
              </Button>
            </div>

            {errors.length > 0 && (
              <div className="p-2.5 rounded-lg border border-[var(--warning)]/30 bg-[var(--warning-subtle)] text-[11px] text-[var(--warning)] space-y-0.5">
                {errors.map((e) => (
                  <p key={e} className="flex items-start gap-1.5">
                    <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                    {e}
                  </p>
                ))}
              </div>
            )}
          </div>

          <FileDropZone
            files={files}
            onFilesChange={(f) => {
              setFiles(f);
              runner.reset(f);
            }}
            multiple
            subtitle={inputKind ? t('workflow.drop_hint', { kind: t(`batch.kind_${inputKind}`), exts: KIND_EXTS[inputKind].slice(0, 5).join(', ') }) : undefined}
          />

          <div className="p-4 rounded-xl bg-surface border border-default space-y-4">
            <OutputConfig settings={output} onChange={setOutput} defaultSuffix="_final" sampleSourceFile={eligible[0]} />
            {files.length > eligible.length && (
              <p className="text-[11px] text-[var(--warning)]">{t('batch.ineligible', { count: files.length - eligible.length })}</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {!runner.running ? (
                <Button variant="primary" size="lg" disabled={errors.length > 0 || eligible.length === 0} onClick={() => run(false)} icon={<Play className="w-4 h-4" />}>
                  {t('workflow.run', { count: eligible.length })}
                </Button>
              ) : (
                <Button variant="danger" size="lg" onClick={runner.cancel} icon={<Square className="w-4 h-4" />}>
                  {t('batch.stop')}
                </Button>
              )}
              {!runner.running && failedCount > 0 && (
                <Button variant="outline" onClick={() => run(true)} icon={<RotateCcw className="w-3.5 h-3.5" />}>
                  {t('batch.retry_failed', { count: failedCount })}
                </Button>
              )}
            </div>
            <JobList jobs={runner.jobs.filter((j) => j.status !== 'pending' || runner.running || runner.finishedAt)} startedAt={runner.startedAt} finishedAt={runner.finishedAt} />
          </div>
        </div>
      </div>
    </div>
  );
};

function swap<T>(arr: T[], a: number, b: number): T[] {
  const c = arr.slice();
  [c[a], c[b]] = [c[b], c[a]];
  return c;
}
