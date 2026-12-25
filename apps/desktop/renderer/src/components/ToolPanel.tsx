import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Eye, FolderOpen, Info, Loader2, RefreshCw, RotateCcw, Square, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { api } from '../lib/api';
import { basename, dirname, extname, formatBytes, joinPath } from '../lib/format';
import { outputFile, outputStem, resolveOutputDir, summarize, useBatchRunner } from '../lib/batchRunner';
import { buildParams, defaults, outputExt, ToolSpec, Values } from '../lib/toolSpecs';
import type { ToolDef } from '../lib/toolRegistry';
import { FileDropZone } from './FileDropZone';
import { OutputConfig, OutputSettings } from './OutputConfig';
import { FileChip, FilePreview, PreviewData, PreviewView } from './PreviewView';
import { ResultCard } from './ResultCard';
import { ToolFields } from './ToolFields';
import { Button } from './ui/Button';

const OPT_KEY = (id: string) => `hpx_opts_${id}`;

function loadValues(tool: ToolDef, spec: ToolSpec): Values {
  const base = defaults(spec);
  try {
    const saved = JSON.parse(localStorage.getItem(OPT_KEY(tool.id)) || '{}');
    for (const f of spec.fields) {
      if (!(f.key in saved) || f.type === 'password' || f.type === 'file') continue;
      if (f.options && !f.options.some((o) => o.v === saved[f.key])) continue;
      if (typeof saved[f.key] === typeof f.def) base[f.key] = saved[f.key];
    }
  } catch (e) {}
  return base;
}

interface Props {
  tool: ToolDef;
  spec: ToolSpec;
  files: string[];
  onFiles: (files: string[]) => void;
  extra?: (ctx: { file: string }) => React.ReactNode;
}

/** Two-column workspace: files and options on the left, live preview and results on the right. */
export const ToolPanel: React.FC<Props> = ({ tool, spec, files: allFiles, onFiles, extra }) => {
  const { language, t } = useI18n();
  const { settings } = useSettings();
  const vi = language === 'vi';
  const batch = useBatchRunner();

  const files = useMemo(() => (spec.accepts.length ? allFiles.filter((f) => spec.accepts.includes(extname(f))) : allFiles), [allFiles, spec]);
  const [values, setValues] = useState<Values>(() => loadValues(tool, spec));
  const [output, setOutput] = useState<OutputSettings>({ mode: 'source', customDir: '', suffix: '', prefix: '', autoOpen: settings.autoOpenFolder });
  const [current, setCurrent] = useState('');
  const [error, setError] = useState('');
  const [view, setView] = useState<'source' | 'preview' | 'result'>('source');
  const [resultFile, setResultFile] = useState('');
  const [sourceData, setSourceData] = useState<PreviewData | null>(null);
  const [playhead, setPlayhead] = useState<number | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  // Live preview
  const [live, setLive] = useState<any>(null);
  const [liveError, setLiveError] = useState('');
  const [liveBusy, setLiveBusy] = useState(false);
  const [livePage, setLivePage] = useState(1);
  const [side, setSide] = useState<'before' | 'after'>('after');
  const busy = useRef(false);
  const queued = useRef<(() => void) | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      queued.current = null;
    };
  }, []);

  const active = files.includes(current) ? current : files[0] || '';
  const enough = files.length >= (spec.multiKey ? spec.minFiles || 1 : 1);

  const set = (key: string, value: any) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      const keep = Object.fromEntries(spec.fields.filter((f) => f.type !== 'password' && f.type !== 'file' && f.type !== 'textarea').map((f) => [f.key, next[f.key]]));
      localStorage.setItem(OPT_KEY(tool.id), JSON.stringify(keep));
      return next;
    });
  };

  const makeParams = (file: string, outDirOverride?: string, vals: Values = values): Values => {
    const p: Values = buildParams(spec, vals, language);
    if (spec.multiKey) p[spec.multiKey] = files;
    else p[spec.inputKey || 'input_path'] = file;
    if (spec.dir) p.output_dir = outDirOverride || 'preview';
    else if (spec.ext) p.output_path = outDirOverride || `preview.${outputExt(spec, vals, file)}`;
    return p;
  };

  const runPreview = (page = 1) => {
    if (!active || !enough) return;
    let params: Values;
    try {
      params = makeParams(active, undefined, { ...values, ...(spec.previewValues || {}) });
    } catch (e: any) {
      setLive(null);
      setLiveError(e.message);
      return;
    }
    const go = async () => {
      busy.current = true;
      setLiveBusy(true);
      setLiveError('');
      const r = await api?.executeTask({ action: 'preview:run', params: { action: spec.action, params, page }, silent: true });
      busy.current = false;
      if (!alive.current) return;
      const next = queued.current;
      queued.current = null;
      if (next) return next(); // options changed meanwhile: only the newest state matters
      setLiveBusy(false);
      if (r?.success) {
        setLive(r.data);
        setLivePage(page);
      } else {
        setLive(null);
        setLiveError(r?.error || 'Error');
      }
    };
    if (busy.current) queued.current = go;
    else go();
  };

  const key = JSON.stringify([active, spec.multiKey ? files : 0, values]);
  useEffect(() => {
    setLive(null);
    setLiveError('');
    if (!active) return setView('source');
    if (spec.preview !== 'auto' || !enough) return;
    setView('preview');
    const h = setTimeout(() => runPreview(1), 450);
    return () => clearTimeout(h);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPlayhead(undefined);
    setSourceData(null);
  }, [active]);

  const execute = async () => {
    setError('');
    const targets = spec.multiKey ? files.slice(0, 1) : files;
    const used = new Set<string>();
    try {
      buildParams(spec, values, language);
    } catch (e: any) {
      return setError(e.message);
    }
    // New folder per run so an earlier result is never mixed with this one
    const folders = new Map<string, string>();
    if (spec.dir) {
      for (const f of targets) {
        const base = joinPath(resolveOutputDir(output, f, settings.defaultOutputDir), outputStem(output, f, spec.suffix || '_files'));
        let dir = base;
        for (let n = 1; n < 500; n++) {
          const st = await api?.statFiles([dir]);
          if (!used.has(dir.toLowerCase()) && !st?.[0]?.exists) break;
          dir = `${base} (${n})`;
        }
        used.add(dir.toLowerCase());
        folders.set(f, dir);
      }
    }
    const jobs = await batch.run(
      targets,
      (f) => {
        let out = folders.get(f);
        if (!spec.dir && spec.ext) {
          const ext = outputExt(spec, values, f);
          const base = outputFile(output, f, settings.defaultOutputDir, spec.suffix, ext);
          out = base;
          for (let n = 1; used.has(out.toLowerCase()); n++) out = base.replace(/(\.[^.]+)$/, ` (${n})$1`);
          used.add(out.toLowerCase());
        }
        return { action: spec.action, params: makeParams(f, out), label: `${tool.name[language]}: ${basename(f)}${spec.multiKey && files.length > 1 ? ` +${files.length - 1}` : ''}` };
      },
      spec.serial ? 1 : settings.maxParallelTasks
    );
    const ok = jobs.filter((j) => j.status === 'success');
    const first = ok[0]?.outputPath || ok[0]?.data?.extract_dir;
    if (first) {
      setResultFile(ok[0].outputPath || '');
      if (ok[0].outputPath) setView('result');
      if (output.autoOpen) api?.revealFile(first);
    }
  };

  const jobs = batch.jobs;
  useEffect(() => {
    if (!batch.running) batch.reset([]);
    setError('');
  }, [files.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = jobs.length > 0 && !batch.running;
  const sum = summarize(jobs);
  const outputs = jobs.filter((j) => j.status === 'success').flatMap((j) => (j.data?.output_files as string[]) || (j.outputPath ? [j.outputPath] : []));
  const overall = jobs.length ? jobs.reduce((s, j) => s + (j.status === 'pending' ? 0 : j.progress), 0) / jobs.length : 0;
  const text = jobs.map((j) => j.data?.text).filter(Boolean).join('\n\n');
  const changed = JSON.stringify(values) !== JSON.stringify(defaults(spec));

  const tabs = [
    { id: 'source' as const, label: vi ? 'Tệp gốc' : 'Original', show: !!active && !!spec.accepts.length },
    { id: 'preview' as const, label: vi ? 'Xem trước kết quả' : 'Result preview', show: spec.preview !== 'none' && enough && !!active },
    { id: 'result' as const, label: vi ? 'Đã tạo' : 'Created', show: outputs.length > 0 }
  ].filter((x) => x.show);
  const shown = tabs.some((x) => x.id === view) ? view : tabs[0]?.id;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-5 items-start">
      <div className="space-y-4 min-w-0">
        <FileDropZone
          files={files}
          onFilesChange={onFiles}
          multiple
          sortable={!!spec.sortable}
          selected={active}
          onSelect={setCurrent}
          filters={spec.accepts.length ? [{ name: tool.name[language], extensions: spec.accepts }] : []}
          subtitle={
            (spec.accepts.length ? spec.accepts.slice(0, 7).map((e) => e.toUpperCase()).join(', ') + '. ' : '') +
            (spec.multiKey ? ((spec.minFiles || 1) > 1 ? (vi ? `Cần từ ${spec.minFiles} tệp.` : `At least ${spec.minFiles} files.`) : '') : vi ? 'Chọn nhiều tệp để xử lý cùng lúc.' : 'Pick several to process them together.')
          }
        />

        {extra && active && extra({ file: active })}

        {(spec.fields.length > 0 || spec.note) && (
          <section className="panel p-4 space-y-4">
            <div className="flex items-center justify-between gap-3 min-h-6">
              <h2 className="text-xs font-semibold text-primary">{vi ? 'Tùy chọn' : 'Options'}</h2>
              {changed && spec.fields.length > 0 && (
                <button
                  onClick={() => {
                    localStorage.removeItem(OPT_KEY(tool.id));
                    setValues(defaults(spec));
                  }}
                  className="text-[11px] text-muted hover:text-primary flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> {vi ? 'Về mặc định' : 'Reset'}
                </button>
              )}
            </div>
            {spec.presets && (
              <div className="flex flex-wrap gap-1.5">
                {spec.presets.map((p) => {
                  const on = Object.entries(p.values).every(([k, v]) => values[k] === v);
                  return (
                    <button key={p.label.vi} aria-pressed={on} onClick={() => Object.entries(p.values).forEach(([k, v]) => set(k, v))} className={`chip ${on ? 'on' : ''}`}>
                      {on && <Check className="w-3 h-3" />}
                      {p.label[language]}
                    </button>
                  );
                })}
              </div>
            )}
            <ToolFields fields={spec.fields} values={values} onChange={set} playhead={playhead} />
            {spec.note && (
              <p className="text-[11px] text-muted leading-relaxed flex gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{spec.note[language]}</span>
              </p>
            )}
          </section>
        )}

        {(spec.ext || spec.dir) && <OutputConfig settings={output} onChange={setOutput} defaultSuffix={spec.suffix} sampleSourceFile={active} sampleExt={spec.dir ? undefined : active ? outputExt(spec, values, active) : undefined} />}

        <div className="flex items-center gap-2">
          <Button variant="primary" size="lg" loading={batch.running} disabled={!enough || batch.running} onClick={execute} icon={<ArrowRight className="w-4 h-4" />}>
            {batch.running ? t('action.processing') : !spec.multiKey && files.length > 1 ? (vi ? `Xử lý ${files.length} tệp` : `Process ${files.length} files`) : tool.name[language]}
          </Button>
          {batch.running && (
            <Button variant="outline" size="lg" onClick={batch.cancel} icon={<Square className="w-3.5 h-3.5" />}>
              {t('action.cancel')}
            </Button>
          )}
        </div>
        {error && <ResultCard success={false} error={error} />}

        {batch.running && (
          <div className="panel p-3.5 space-y-2" role="status">
            <div className="flex justify-between gap-3 text-[11px] text-muted">
              <span className="truncate">{jobs.find((j) => j.status === 'running')?.message || (vi ? 'Đang chạy...' : 'Running...')}</span>
              <span className="tabular-nums">{jobs.length > 1 ? `${sum.finished}/${jobs.length}` : `${Math.round(overall)}%`}</span>
            </div>
            <div className="h-1.5 rounded-full bg-surface-active overflow-hidden">
              {overall > 0 ? <div className="h-full bg-accent rounded-full transition-[width] duration-300" style={{ width: `${overall}%` }} /> : <div className="h-full w-1/3 bg-accent rounded-full animate-indeterminate" />}
            </div>
          </div>
        )}

        {done && jobs.length === 1 && (
          <ResultCard
            success={jobs[0].status === 'success'}
            error={jobs[0].error}
            outputPath={jobs[0].outputPath || jobs[0].data?.extract_dir}
            extraFiles={jobs[0].data?.output_files}
            inputSize={spec.dir ? undefined : jobs[0].inputSize}
            outputSize={jobs[0].outputSize}
            durationMs={jobs[0].durationMs}
            message={jobs[0].data?.message || (jobs[0].data?.page_count ? t('pdf.page_count_result', { count: jobs[0].data.page_count }) : undefined)}
            handOff
          />
        )}
        {done && jobs.length > 1 && (
          <div className="panel divide-y divide-subtle overflow-hidden text-xs">
            <div className="p-3 flex items-center justify-between gap-2 bg-subtle">
              <span className="text-primary font-medium">
                {vi ? `Xong ${sum.success}/${sum.total} tệp` : `${sum.success}/${sum.total} files done`}
                {sum.saved > 0 && <span className="text-muted font-normal">{vi ? `, giảm ${formatBytes(sum.saved)}` : `, saved ${formatBytes(sum.saved)}`}</span>}
              </span>
              {outputs[0] && (
                <Button size="sm" variant="outline" icon={<FolderOpen className="w-3.5 h-3.5" />} onClick={() => api?.revealFile(outputs[0])}>
                  {t('action.open_folder')}
                </Button>
              )}
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-subtle">
              {jobs.map((j) => (
                <div key={j.path} className="px-3 py-2 flex items-center gap-2">
                  {j.status === 'success' ? <Check className="w-3.5 h-3.5 text-[var(--success)] shrink-0" /> : <X className="w-3.5 h-3.5 text-[var(--danger)] shrink-0" />}
                  <span className="truncate flex-1 text-secondary" title={j.error || j.outputPath}>
                    {basename(j.path)}
                    {j.error && <span className="text-[var(--danger)]"> {j.error}</span>}
                  </span>
                  {j.outputSize !== undefined && <span className="text-muted tabular-nums shrink-0">{formatBytes(j.outputSize)}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <aside className="panel lg:sticky lg:top-0 min-w-0 overflow-hidden" aria-label={vi ? 'Xem trước' : 'Preview'}>
        {tabs.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Eye className="w-6 h-6 mx-auto text-disabled" />
            <p className="text-xs text-muted max-w-[260px] mx-auto leading-relaxed">
              {spec.accepts.length === 0
                ? vi ? 'Danh sách tệp đã chọn nằm ở bên trái.' : 'Your selection is listed on the left.'
                : spec.preview === 'none'
                ? vi ? 'Chọn tệp để xem nội dung gốc tại đây.' : 'Choose a file to see its content here.'
                : vi ? 'Chọn tệp để xem trước kết quả tại đây, trước khi lưu.' : 'Choose a file to preview the result here before saving.'}
            </p>
          </div>
        ) : (
          <>
            <div role="tablist" className="flex items-center gap-1 p-2 border-b border-default bg-subtle">
              {tabs.map((x) => (
                <button key={x.id} role="tab" aria-selected={shown === x.id} onClick={() => setView(x.id)} className={`px-2.5 h-7 rounded-md text-xs font-medium cursor-pointer ${shown === x.id ? 'bg-surface border border-default text-primary' : 'text-muted hover:text-primary border border-transparent'}`}>
                  {x.label}
                </button>
              ))}
              {liveBusy && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted ml-auto mr-1" />}
              {!liveBusy && shown === 'preview' && live && (
                <button aria-label={vi ? 'Làm mới' : 'Refresh'} title={vi ? 'Làm mới' : 'Refresh'} onClick={() => runPreview(livePage)} className="icon-btn ml-auto">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="p-3.5">
              {shown === 'source' && <FilePreview path={active} onTime={setPlayhead} onData={setSourceData} />}

              {shown === 'preview' &&
                (live ? (
                  <div className={liveBusy ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                    {live.before && ['video', 'audio', 'pages', 'table'].includes(live.after.kind) && live.before.kind === live.after.kind && (
                      <div className="segment mb-3 !w-auto">
                        {(['before', 'after'] as const).map((s) => (
                          <button key={s} className={side === s ? 'on' : ''} onClick={() => setSide(s)}>
                            {s === 'before' ? (vi ? 'Trước' : 'Before') : vi ? 'Sau' : 'After'}
                          </button>
                        ))}
                      </div>
                    )}
                    <PreviewView
                      data={side === 'before' && live.before && live.before.kind === live.after.kind && live.after.kind !== 'image' ? live.before : live.after}
                      compare={live.before}
                      onPage={(p) => runPreview(p)}
                    />
                    {live.files && (
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        {live.files.map((f: any) => (
                          <div key={f.name} title={f.name} className="rounded-md border border-default bg-subtle p-1 text-center">
                            {f.src ? <img src={f.src} alt="" className="h-14 mx-auto object-contain" /> : <div className="h-14" />}
                            <p className="text-[10px] text-muted truncate mt-1">{f.name}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {live.before && live.after.kind === 'image' && live.before.size_bytes > 0 && (
                      <p className="text-[11px] text-secondary mt-2">
                        {formatBytes(live.before.size_bytes)} <ArrowRight className="inline w-3 h-3 mx-0.5" /> <strong className="text-primary">{formatBytes(live.after.size_bytes)}</strong>
                        {live.after.size_bytes < live.before.size_bytes && <span className="text-[var(--success)]"> (-{Math.round((1 - live.after.size_bytes / live.before.size_bytes) * 100)}%)</span>}
                      </p>
                    )}
                    {live.file_count > 1 && <p className="text-[11px] text-muted mt-2">{vi ? `Sẽ tạo ${live.file_count} tệp.` : `Creates ${live.file_count} files.`}</p>}
                    {live.message && !live.file_count?.toString().match(/^([2-9]|\d\d+)$/) && <p className="text-[11px] text-muted mt-1.5">{live.message}</p>}
                    {live.sampled && <p className="text-[11px] text-muted mt-1.5">{live.after.kind === 'video' || live.after.kind === 'audio' ? (vi ? 'Bản thử dài 6 giây. Khi chạy thật sẽ xử lý toàn bộ tệp.' : 'A 6 second sample. The real run processes the whole file.') : vi ? 'Xem trước 20 trang đầu. Khi chạy thật sẽ xử lý toàn bộ tệp.' : 'Previewing the first 20 pages. The real run processes the whole file.'}</p>}
                  </div>
                ) : liveBusy ? (
                  <div className="h-64 rounded-lg skeleton" />
                ) : liveError ? (
                  <p className="py-10 px-4 text-center text-xs text-muted break-words">{liveError}</p>
                ) : (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-xs text-muted max-w-[280px] mx-auto leading-relaxed">
                      {vi ? 'Chạy thử trên một đoạn ngắn để xem kết quả. Chưa có tệp nào được lưu.' : 'Try it on a short sample to see the result. Nothing is saved yet.'}
                    </p>
                    <Button variant="secondary" onClick={() => runPreview(1)} icon={<Eye className="w-3.5 h-3.5" />}>
                      {vi ? 'Xem trước' : 'Preview'}
                    </Button>
                  </div>
                ))}

              {shown === 'result' && (
                <div className="space-y-3">
                  {outputs.length > 1 && (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                      {outputs.slice(0, 60).map((o) => (
                        <FileChip key={o} path={o} active={o === resultFile} onClick={() => setResultFile(o)} />
                      ))}
                    </div>
                  )}
                  <FilePreview path={outputs.includes(resultFile) ? resultFile : outputs[0]} compare={outputs.length === 1 ? sourceData : null} />
                </div>
              )}
            </div>
          </>
        )}
        {spec.textResult && text && (
          <div className="border-t border-default p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary">{vi ? 'Nội dung đọc được' : 'Recognized text'}</span>
              <Button
                size="sm"
                variant="secondary"
                icon={copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                onClick={() => {
                  navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? t('action.copied') : t('action.copy')}
              </Button>
            </div>
            <pre className="max-h-48 overflow-auto text-[11.5px] text-secondary whitespace-pre-wrap break-words selectable">{text}</pre>
          </div>
        )}
      </aside>
    </div>
  );
};

export const parentFolder = dirname;
