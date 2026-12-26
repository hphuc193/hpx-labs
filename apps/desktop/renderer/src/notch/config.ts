import { extname } from '../lib/format';
import { TOOLS, ToolDef } from '../lib/toolRegistry';
import { SPECS, ToolSpec, Txt, Values } from '../lib/toolSpecs';

/** A one-drop action: any tool of the app with its own fixed options. */
export interface QuickAction {
  id: string;
  tool: string;
  label?: string;
  values?: Values;
}

export type ModuleId = 'media' | 'timer' | 'capture' | 'color' | 'clipboard' | 'awake';

export interface NotchSettings {
  enabled: boolean;
  trayHintShown?: boolean;
  // Place
  display: 'primary' | 'cursor';
  offset: number;
  reach: number;
  // Behaviour
  openOn: 'click' | 'hover';
  closeDelay: number;
  hideFullscreen: boolean;
  hideOnDesktop: boolean;
  hotkey: string;
  launchAtLogin: boolean;
  sound: boolean;
  copyResult: boolean;
  output: 'source' | 'default';
  // Look
  shape: 'notch' | 'island' | 'line';
  idle: 'clock' | 'date' | 'logo' | 'empty';
  width: number;
  height: number;
  radius: number;
  panelWidth: number;
  columns: number;
  bg: string;
  accent: string;
  opacity: number;
  border: boolean;
  shadow: boolean;
  motion: 'soft' | 'spring' | 'quick';
  // Content
  modules: ModuleId[];
  actions: QuickAction[];
}

const q = (tool: string, id = tool, label?: string, values?: Values): QuickAction => ({ id, tool, label, values });

export const DEFAULT_ACTIONS: QuickAction[] = [
  q('img_convert', 'png', 'PNG', { format: 'PNG' }),
  q('img_convert', 'jpg', 'JPG', { format: 'JPG', quality: 90 }),
  q('img_convert', 'webp', 'WebP', { format: 'WEBP', quality: 85 }),
  q('img_compress'),
  q('img_rembg'),
  q('pdf_img_to_pdf'),
  q('img_ocr'),
  q('office_word_pdf'),
  q('office_excel_pdf'),
  q('office_ppt_pdf'),
  q('office_text_doc'),
  q('office_pdf_word'),
  q('office_pdf_excel'),
  q('pdf_compress'),
  q('pdf_to_img'),
  q('pdf_merge'),
  q('pdf_extract_text'),
  q('media_convert', 'mp4', 'MP4', { format: 'mp4' }),
  q('media_target', 'mb25', '25 MB', { target_mb: 25 }),
  q('media_audio', 'mp3v', 'MP3', { format: 'mp3', bitrate: '192k' }),
  q('media_gif'),
  q('media_reframe'),
  q('audio_convert', 'mp3', 'MP3', { format: 'mp3', bitrate: '192k' }),
  q('audio_denoise'),
  q('audio_enhance'),
  q('file_unzip'),
  q('file_zip')
];

export const MODULES: ModuleId[] = ['media', 'timer', 'capture', 'color', 'clipboard', 'awake'];

export const NOTCH_DEFAULTS: NotchSettings = {
  enabled: false,
  display: 'primary',
  offset: 0,
  reach: 90,
  openOn: 'click',
  closeDelay: 600,
  hideFullscreen: true,
  hideOnDesktop: false,
  hotkey: 'Control+Shift+Space',
  launchAtLogin: false,
  sound: true,
  copyResult: false,
  output: 'source',
  shape: 'notch',
  idle: 'clock',
  width: 190,
  height: 30,
  radius: 14,
  panelWidth: 640,
  columns: 4,
  bg: '#000000',
  accent: '#3ecf8e',
  opacity: 100,
  border: true,
  shadow: true,
  motion: 'spring',
  modules: MODULES,
  actions: DEFAULT_ACTIONS
};

export const HOTKEYS = ['', 'Control+Shift+Space', 'Alt+Space', 'Control+Alt+N', 'Control+Shift+D', 'F9'];

export const LIMITS = {
  offset: [-40, 40],
  reach: [20, 200],
  closeDelay: [200, 3000],
  width: [110, 360],
  height: [22, 44],
  radius: [4, 22],
  panelWidth: [480, 860],
  columns: [3, 6],
  opacity: [55, 100]
} as const;

export const LOOKS: { id: string; name: Txt; values: Partial<NotchSettings> }[] = [
  { id: 'black', name: { vi: 'Đen tuyền', en: 'Pure black' }, values: { bg: '#000000', accent: '#3ecf8e', opacity: 100, border: true } },
  { id: 'graphite', name: { vi: 'Than chì', en: 'Graphite' }, values: { bg: '#1f2124', accent: '#e8b04b', opacity: 100, border: true } },
  { id: 'paper', name: { vi: 'Giấy trắng', en: 'Paper' }, values: { bg: '#ffffff', accent: '#1b7f4d', opacity: 100, border: true } },
  { id: 'forest', name: { vi: 'Rừng', en: 'Forest' }, values: { bg: '#10261c', accent: '#9bd97a', opacity: 100, border: true } },
  { id: 'clay', name: { vi: 'Đất nung', en: 'Clay' }, values: { bg: '#3a1f17', accent: '#ffb38a', opacity: 100, border: true } },
  { id: 'smoke', name: { vi: 'Khói mờ', en: 'Smoke' }, values: { bg: '#101113', accent: '#f5f5f5', opacity: 78, border: false } }
];

const HEX = /^#[0-9a-f]{6}$/i;
const oneOf = <T,>(v: any, list: readonly T[], def: T): T => (list.includes(v) ? v : def);

/** Tools that can run from a single drop: no extra file or password to ask for. */
export const quickTools: ToolDef[] = TOOLS.filter((t) => {
  const s = SPECS[t.id];
  return !!s && !s.fields.some((f) => f.type === 'password' || f.type === 'file');
});
const byId = new Map(quickTools.map((t) => [t.id, t]));
export const toolOf = (a: QuickAction): ToolDef => byId.get(a.tool)!;
export const specOf = (a: QuickAction): ToolSpec => SPECS[a.tool];

/** Settings from disk or an imported file, with every value checked. */
export function normalizeNotch(raw: any): NotchSettings {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = NOTCH_DEFAULTS;
  const out: any = { ...d };
  for (const k of Object.keys(d) as (keyof NotchSettings)[]) {
    if (typeof d[k] === 'boolean' && typeof r[k] === 'boolean') out[k] = r[k];
    if (k in LIMITS && Number.isFinite(Number(r[k])) && r[k] !== null && r[k] !== '') {
      const [a, b] = LIMITS[k as keyof typeof LIMITS];
      out[k] = Math.max(a, Math.min(b, Number(r[k])));
    }
  }
  out.trayHintShown = r.trayHintShown === true;
  out.display = oneOf(r.display, ['primary', 'cursor'], d.display);
  out.openOn = oneOf(r.openOn, ['click', 'hover'], d.openOn);
  out.output = oneOf(r.output, ['source', 'default'], d.output);
  out.shape = oneOf(r.shape, ['notch', 'island', 'line'], d.shape);
  out.idle = oneOf(r.idle, ['clock', 'date', 'logo', 'empty'], d.idle);
  out.motion = oneOf(r.motion, ['soft', 'spring', 'quick'], d.motion);
  out.hotkey = oneOf(r.hotkey, HOTKEYS, d.hotkey);
  if (HEX.test(r.bg)) out.bg = r.bg;
  if (HEX.test(r.accent)) out.accent = r.accent;
  if (Array.isArray(r.modules)) out.modules = MODULES.filter((m) => r.modules.includes(m));
  if (Array.isArray(r.actions)) {
    const seen = new Set<string>();
    out.actions = r.actions
      .filter((a: any) => a && typeof a.id === 'string' && byId.has(a.tool) && !seen.has(a.id) && seen.add(a.id))
      .slice(0, 60)
      .map((a: any) => ({ id: a.id, tool: a.tool, label: typeof a.label === 'string' ? a.label.slice(0, 24) : undefined, values: a.values && typeof a.values === 'object' ? a.values : undefined }));
  }
  return out;
}

export const actionLabel = (a: QuickAction, lang: 'vi' | 'en'): string => a.label || toolOf(a).short?.[lang] || toolOf(a).name[lang];

/** Files of a drop this action can take; empty when it cannot run on them. */
export function usable(a: QuickAction, files: string[]): string[] {
  const s = specOf(a);
  const list = s.accepts.length ? files.filter((f) => s.accepts.includes(extname(f))) : files;
  return list.length >= (s.multiKey ? s.minFiles || 1 : 1) ? list : [];
}

const MIME: [RegExp, string[]][] = [
  [/^image\//, ['png', 'jpg']],
  [/^video\//, ['mp4']],
  [/^audio\//, ['mp3']],
  [/pdf/, ['pdf']],
  [/wordprocessing|msword|rtf|opendocument\.text/, ['docx']],
  [/spreadsheet|ms-excel|csv/, ['xlsx']],
  [/presentation|powerpoint/, ['pptx']],
  [/zip/, ['zip']],
  [/^text\//, ['txt', 'md']]
];

/** While dragging only the MIME types are known. null: at least one type is unknown, show everything. */
export function extsFromMime(types: string[]): string[] | null {
  const out = new Set<string>();
  for (const t of types) {
    const hit = MIME.find(([re]) => re.test(t));
    if (!hit) return null;
    hit[1].forEach((e) => out.add(e));
  }
  return out.size ? [...out] : null;
}

export function fitsExts(a: QuickAction, exts: string[] | null, count: number): boolean {
  const s = specOf(a);
  if (s.multiKey && count > 0 && count < (s.minFiles || 1)) return false;
  return !exts || !s.accepts.length || exts.some((e) => s.accepts.includes(e));
}

/** Black or white, whichever reads better on the background. */
export function readableOn(hex: string): '#ffffff' | '#101113' {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.3 ? '#101113' : '#ffffff';
}

export function notchVars(c: NotchSettings): React.CSSProperties {
  const n = parseInt(c.bg.slice(1), 16);
  return {
    '--n-bg': `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${c.opacity / 100})`,
    '--n-fg': readableOn(c.bg),
    '--n-accent': c.accent,
    '--n-on-accent': readableOn(c.accent),
    '--n-radius': `${c.radius}px`,
    '--n-cols': c.columns
  } as React.CSSProperties;
}
