import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow, Bell, Camera, Check, ClipboardPaste, Coffee, Copy, FolderOpen, GripVertical, Image as ImageIcon, Layers, Minus, Music2, Pin, PinOff, Pipette, Play, Plus, QrCode, ScanLine,
  Settings, SkipBack, SkipForward, Timer, Trash2, Type, Volume1, Volume2, VolumeX, X
} from 'lucide-react';
import { FileBadge } from '../components/FileBadge';
import { LOGO_BLACK_BASE64, LOGO_WHITE_BASE64 } from '../assets/logoData';
import { ActiveTask, api, newTaskId, pathsFromDrop } from '../lib/api';
import { basename, formatBytes, joinPath, relativeTime } from '../lib/format';
import { actionLabel, extsFromMime, fitsExts, normalizeNotch, NotchSettings, QuickAction, readableOn, toolOf, usable } from './config';
import { cancelQuick, outputDirFor, QuickJob, runQuick } from './run';
import { Shell } from './Shell';

const bridge = (api as any)?.notch;
type Mode = 'idle' | 'drag' | 'panel';
type Tab = 'files' | 'tools' | 'recent';
type Clip = { kind: 'files' | 'image' | 'text' | 'empty'; files?: string[]; text?: string; thumb?: string; width?: number; height?: number };

/** Two soft notes, made on the fly so there is no sound file to ship */
function chime(up = true) {
  try {
    const ctx = new AudioContext();
    (up ? [659, 988] : [440, 330]).forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.09;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.42);
    });
    setTimeout(() => ctx.close(), 900);
  } catch (e) {}
}

const thumbs = new Map<string, string | null>();
const Thumb: React.FC<{ path: string }> = ({ path }) => {
  const [src, setSrc] = useState(thumbs.get(path) ?? null);
  useEffect(() => {
    let on = true;
    if (thumbs.has(path)) setSrc(thumbs.get(path)!);
    else
      bridge?.thumb(path).then((d: string | null) => {
        thumbs.set(path, d);
        if (on) setSrc(d);
      });
    return () => {
      on = false;
    };
  }, [path]);
  return <span className="pic">{src ? <img src={src} alt="" draggable={false} /> : <FileBadge path={path} size={34} />}</span>;
};

const Ring: React.FC<{ value: number; size?: number }> = ({ value, size = 16 }) => (
  <svg className="pring" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="10" strokeDasharray="62.8" strokeDashoffset={62.8 * (1 - Math.max(3, value) / 100)} />
  </svg>
);
const Tick: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="tick" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--n-accent)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 12.5l5.5 5.5L20 7" />
  </svg>
);

const Btn: React.FC<{ icon?: any; label?: string; title?: string; cls?: string; on?: boolean; onClick?: () => void; onDragStart?: (e: React.DragEvent) => void }> = ({ icon: Icon, label, title, cls = '', on, onClick, onDragStart }) => (
  <button className={`nbtn ${cls} ${on ? 'on' : ''}`} title={title || label} aria-label={title || label} aria-pressed={on} onClick={onClick} draggable={!!onDragStart} onDragStart={onDragStart}>
    {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
    {label}
  </button>
);

const clockText = (sec: number) => `${sec >= 3600 ? `${Math.floor(sec / 3600)}:` : ''}${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

export const NotchApp: React.FC = () => {
  const [cfg, setCfg] = useState<NotchSettings | null>(null);
  const [app, setApp] = useState<any>({ language: 'vi', maxParallelTasks: 2, defaultOutputDir: '' });
  const [mode, setMode] = useState<Mode>('idle');
  const [tab, setTab] = useState<Tab>('files');
  const [warm, setWarm] = useState(true);
  const [desktop, setDesktop] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [shelf, setShelf] = useState<string[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [drag, setDrag] = useState<{ count: number; exts: string[] | null }>({ count: 0, exts: null });
  const [hot, setHot] = useState('');
  const [job, setJob] = useState<QuickJob | null>(null);
  const [flash, setFlash] = useState('');
  const [note, setNote] = useState('');
  const [others, setOthers] = useState<ActiveTask[]>([]);
  const [recent, setRecent] = useState<{ path: string; at: number }[]>([]);
  const [clip, setClip] = useState<Clip>({ kind: 'empty' });
  const [colors, setColors] = useState<string[]>(() => JSON.parse(localStorage.getItem('hpx_notch_colors') || '[]'));
  const [awake, setAwake] = useState(false);
  const [timerEnd, setTimerEnd] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const [now, setNow] = useState(Date.now());
  const [panelH, setPanelH] = useState(220);
  const stash = useRef('');
  const outgoing = useRef(false);
  const hold = useRef(false);
  const inside = useRef(false);
  const closeTimer = useRef<any>(0);
  const dragTimer = useRef<any>(0);
  const flashTimer = useRef<any>(0);
  const noteTimer = useRef<any>(0);
  const sheetRef = useRef<HTMLDivElement>(null);


  const lang: 'vi' | 'en' = app.language === 'en' ? 'en' : 'vi';
  const L = (vi: string, en: string) => (lang === 'vi' ? vi : en);
  const live = useRef({ mode, pinned, cfg, app, shelf, job });
  live.current = { mode, pinned, cfg, app, shelf, job };

  const say = (text: string) => {
    setNote(text);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(''), 2200);
  };

  // ---------------------------------------------------------------- open and close
  const close = useCallback(() => {
    clearTimeout(closeTimer.current);
    setMode('idle');
    setHot('');
    setPinned(false);
  }, []);
  const closeLater = useCallback(
    (ms?: number) => {
      clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(() => {
        const s = live.current;
        if (!s.pinned && !hold.current && !inside.current && s.mode === 'panel') close();
      }, ms ?? live.current.cfg?.closeDelay ?? 600);
    },
    [close]
  );
  const openPanel = useCallback((t?: Tab) => {
    clearTimeout(closeTimer.current);
    clearTimeout(flashTimer.current);
    setFlash('');
    if (t) setTab(t);
    setMode('panel');
  }, []);

  const changeShelf = useCallback((next: string[]) => {
    const list = [...new Set(next)];
    setShelf(list);
    bridge?.saveShelf(list);
  }, []);
  const addToShelf = useCallback(
    (files: string[], select = true) => {
      if (!files.length) return;
      changeShelf([...files, ...live.current.shelf]);
      if (select) setSel(files);
    },
    [changeShelf]
  );

  // ---------------------------------------------------------------- events from the main process
  useEffect(() => {
    const read = (s: any) => {
      setApp(s);
      setCfg(normalizeNotch(s.notch));
    };
    bridge?.init().then((r: any) => {
      stash.current = r.stash;
      setShelf(r.shelf);
      setAwake(r.awake);
      setDesktop(r.desktop === true);
      read(r.settings);
    });
    const offs = [
      api?.onSettings?.(read),
      api?.onActiveTasks((list) => setOthers(list.filter((t) => !t.silent))),
      bridge?.onPointer((v: boolean) => {
        inside.current = v;
        const s = live.current;
        if (v) clearTimeout(closeTimer.current);
        else if (s.mode === 'panel') closeLater();
        if (s.mode === 'idle' && s.cfg?.openOn === 'hover') {
          clearTimeout(closeTimer.current);
          if (v) closeTimer.current = setTimeout(() => inside.current && live.current.mode === 'idle' && openPanel(), 160);
        }
      }),
      bridge?.onOpen(() => {
        openPanel();
        closeLater(7000); // opened from the keyboard or the settings: the pointer may never come
      }),
      bridge?.onDesktop((v: boolean) => setDesktop(v)),
      bridge?.onClose(close),
      bridge?.onBlur(() => closeLater(150)),
      bridge?.onDragEnd(() => {
        outgoing.current = false;
        hold.current = false;
        closeLater();
      })
    ];
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', key);
    return () => {
      offs.forEach((f) => f?.());
      window.removeEventListener('keydown', key);
    };
  }, [close, closeLater, openPanel]);

  // ---------------------------------------------------------------- run
  const run = useCallback(async (action: QuickAction, files: string[]) => {
    const { cfg: c, app: a } = live.current;
    if (!c || !files.length) return;
    const l = a.language === 'en' ? 'en' : 'vi';
    if (!usable(action, files).length) {
      say(l === 'vi' ? 'Thao tác này không dùng được với tệp đã chọn' : 'This action does not work with these files');
      return openPanel('files');
    }
    let current = '';
    const res = await runQuick(action, files, {
      lang: l,
      parallel: a.maxParallelTasks || 2,
      outputDir: (f) => outputDirFor(f, c.output, stash.current, a.defaultOutputDir),
      onChange: (j) => {
        // A newer job takes over the display, the older one finishes quietly
        if (!current) setJob(j);
        else setJob((prev) => (prev?.id === j.id ? j : prev));
        current = j.id;
      }
    });
    if (res.status === 'cancelled') return;
    const ok = res.status === 'done';
    if (c.sound) chime(ok);
    if (ok && c.copyResult && res.outputs.length) bridge?.copyFiles(res.outputs);
    else if (ok && res.text) bridge?.copyText(res.text);
    if (live.current.mode === 'idle') {
      const saved = res.inBytes > 0 && res.outBytes > 0 && res.outBytes < res.inBytes * 0.98 ? `, ${l === 'vi' ? 'nhỏ hơn' : 'smaller by'} ${Math.round((1 - res.outBytes / res.inBytes) * 100)}%` : '';
      setFlash(ok ? `${res.label}${res.text ? (l === 'vi' ? ', đã chép chữ' : ', text copied') : saved}` : l === 'vi' ? `${res.label}: có lỗi` : `${res.label}: failed`);
      clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(''), 5000);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- drag and drop
  useEffect(() => {
    const isFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');
    const endDrag = () => {
      clearTimeout(dragTimer.current);
      dragTimer.current = setTimeout(() => {
        setHot('');
        if (live.current.mode === 'drag') setMode(live.current.pinned ? 'panel' : 'idle');
      }, 220);
    };
    const over = (e: DragEvent) => {
      e.preventDefault();
      if (outgoing.current) {
        e.dataTransfer!.dropEffect = 'none';
        return;
      }
      if (!isFiles(e)) {
        e.dataTransfer!.dropEffect = 'none';
        bridge?.passDrag();
        return;
      }
      e.dataTransfer!.dropEffect = 'copy';
      clearTimeout(dragTimer.current);
      clearTimeout(closeTimer.current);
      if (live.current.mode !== 'drag') {
        const items = Array.from(e.dataTransfer!.items).filter((i) => i.kind === 'file');
        setDrag({ count: items.length, exts: extsFromMime(items.map((i) => i.type)) });
        setMode('drag');
      }
      const tile = (e.target as HTMLElement).closest?.('[data-drop]') as HTMLElement | null;
      setHot(tile?.dataset.drop || '');
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) endDrag();
    };
    const drop = async (e: DragEvent) => {
      e.preventDefault();
      clearTimeout(dragTimer.current);
      if (outgoing.current || !isFiles(e)) return;
      const target = ((e.target as HTMLElement).closest?.('[data-drop]') as HTMLElement | null)?.dataset.drop || '';
      let files = pathsFromDrop(e);
      if (!files.length) {
        // Pictures dragged from a web page have content but no path
        const blobs = Array.from(e.dataTransfer!.files).filter((f) => f.size > 0);
        files = (await Promise.all(blobs.map(async (f) => bridge.stash(f.name, await f.arrayBuffer())))).filter(Boolean);
      }
      setHot('');
      if (!files.length) return close();
      if (target === '@app') {
        bridge?.openApp({ files });
        return close();
      }
      const action = live.current.cfg?.actions.find((a) => a.id === target);
      if (action) {
        openPanel('files');
        setSel([]);
        run(action, files);
      } else {
        addToShelf(files);
        setJob((j) => (j?.status === 'running' ? j : null));
        openPanel('files');
      }
      closeLater(1500);
    };
    window.addEventListener('dragenter', over);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', over);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [addToShelf, close, closeLater, openPanel, run]);

  const dragOut = (files: string[]) => (e: React.DragEvent) => {
    e.preventDefault();
    if (!files.length) return;
    outgoing.current = true;
    hold.current = true;
    bridge?.dragOut(files);
  };

  // ---------------------------------------------------------------- clock, timer, data of each tab
  const left = timerEnd ? Math.max(0, Math.ceil((timerEnd - now) / 1000)) : 0;
  const showsTime = cfg?.idle === 'clock' || cfg?.idle === 'date';
  useEffect(() => {
    if (!timerEnd && !showsTime) return;
    setNow(Date.now());
    let id: any;
    const step = () => {
      setNow(Date.now());
      const t = Date.now();
      id = setTimeout(step, timerEnd ? 1000 - ((t - timerEnd) % 1000 + 1000) % 1000 || 1000 : 60000 - (t % 60000) + 20);
    };
    id = setTimeout(step, timerEnd ? 250 : 60000 - (Date.now() % 60000) + 20);
    return () => clearTimeout(id);
  }, [timerEnd, showsTime]);
  useEffect(() => {
    if (!timerEnd || now < timerEnd) return;
    setTimerEnd(0);
    chime();
    setTimeout(chime, 700);
    setFlash(L('Hết giờ', 'Time is up'));
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(''), 12000);
    bridge?.notify(L('Hết giờ', 'Time is up'), L('Bộ đếm trên tai thỏ đã kết thúc.', 'The notch timer has finished.'));
  }, [now, timerEnd]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (mode !== 'panel') return;
    if (tab === 'tools' && cfg?.modules.includes('clipboard')) bridge?.clipboard().then(setClip);
    if (tab === 'recent')
      api?.getHistory().then(async (h) => {
        const list = h.filter((r) => r.status === 'succeeded' && r.outputFiles?.length).slice(0, 14).map((r) => ({ path: r.outputFiles![0], at: r.endTime || r.startTime }));
        const st = await api!.statFiles(list.map((x) => x.path));
        setRecent(list.filter((x, i) => st[i]?.exists && !st[i].isDirectory && list.findIndex((y) => y.path === x.path) === i).slice(0, 10));
      });
    if (tab === 'files' && live.current.shelf.length)
      api?.statFiles(live.current.shelf).then((st) => {
        const ok = st.filter((s) => s.exists).map((s) => s.path);
        if (ok.length !== st.length) changeShelf(ok);
      });
  }, [mode, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- size
  const open = mode !== 'idle';
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPanelH(Math.min(el.offsetHeight, 460)));
    ro.observe(el);
    setPanelH(Math.min(el.offsetHeight, 460));
    return () => ro.disconnect();
  }, [open, mode, !!cfg]);

  const running = job?.status === 'running' ? job : null;
  const other = !running ? others[0] : undefined;
  const busy = !!running || !!other;
  const wide = busy || !!flash;
  const c = cfg || normalizeNotch(null);
  // Nothing but the desktop on screen: stay hidden until a file comes close or there is something to show
  const tucked = desktop && !open && !wide && !left;
  const line = c.shape === 'line' && !wide && !left;
  const idleW = wide ? Math.max(c.width, 300) : left ? Math.max(c.width, 170) : c.idle === 'date' ? Math.max(c.width, 210) : c.width;
  const width = open ? c.panelWidth : idleW;
  const height = open ? panelH : line ? 5 : Math.max(c.height, wide ? 30 : 0);

  useEffect(() => {
    if (!cfg) return;
    const top = c.shape === 'island' ? 8 : 0;
    const report = () => bridge?.layout({ x: (window.innerWidth - width) / 2, y: 0, width, height: Math.max(height, 8) + top }, open, tucked);
    report();
    window.addEventListener('resize', report);
    return () => window.removeEventListener('resize', report);
  }, [cfg, width, height, open, tucked]); // eslint-disable-line react-hooks/exhaustive-deps

  const spot = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest('.tile') as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  const ready = !!cfg;
  useEffect(() => {
    if (!ready) return;
    setWarm(true);
    const id = setTimeout(() => setWarm(false), 1000);
    return () => clearTimeout(id);
  }, [ready, desktop, c.bg, c.accent, c.panelWidth]);

  const dropTiles = useMemo(() => c.actions.filter((a) => fitsExts(a, drag.exts, drag.count)), [c.actions, drag]);
  const selTiles = useMemo(() => (sel.length ? c.actions.filter((a) => usable(a, sel).length) : []), [c.actions, sel]);

  if (!cfg) return null;
  const logo = readableOn(c.bg) === '#ffffff' ? LOGO_WHITE_BASE64 : LOGO_BLACK_BASE64;
  const date = new Date(now);
  const time = date.toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-GB', { hour: '2-digit', minute: '2-digit' });


  // Rendered through functions, not components, so the animation does not restart on every update
  const tile = (id: string, label: string, Icon: any, i: number, extra = '', onClick?: () => void) => (
    <button key={id} data-drop={id} className={`tile ${extra} ${hot === id ? 'hot' : ''}`} style={{ ['--i' as any]: i }} title={label} onClick={onClick}>
      <Icon />
      <b>{label}</b>
    </button>
  );
  const card = (p: string, o: { sel?: boolean; onClick?: () => void; onRemove?: () => void; sub?: string }) => (
    <div key={p} className={`card ${o.sel ? 'sel' : ''}`} title={p} draggable onDragStart={dragOut(o.sel && sel.includes(p) ? sel : [p])} onClick={o.onClick} onDoubleClick={() => api?.openFile(p)}>
      <Thumb path={p} />
      <p>{basename(p)}</p>
      {o.sub && <p style={{ marginTop: 1, fontSize: 9.5 }}>{o.sub}</p>}
      {o.onRemove && (
        <button
          className="x"
          aria-label={L('Bỏ khỏi kệ', 'Remove from shelf')}
          onClick={(e) => {
            e.stopPropagation();
            o.onRemove!();
          }}
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );

  const paste = async () => {
    const r: Clip = await bridge.clipboard();
    if (r.kind === 'files') addToShelf(r.files!);
    else if (r.kind === 'image') addToShelf([await bridge.clipboardImage()].filter(Boolean));
    else return say(L('Bộ nhớ tạm không có tệp hay ảnh', 'No files or picture on the clipboard'));
    openPanel('files');
  };
  const snip = async () => {
    close();
    const p = await bridge.snip();
    if (!p) return;
    addToShelf([p]);
    openPanel('files');
    closeLater(6000);
  };
  const pick = async () => {
    const Dropper = (window as any).EyeDropper;
    if (!Dropper) return say(L('Máy này không hỗ trợ', 'Not supported here'));
    hold.current = true;
    bridge.focus();
    try {
      const hex = (await new Dropper().open()).sRGBHex.toUpperCase();
      const next = [hex, ...colors.filter((x) => x !== hex)].slice(0, 7);
      setColors(next);
      localStorage.setItem('hpx_notch_colors', JSON.stringify(next));
      bridge.copyText(hex);
      say(L(`Đã chép ${hex}`, `Copied ${hex}`));
    } catch (e) {}
    hold.current = false;
    closeLater(1500);
  };
  const makeQr = async () => {
    const r = await api!.executeTask({ action: 'dev:qr', params: { data: (clip.text || '').slice(0, 1500), output_path: joinPath(app.defaultOutputDir, 'QR.png') }, label: L('Tạo mã QR', 'Make QR code'), taskId: newTaskId() });
    if (!r.success) return say((r.error || '').split('\n')[0]);
    addToShelf([(r.data as any).output_path]);
    openPanel('files');
  };
  const saveClip = async (thenOcr: boolean) => {
    const p = await bridge.clipboardImage();
    if (!p) return;
    if (thenOcr) {
      setTab('files');
      const a = c.actions.find((x) => x.tool === 'img_ocr') || { id: 'ocr', tool: 'img_ocr' };
      run(a, [p]);
    } else {
      addToShelf([p]);
      setTab('files');
    }
  };

  const jobCard = job && (
    <div className="box" style={{ marginBottom: 10 }}>
      <div className="flex items-center gap-2.5">
        {job.status === 'running' ? <Ring value={job.progress} size={22} /> : job.status === 'done' ? <Tick size={22} /> : <X className="w-5 h-5 shrink-0" style={{ color: 'var(--dim)' }} />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold truncate">{job.label}{job.total > 1 ? ` (${job.finished}/${job.total})` : ''}</p>
          <p className="truncate" style={{ color: 'var(--dim)', fontSize: 11 }}>
            {job.status === 'running'
              ? `${Math.round(job.progress)}%`
              : job.errors.length
              ? job.errors[0]
              : job.status === 'cancelled'
              ? L('Đã dừng', 'Stopped')
              : job.text
              ? L('Đã chép chữ vào bộ nhớ tạm', 'Text copied to the clipboard')
              : `${job.outputs.length > 1 ? L(`${job.outputs.length} tệp`, `${job.outputs.length} files`) : basename(job.outputs[0] || '')}${job.inBytes && job.outBytes ? `, ${formatBytes(job.inBytes)} → ${formatBytes(job.outBytes)}` : ''}`}
            {job.skipped > 0 && job.status !== 'running' ? L(`, bỏ qua ${job.skipped} tệp không phù hợp`, `, ${job.skipped} unsuitable file(s) skipped`) : ''}
          </p>
        </div>
        {job.status === 'running' ? (
          <Btn label={L('Dừng', 'Stop')} cls="solid" onClick={() => cancelQuick(job.id)} />
        ) : (
          <Btn icon={X} title={L('Đóng', 'Dismiss')} onClick={() => setJob(null)} />
        )}
      </div>
      {job.text && job.status === 'done' && <p className="mt-2 selectable" style={{ maxHeight: 62, overflowY: 'auto', whiteSpace: 'pre-wrap', color: 'var(--dim)' }}>{job.text}</p>}
      {job.status === 'done' && job.outputs.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2.5">
          <Btn icon={GripVertical} label={L('Kéo ra', 'Drag out')} cls="main" title={L('Giữ và kéo sang nơi cần dùng', 'Hold and drag to where you need it')} onDragStart={dragOut(job.outputs)} />
          <Btn
            icon={Copy}
            label={L('Chép tệp', 'Copy')}
            cls="solid"
            onClick={async () => say((await bridge.copyFiles(job.outputs)) ? L('Đã chép, dán bằng Ctrl+V', 'Copied, paste with Ctrl+V') : L('Không chép được', 'Could not copy'))}
          />
          <Btn icon={FolderOpen} label={L('Thư mục', 'Folder')} cls="solid" onClick={() => api?.revealFile(job.outputs[0])} />
          <Btn
            icon={Layers}
            label={L('Làm tiếp', 'Continue')}
            cls="solid"
            title={L('Đưa kết quả lên kệ để chọn thao tác kế tiếp', 'Put the result on the shelf and pick the next action')}
            onClick={() => {
              addToShelf(job.outputs);
              setJob(null);
            }}
          />
          <Btn
            icon={Trash2}
            title={L('Đưa kết quả vào Thùng rác', 'Move the result to the Recycle Bin')}
            onClick={async () => {
              const r = await api!.trashFiles(job.outputs);
              setJob(null);
              say(r.failed.length ? L('Có tệp không xóa được', 'Some files could not be deleted') : L('Đã đưa vào Thùng rác', 'Moved to the Recycle Bin'));
            }}
          />
        </div>
      )}
    </div>
  );

  return (
    <div className="notch-stage" onMouseMove={spot} onDragOver={spot}>
      <Shell cfg={c} open={open} width={width} height={height} near={mode === 'drag'} tucked={tucked} progress={running ? running.progress : other ? other.progress : null}>
        <div className={`layer ${open ? 'off' : ''}`} style={{ width: idleW, height: '100%' }} aria-hidden={open}>
          {!line && (
            <button className="idle w-full" onClick={() => openPanel(running || flash ? 'files' : undefined)} aria-label={L('Mở vùng tai thỏ', 'Open the notch')}>
              {busy ? (
                <>
                  <span className="side grow">
                    <Ring value={running ? running.progress : other!.progress} />
                    <span>{running ? running.label : other!.label || other!.action}</span>
                  </span>
                  <span className="side">{Math.round(running ? running.progress : other!.progress)}%</span>
                </>
              ) : flash ? (
                <span className="side grow">
                  {job?.status === 'failed' ? <X className="w-4 h-4" /> : <Tick />}
                  <span>{flash}</span>
                </span>
              ) : (
                <>
                  <span className="side">
                    {left ? <Timer className="w-3.5 h-3.5" style={{ color: 'var(--n-accent)' }} /> : c.idle !== 'empty' && <img src={logo} alt="" width={15} height={15} draggable={false} />}
                    {awake && <Coffee className="w-3.5 h-3.5" />}
                  </span>
                  <span className="side">
                    {shelf.length > 0 && <span className="count">{shelf.length}</span>}
                    {left ? clockText(left) : c.idle === 'clock' ? time : c.idle === 'date' ? `${date.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'numeric' })}  ${time}` : null}
                  </span>
                </>
              )}
            </button>
          )}
        </div>

        {open && (
          <div className="layer" style={{ width: c.panelWidth }}>
            <div ref={sheetRef} className="sheet">
              {mode === 'drag' ? (
                <>
                  <div className="bar">
                    <span className="font-semibold">{hot ? L('Thả để thực hiện', 'Release to run') : L('Thả vào một ô để xử lý ngay', 'Drop on a tile to run it')}</span>
                    <span style={{ color: 'var(--dim)' }}>{drag.count > 0 && L(`${drag.count} tệp`, `${drag.count} file${drag.count > 1 ? 's' : ''}`)}</span>
                  </div>
                  <div className="tiles">
                    {dropTiles.slice(0, c.columns * 5 - 2).map((a, i) => tile(a.id, actionLabel(a, lang), toolOf(a).icon, i))}
                    {tile('@shelf', L('Giữ trên kệ', 'Keep on the shelf'), Layers, dropTiles.length, 'special')}
                    {tile('@app', L('Mở trong HPX', 'Open in HPX'), AppWindow, dropTiles.length + 1, 'special')}
                  </div>
                </>
              ) : (
                <>
                  <div className="bar">
                    <div className="bar-group" role="tablist">
                      {([['files', L('Kệ tệp', 'Shelf')], ['tools', L('Tiện ích', 'Utilities')], ['recent', L('Gần đây', 'Recent')]] as [Tab, string][]).map(([id, label]) => (
                        <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
                          {label}
                          {id === 'files' && shelf.length > 0 ? ` ${shelf.length}` : ''}
                        </button>
                      ))}
                    </div>
                    {note && <span className="animate-fade-in truncate px-3" style={{ color: 'var(--n-accent)', fontWeight: 600 }}>{note}</span>}
                    <div className="bar-group">
                      <Btn icon={pinned ? PinOff : Pin} on={pinned} title={pinned ? L('Bỏ ghim', 'Unpin') : L('Ghim, không tự thu lại', 'Pin open')} onClick={() => setPinned(!pinned)} />
                      <Btn icon={Settings} title={L('Tùy chỉnh tai thỏ', 'Customize')} onClick={() => { bridge.openApp({ screen: 'notch' }); close(); }} />
                      <Btn icon={AppWindow} title={L('Mở HPX labs', 'Open HPX labs')} onClick={() => { bridge.openApp({}); close(); }} />
                    </div>
                  </div>

                  {tab === 'files' && (
                    <>
                      {jobCard}
                      {shelf.length === 0 && !job && (
                        <div className="drop-empty">
                          <p className="font-semibold" style={{ color: 'var(--n-fg)' }}>{L('Kéo tệp tới mép trên màn hình', 'Drag files to the top edge of the screen')}</p>
                          <p className="mt-1 mb-3">{L('Thả vào một ô để đổi định dạng ngay, hoặc để lên kệ rồi kéo ra nơi khác.', 'Drop on a tile to convert right away, or keep files here and drag them out later.')}</p>
                          <span className="inline-flex gap-1.5">
                            <Btn icon={ClipboardPaste} label={L('Dán tệp hoặc ảnh', 'Paste files or picture')} cls="solid" onClick={paste} />
                            {c.modules.includes('capture') && <Btn icon={ScanLine} label={L('Chụp vùng màn hình', 'Capture a region')} cls="solid" onClick={snip} />}
                          </span>
                        </div>
                      )}
                      {shelf.length > 0 && (
                        <>
                          <div className="shelf" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
                            {shelf.map((p) =>
                              card(p, {
                                sel: sel.includes(p),
                                onClick: () => setSel((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p])),
                                onRemove: () => {
                                  changeShelf(shelf.filter((x) => x !== p));
                                  setSel((s) => s.filter((x) => x !== p));
                                }
                              })
                            )}
                          </div>
                          <div className="flex items-center gap-1 mt-1">
                            <Btn
                              label={sel.length === shelf.length ? L('Bỏ chọn', 'Deselect') : L('Chọn hết', 'Select all')}
                              cls="solid"
                              onClick={() => setSel(sel.length === shelf.length ? [] : shelf)}
                            />
                            <Btn icon={GripVertical} label={sel.length ? L(`Kéo ${sel.length} tệp`, `Drag ${sel.length}`) : L('Kéo tất cả', 'Drag all')} cls="solid" onDragStart={dragOut(sel.length ? sel : shelf)} title={L('Giữ và kéo ra ngoài', 'Hold and drag out')} />
                            <Btn icon={Copy} title={L('Chép tệp', 'Copy files')} onClick={async () => say((await bridge.copyFiles(sel.length ? sel : shelf)) ? L('Đã chép, dán bằng Ctrl+V', 'Copied, paste with Ctrl+V') : L('Không chép được', 'Could not copy'))} />
                            <Btn icon={ClipboardPaste} title={L('Dán tệp hoặc ảnh', 'Paste files or picture')} onClick={paste} />
                            <span className="flex-1" />
                            <Btn label={L('Dọn kệ', 'Clear')} title={L('Bỏ khỏi kệ, tệp gốc vẫn còn', 'Removes them from the shelf only, files stay')} onClick={() => { changeShelf([]); setSel([]); }} />
                          </div>
                          {selTiles.length > 0 && (
                            <div className="tiles" style={{ marginTop: 10, maxHeight: 130 }}>
                              {selTiles.map((a, i) => tile(a.id, actionLabel(a, lang), toolOf(a).icon, i, 'compact', () => run(a, sel)))}
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}

                  {tab === 'tools' && (
                    <div className="grid grid-cols-2 gap-2">
                      {c.modules.includes('media') && (
                        <div className="box">
                          <h3><Music2 className="w-3.5 h-3.5" />{L('Đang phát', 'Media')}</h3>
                          <div className="flex justify-between">
                            <Btn icon={SkipBack} title={L('Bài trước', 'Previous')} onClick={() => bridge.media('prev')} />
                            <Btn icon={Play} title={L('Phát hoặc dừng', 'Play or pause')} cls="solid" onClick={() => bridge.media('play')} />
                            <Btn icon={SkipForward} title={L('Bài sau', 'Next')} onClick={() => bridge.media('next')} />
                            <Btn icon={VolumeX} title={L('Tắt tiếng', 'Mute')} onClick={() => bridge.media('mute')} />
                            <Btn icon={Volume1} title={L('Giảm âm lượng', 'Volume down')} onClick={() => bridge.media('down')} />
                            <Btn icon={Volume2} title={L('Tăng âm lượng', 'Volume up')} onClick={() => bridge.media('up')} />
                          </div>
                        </div>
                      )}
                      {c.modules.includes('timer') && (
                        <div className="box">
                          <h3><Bell className="w-3.5 h-3.5" />{L('Hẹn giờ', 'Timer')}</h3>
                          <div className="flex items-center gap-1">
                            {left ? (
                              <>
                                <span className="font-bold tabular-nums flex-1" style={{ fontSize: 19 }}>{clockText(left)}</span>
                                <Btn label="+5" cls="solid" title={L('Thêm 5 phút', 'Add 5 minutes')} onClick={() => setTimerEnd(timerEnd + 300000)} />
                                <Btn icon={X} title={L('Hủy hẹn giờ', 'Cancel timer')} onClick={() => setTimerEnd(0)} />
                              </>
                            ) : (
                              <>
                                <Btn icon={Minus} title={L('Bớt', 'Less')} onClick={() => setMinutes(Math.max(1, minutes - (minutes > 10 ? 5 : 1)))} />
                                <span className="font-bold tabular-nums flex-1 text-center" style={{ fontSize: 15 }}>{minutes} {L('phút', 'min')}</span>
                                <Btn icon={Plus} title={L('Thêm', 'More')} onClick={() => setMinutes(Math.min(240, minutes + (minutes >= 10 ? 5 : 1)))} />
                                <Btn label={L('Bắt đầu', 'Start')} cls="main" onClick={() => { setNow(Date.now()); setTimerEnd(Date.now() + minutes * 60000); }} />
                              </>
                            )}
                          </div>
                        </div>
                      )}
                      {c.modules.includes('clipboard') && (
                        <div className="box col-span-2">
                          <h3><ClipboardPaste className="w-3.5 h-3.5" />{L('Bộ nhớ tạm', 'Clipboard')}</h3>
                          <div className="flex items-center gap-2.5 min-h-7">
                            {clip.kind === 'image' && <img src={clip.thumb} alt="" style={{ height: 34, borderRadius: 6 }} />}
                            <span className="truncate flex-1" style={{ color: 'var(--dim)' }}>
                              {clip.kind === 'image' ? L(`Ảnh ${clip.width} x ${clip.height}`, `Picture ${clip.width} x ${clip.height}`) : clip.kind === 'files' ? L(`${clip.files!.length} tệp: ${basename(clip.files![0])}`, `${clip.files!.length} file(s): ${basename(clip.files![0])}`) : clip.kind === 'text' ? clip.text!.trim().slice(0, 120) : L('Đang trống', 'Empty')}
                            </span>
                            {clip.kind === 'files' && <Btn icon={Layers} label={L('Đưa lên kệ', 'To the shelf')} cls="solid" onClick={paste} />}
                            {clip.kind === 'image' && (
                              <>
                                <Btn icon={Type} label={L('Đọc chữ', 'Read text')} cls="solid" onClick={() => saveClip(true)} />
                                <Btn icon={ImageIcon} label={L('Thành tệp PNG', 'Save as PNG')} cls="solid" onClick={() => saveClip(false)} />
                              </>
                            )}
                            {clip.kind === 'text' && (
                              <>
                                <Btn icon={Type} label={L('Bỏ định dạng', 'Plain text')} cls="solid" onClick={() => { bridge.copyText(clip.text); say(L('Đã bỏ định dạng', 'Formatting removed')); }} />
                                <Btn icon={QrCode} label={L('Tạo QR', 'Make QR')} cls="solid" onClick={makeQr} />
                              </>
                            )}
                          </div>
                        </div>
                      )}
                      {(c.modules.includes('capture') || c.modules.includes('awake')) && (
                        <div className="box flex items-center gap-1.5">
                          {c.modules.includes('capture') && <Btn icon={Camera} label={L('Chụp vùng', 'Capture')} cls="solid" title={L('Chụp một vùng màn hình rồi đưa lên kệ', 'Capture a region and put it on the shelf')} onClick={snip} />}
                          {c.modules.includes('awake') && (
                            <Btn icon={awake ? Check : Coffee} label={L('Giữ máy thức', 'Keep awake')} cls="solid" on={awake} title={L('Không cho màn hình tắt', 'Stop the display from turning off')} onClick={async () => setAwake(await bridge.awake(!awake))} />
                          )}
                        </div>
                      )}
                      {c.modules.includes('color') && (
                        <div className="box flex items-center gap-1.5">
                          <Btn icon={Pipette} label={L('Lấy màu', 'Pick color')} cls="solid" onClick={pick} />
                          {colors.slice(0, 5).map((x) => (
                            <button key={x} className="swatch" style={{ background: x }} title={x} aria-label={x} onClick={() => { bridge.copyText(x); say(L(`Đã chép ${x}`, `Copied ${x}`)); }} />
                          ))}
                        </div>
                      )}
                      {!c.modules.length && <p className="col-span-2 drop-empty">{L('Chưa bật tiện ích nào. Mở phần tùy chỉnh để bật.', 'No utilities are on. Turn some on in the settings.')}</p>}
                    </div>
                  )}

                  {tab === 'recent' &&
                    (recent.length ? (
                      <div className="shelf" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
                        {recent.map((r) => card(r.path, { sub: relativeTime(r.at, lang), onClick: () => { addToShelf([r.path]); setTab('files'); } }))}
                      </div>
                    ) : (
                      <p className="drop-empty">{L('Tệp bạn tạo bằng HPX labs sẽ hiện ở đây.', 'Files you create with HPX labs appear here.')}</p>
                    ))}
                </>
              )}
            </div>
          </div>
        )}
      </Shell>
      {warm && !open && (
        <div className="warm-up" aria-hidden>
          <Shell cfg={c} open near width={c.panelWidth} height={330}>
            <div className="layer" style={{ width: idleW }}>
              <div className="idle">
                <img src={logo} alt="" width={15} height={15} />
                <span>{time}</span>
              </div>
            </div>
            <div className="layer" style={{ width: c.panelWidth, height: 'auto', animation: 'none' }}>
            <div className="sheet">
              <div className="bar">
                <span className="font-semibold">{L('Thả vào một ô để xử lý ngay', 'Drop on a tile to run it')}</span>
              </div>
              <div className="tiles">
                {c.actions.slice(0, c.columns * 5).map((a, i) => tile(`w${a.id}`, actionLabel(a, lang), toolOf(a).icon, i, i === 0 ? 'hot' : i === 1 ? 'special' : ''))}
              </div>
            </div>
            </div>
          </Shell>
        </div>
      )}
    </div>
  );
};
