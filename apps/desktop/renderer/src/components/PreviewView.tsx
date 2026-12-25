import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, FileQuestion, ZoomIn, X, MoveHorizontal } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { api } from '../lib/api';
import { formatBytes } from '../lib/format';
import { fromSeconds } from '../lib/toolSpecs';
import { FileBadge } from './FileBadge';

export interface PreviewData {
  kind: 'image' | 'pages' | 'table' | 'text' | 'video' | 'audio' | 'list' | 'locked' | 'none';
  src?: string;
  path?: string;
  name?: string;
  size_bytes?: number;
  width?: number;
  height?: number;
  page?: number;
  page_count?: number;
  approximate?: boolean;
  sheets?: string[];
  sheet?: string;
  rows?: string[][];
  total_rows?: number;
  total_cols?: number;
  text?: string;
  waveform?: number[];
  duration?: number;
  items?: { name: string; size: number }[];
  count?: number;
  message?: string;
  frames?: number;
}

export const fileUrl = (p: string) => 'file:///' + p.replace(/\\/g, '/').split('/').map((s, i) => (i === 0 ? s : encodeURIComponent(s))).join('/');

/** Drag the handle to compare the original with the result. */
export const CompareSlider: React.FC<{ before: string; after: string }> = ({ before, after }) => {
  const { language } = useI18n();
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const move = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div
      ref={box}
      className="relative inline-block max-w-full cursor-ew-resize touch-none rounded-lg overflow-hidden bg-canvas-checker"
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => e.buttons === 1 && move(e.clientX)}
    >
      <img src={after} alt="" draggable={false} className="block max-w-full max-h-[52vh]" />
      <div className="absolute inset-0 bg-canvas-checker" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <img src={before} alt="" draggable={false} className="w-full h-full" />
      </div>
      <div className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.35)] pointer-events-none" style={{ left: `${pos}%` }} />
      <button
        type="button"
        role="slider"
        aria-label={language === 'vi' ? 'So sánh trước và sau' : 'Compare before and after'}
        aria-valuenow={Math.round(pos)}
        aria-valuemin={0}
        aria-valuemax={100}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 4));
          if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + 4));
        }}
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white text-black border border-black/20 shadow-md flex items-center justify-center cursor-ew-resize"
        style={{ left: `${pos}%` }}
      >
        <MoveHorizontal className="w-4 h-4" />
      </button>
      <span className="absolute left-2 top-2 preview-tag">{language === 'vi' ? 'Trước' : 'Before'}</span>
      <span className="absolute right-2 top-2 preview-tag">{language === 'vi' ? 'Sau' : 'After'}</span>
    </div>
  );
};

const PLAYABLE = /\.(mp4|webm|m4v|mov|mkv|mp3|wav|ogg|m4a|aac|flac|opus)$/i;

interface ViewProps {
  data: PreviewData;
  compare?: PreviewData | null;
  onPage?: (page: number) => void;
  onSheet?: (sheet: string) => void;
  onTime?: (sec: number) => void;
}

export const PreviewView: React.FC<ViewProps> = ({ data, compare, onPage, onSheet, onTime }) => {
  const { language } = useI18n();
  const vi = language === 'vi';
  const [zoom, setZoom] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [data.path, data.src]);
  useEffect(() => {
    if (!zoom) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [zoom]);

  const facts: string[] = [];
  if (data.width && data.height && data.kind === 'image') facts.push(`${data.width} x ${data.height} px`);
  if (data.page_count) facts.push(vi ? `${data.page_count} trang` : `${data.page_count} pages`);
  if (data.kind === 'table') facts.push(vi ? `${data.total_rows} dòng, ${data.total_cols} cột` : `${data.total_rows} rows, ${data.total_cols} columns`);
  if (data.duration) facts.push(fromSeconds(data.duration));
  if (data.size_bytes !== undefined) facts.push(formatBytes(data.size_bytes));

  const zoomable = !!data.src && (data.kind === 'image' || data.kind === 'pages');
  const canCompare = compare?.kind === 'image' && data.kind === 'image' && compare.src && data.src && compare.width && compare.height && data.width && data.height &&
    Math.abs(compare.width / compare.height - data.width / data.height) < 0.02 && !data.frames?.toString().match(/^([2-9]|\d\d+)$/);

  return (
    <div className="space-y-2.5 min-w-0">
      <div className="flex items-center justify-center min-h-[180px]">
        {canCompare ? (
          <CompareSlider before={compare!.src!} after={data.src!} />
        ) : data.kind === 'image' ? (
          <img src={data.src} alt="" className="max-w-full max-h-[52vh] rounded-lg bg-canvas-checker" />
        ) : data.kind === 'pages' ? (
          <img src={data.src} alt="" className="max-w-full max-h-[56vh] rounded border border-default shadow-sm" />
        ) : data.kind === 'table' ? (
          <div className="w-full space-y-2">
            {data.sheets && data.sheets.length > 1 && (
              <div className="flex flex-wrap gap-1">
                {data.sheets.slice(0, 14).map((s) => (
                  <button key={s} onClick={() => onSheet?.(s)} className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${s === data.sheet ? 'border-strong bg-surface-active text-primary' : 'border-default text-muted hover:text-primary'}`}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div className="max-h-[48vh] overflow-auto rounded-lg border border-default selectable">
              <table className="text-[11px] border-collapse w-max min-w-full">
                <tbody>
                  {(data.rows || []).map((r, i) => (
                    <tr key={i}>
                      <th className="sticky left-0 px-2 py-1 bg-subtle text-muted font-normal border-r border-b border-default text-right">{i + 1}</th>
                      {r.map((c, j) => (
                        <td key={j} className={`px-2 py-1 border-r border-b border-default max-w-[220px] truncate ${i === 0 ? 'font-semibold text-primary bg-subtle' : 'text-secondary'}`} title={c}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(data.total_rows || 0) > (data.rows?.length || 0) && <p className="text-[11px] text-muted">{vi ? `Hiện ${data.rows?.length} dòng đầu.` : `Showing the first ${data.rows?.length} rows.`}</p>}
          </div>
        ) : data.kind === 'text' ? (
          <pre className="w-full max-h-[52vh] overflow-auto rounded-lg border border-default bg-subtle p-3 text-[11.5px] leading-relaxed text-secondary whitespace-pre-wrap break-words selectable">{data.text || (vi ? '(trống)' : '(empty)')}</pre>
        ) : data.kind === 'video' ? (
          <div className="w-full">
            {data.path && PLAYABLE.test(data.path) && !broken ? (
              <video key={data.path} controls poster={data.src} src={fileUrl(data.path)} onError={() => setBroken(true)} onTimeUpdate={(e) => onTime?.(e.currentTarget.currentTime)} onSeeked={(e) => onTime?.(e.currentTarget.currentTime)} className="w-full max-h-[48vh] rounded-lg bg-black" />
            ) : (
              <>
                {data.src && <img src={data.src} alt="" className="w-full rounded-lg" />}
                <p className="text-[11px] text-muted mt-2">{vi ? 'Trình phát trong ứng dụng không hỗ trợ định dạng này.' : 'The built-in player does not support this format.'}</p>
              </>
            )}
          </div>
        ) : data.kind === 'audio' ? (
          <div className="w-full space-y-3">
            <Waveform peaks={data.waveform || []} />
            {data.path && PLAYABLE.test(data.path) && <audio key={data.path} controls src={fileUrl(data.path)} onTimeUpdate={(e) => onTime?.(e.currentTarget.currentTime)} onSeeked={(e) => onTime?.(e.currentTarget.currentTime)} className="w-full h-9" />}
          </div>
        ) : data.kind === 'list' ? (
          <ul className="w-full max-h-[48vh] overflow-auto rounded-lg border border-default divide-y divide-subtle text-[11px]">
            {(data.items || []).map((i) => (
              <li key={i.name} className="px-3 py-1.5 flex justify-between gap-3">
                <span className="truncate text-secondary">{i.name}</span>
                <span className="text-muted shrink-0">{formatBytes(i.size)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-center text-xs text-muted space-y-2 py-8">
            {data.kind === 'locked' ? <Lock className="w-6 h-6 mx-auto" /> : <FileQuestion className="w-6 h-6 mx-auto" />}
            <p>{data.message || (vi ? 'Không có bản xem trước cho loại tệp này.' : 'No preview for this file type.')}</p>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-muted min-h-6">
        <span className="truncate">{facts.join(', ')}</span>
        <span className="flex items-center gap-1 shrink-0">
          {data.kind === 'pages' && (data.page_count || 0) > 1 && onPage && (
            <>
              <button aria-label={vi ? 'Trang trước' : 'Previous page'} disabled={data.page === 1} onClick={() => onPage(data.page! - 1)} className="icon-btn">
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="tabular-nums">
                {data.page} / {data.page_count}
              </span>
              <button aria-label={vi ? 'Trang sau' : 'Next page'} disabled={data.page === data.page_count} onClick={() => onPage(data.page! + 1)} className="icon-btn">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {zoomable && (
            <button aria-label={vi ? 'Phóng to' : 'Zoom'} title={vi ? 'Phóng to' : 'Zoom'} onClick={() => setZoom(true)} className="icon-btn">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          )}
        </span>
      </div>
      {data.approximate && <p className="text-[11px] text-muted">{vi ? 'Bản xem trước gần đúng: phông chữ và ngắt trang có thể hơi khác khi mở bằng Word.' : 'Approximate preview: fonts and page breaks can differ slightly in Word.'}</p>}

      {zoom && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[90] bg-black/85 overflow-auto p-8 flex animate-fade-in" onClick={() => setZoom(false)}>
          <img src={data.src} alt="" className="m-auto max-w-none rounded bg-white" style={{ maxHeight: 'none' }} />
          <button aria-label="Close" className="fixed top-4 right-4 w-9 h-9 rounded-lg bg-white text-black flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

const Waveform: React.FC<{ peaks: number[] }> = ({ peaks }) => (
  <svg viewBox={`0 0 ${Math.max(1, peaks.length) * 3} 80`} preserveAspectRatio="none" className="w-full h-24 rounded-lg border border-default bg-subtle" aria-hidden>
    {peaks.map((p, i) => {
      const h = Math.max(1.5, p * 72);
      return <rect key={i} x={i * 3 + 0.5} y={40 - h / 2} width={2} height={h} rx={1} fill="var(--kind-audio)" />;
    })}
  </svg>
);

/** Loads and shows the preview of a file on disk. */
export const FilePreview: React.FC<{ path: string; compare?: PreviewData | null; onTime?: (s: number) => void; onData?: (d: PreviewData) => void }> = ({ path, compare, onTime, onData }) => {
  const { language } = useI18n();
  const [data, setData] = useState<PreviewData | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState<{ page: number; sheet: string }>({ page: 1, sheet: '' });
  useEffect(() => {
    setQ({ page: 1, sheet: '' });
    setData(null);
  }, [path]);
  useEffect(() => {
    let alive = true;
    setError('');
    api
      ?.executeTask<PreviewData>({ action: 'preview:file', params: { path, ...q }, silent: true })
      .then((r) => {
        if (!alive) return;
        if (r.success) {
          setData(r.data!);
          onData?.(r.data!);
        } else setError(r.error || 'Error');
      });
    return () => {
      alive = false;
    };
  }, [path, q]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p className="text-[11px] text-muted p-4 text-center break-words">{error}</p>;
  if (!data) return <div className="h-52 rounded-lg skeleton" aria-label={language === 'vi' ? 'Đang tải' : 'Loading'} />;
  return <PreviewView data={data} compare={compare} onTime={onTime} onPage={(page) => setQ((s) => ({ ...s, page }))} onSheet={(sheet) => setQ((s) => ({ ...s, sheet }))} />;
};

export const FileChip: React.FC<{ path: string; active?: boolean; onClick?: () => void }> = ({ path, active, onClick }) => (
  <button onClick={onClick} title={path} className={`flex items-center gap-1.5 max-w-[170px] pl-1 pr-2 py-1 rounded-md border text-[11px] cursor-pointer ${active ? 'border-strong bg-surface-active text-primary' : 'border-default text-secondary hover:text-primary'}`}>
    <FileBadge path={path} size={16} />
    <span className="truncate">{path.split(/[\\/]/).pop()}</span>
  </button>
);
