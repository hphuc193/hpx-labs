import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bell, ClipboardPaste, Coffee, GripVertical, Layers, MousePointerClick, Music2, Palette, PanelTop, Pipette, Play, Plus, RotateCcw, ScanLine, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { ToolFields } from '../components/ToolFields';
import { Button } from '../components/ui/Button';
import { LOGO_BLACK_BASE64, LOGO_WHITE_BASE64 } from '../assets/logoData';
import { api } from '../lib/api';
import { fuzzyMatch } from '../lib/format';
import { TOOL_GROUPS } from '../lib/toolRegistry';
import { defaults } from '../lib/toolSpecs';
import { actionLabel, DEFAULT_ACTIONS, HOTKEYS, LIMITS, LOOKS, ModuleId, normalizeNotch, NOTCH_DEFAULTS, NotchSettings, QuickAction, quickTools, readableOn, specOf, toolOf } from '../notch/config';
import { Shell } from '../notch/Shell';
import '../notch/notch.css';

const Panel: React.FC<{ title: string; icon: any; right?: React.ReactNode; children: React.ReactNode }> = ({ title, icon: Icon, right, children }) => (
  <section className="panel p-5 space-y-4">
    <div className="flex items-center justify-between gap-3 min-h-7">
      <h2 className="text-xs font-semibold text-primary flex items-center gap-2">
        <Icon className="w-4 h-4" /> {title}
      </h2>
      {right}
    </div>
    {children}
  </section>
);

const Check: React.FC<{ label: string; desc?: string; value: boolean; onChange: (v: boolean) => void }> = ({ label, desc, value, onChange }) => (
  <label className="flex items-center justify-between gap-4 cursor-pointer text-xs text-secondary hover:text-primary">
    <span>
      {label}
      {desc && <span className="block text-[11px] text-muted mt-0.5">{desc}</span>}
    </span>
    <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} className="switch" />
  </label>
);

const Segment: React.FC<{ label: string; value: any; options: [any, string][]; onChange: (v: any) => void }> = ({ label, value, options, onChange }) => (
  <div>
    <span className="field-label">{label}</span>
    <div role="radiogroup" aria-label={label} className="segment">
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  </div>
);

const Slider: React.FC<{ label: string; value: number; range: readonly [number, number]; step?: number; unit?: string; def: number; onChange: (v: number) => void; hint?: string }> = ({ label, value, range: [min, max], step = 1, unit = '', def, onChange, hint }) => (
  <div>
    <div className="flex items-baseline justify-between">
      <span className="field-label">{label}</span>
      <span className="text-[11px] text-muted tabular-nums">{value}{unit}</span>
    </div>
    <input type="range" aria-label={label} title={hint} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} onDoubleClick={() => onChange(def)} className="slider-minimal" style={{ ['--fill' as any]: `${((value - min) / (max - min)) * 100}%` }} />
  </div>
);

export const NotchScreen: React.FC = () => {
  const { language } = useI18n();
  const { settings, updateSettings } = useSettings();
  const { toast } = useToast();
  const vi = language === 'vi';
  const L = (a: string, b: string) => (vi ? a : b);
  const cfg = useMemo(() => normalizeNotch(settings.notch), [settings.notch]);
  const [draft, setDraft] = useState(cfg);
  const saveTimer = useRef<any>(0);
  const latest = useRef(draft);
  const [openDemo, setOpenDemo] = useState(false);
  const [editing, setEditing] = useState('');
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [dragId, setDragId] = useState('');

  // The form reacts at once; the settings file and the real notch follow a moment later
  const set = (patch: Partial<NotchSettings>, now = false) => {
    latest.current = { ...latest.current, ...patch };
    setDraft(latest.current);
    clearTimeout(saveTimer.current);
    const save = () => {
      saveTimer.current = 0;
      updateSettings({ notch: latest.current });
    };
    if (now) save();
    else saveTimer.current = setTimeout(save, 180);
  };
  useEffect(() => {
    if (saveTimer.current) return;
    latest.current = cfg;
    setDraft(cfg);
  }, [cfg]);
  useEffect(
    () => () => {
      if (!saveTimer.current) return;
      clearTimeout(saveTimer.current);
      updateSettings({ notch: latest.current });
    },
    [updateSettings]
  );

  const setActions = (actions: QuickAction[]) => set({ actions });
  const patchAction = (id: string, p: Partial<QuickAction>) => setActions(draft.actions.map((a) => (a.id === id ? { ...a, ...p } : a)));
  const move = (id: string, to: number) => {
    const list = draft.actions.slice();
    const from = list.findIndex((a) => a.id === id);
    if (from < 0 || to < 0 || to >= list.length || from === to) return;
    list.splice(to, 0, list.splice(from, 1)[0]);
    setActions(list);
  };
  const add = (tool: string) => {
    const id = `a${Date.now().toString(36)}`;
    setActions([{ id, tool, values: undefined }, ...draft.actions]);
    setAdding(false);
    setQuery('');
    setEditing(id);
  };

  const demoTiles = draft.actions.slice(0, draft.columns * 2);
  const scale = Math.min(1, 620 / (draft.panelWidth + 40));
  const demoH = 66 + Math.ceil(demoTiles.length / draft.columns) * 58;
  const logo = readableOn(draft.bg) === '#ffffff' ? LOGO_WHITE_BASE64 : LOGO_BLACK_BASE64;
  const modules: [ModuleId, any, string, string][] = [
    ['media', Music2, L('Điều khiển nhạc', 'Media controls'), L('Phát, dừng, chuyển bài, âm lượng', 'Play, pause, skip, volume')],
    ['timer', Bell, L('Hẹn giờ', 'Timer'), L('Đếm ngược ngay trên tai thỏ', 'Counts down on the notch itself')],
    ['capture', ScanLine, L('Chụp vùng màn hình', 'Region capture'), L('Ảnh chụp vào thẳng kệ tệp', 'The picture lands on the shelf')],
    ['color', Pipette, L('Lấy màu', 'Color picker'), L('Chép mã HEX ở bất kỳ đâu trên màn hình', 'Copies the HEX code of any pixel')],
    ['clipboard', ClipboardPaste, L('Bộ nhớ tạm', 'Clipboard'), L('Đọc chữ, lưu PNG, tạo QR từ thứ vừa chép', 'Read text, save as PNG or make a QR code')],
    ['awake', Coffee, L('Giữ máy thức', 'Keep awake'), L('Không cho màn hình tắt khi cần', 'Stops the display from turning off')]
  ];
  const found = quickTools.filter((t) => !query || fuzzyMatch(`${t.name.vi} ${t.name.en} ${t.keywords || ''}`, query));

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
            <PanelTop className="w-5 h-5" /> {L('Vùng tai thỏ', 'Notch')}
          </h1>
          <p className="text-secondary text-xs mt-1 max-w-xl leading-relaxed">
            {L('Kéo tệp từ bất kỳ đâu tới mép trên giữa màn hình. Vùng này tự mở ra, thả vào một ô là xong.', 'Drag files from anywhere to the top centre of the screen. The notch opens, drop on a tile and it is done.')}
          </p>
        </div>
        <label className="panel px-4 py-2.5 flex items-center gap-3 cursor-pointer text-xs font-semibold text-primary">
          {draft.enabled ? L('Đang bật', 'On') : L('Đang tắt', 'Off')}
          <input type="checkbox" role="switch" aria-label={L('Bật vùng tai thỏ', 'Turn on the notch')} checked={draft.enabled} onChange={(e) => set({ enabled: e.target.checked }, true)} className="switch" />
        </label>
      </div>

      {/* Live preview on a small desktop */}
      <div className="panel overflow-hidden">
        <div
          className="relative h-[250px] flex justify-center overflow-hidden"
          style={{ background: 'linear-gradient(180deg, #7fa6b8 0%, #c9d2c4 55%, #5f7a62 55.3%, #48614d 100%)' }}
          onMouseEnter={() => setOpenDemo(true)}
          onMouseLeave={() => setOpenDemo(false)}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top center', height: 0, display: 'flex', alignItems: 'flex-start', marginLeft: `${draft.offset}%` }}>
            <Shell cfg={draft} open={openDemo} width={openDemo ? draft.panelWidth : draft.idle === 'date' ? Math.max(draft.width, 210) : draft.width} height={openDemo ? demoH : draft.shape === 'line' ? 5 : draft.height}>
              <div className={`layer ${openDemo ? 'off' : ''}`} style={{ width: draft.idle === 'date' ? Math.max(draft.width, 210) : draft.width, height: '100%' }}>
                {draft.shape !== 'line' && (
                  <div className="idle">
                    <span className="side">{draft.idle !== 'empty' && <img src={logo} alt="" width={15} height={15} />}</span>
                    <span className="side">{draft.idle === 'clock' ? '09:41' : draft.idle === 'date' ? L('Th 7, 26/12  09:41', 'Sat 26/12  09:41') : null}</span>
                  </div>
                )}
              </div>
              <div className={`layer ${openDemo ? '' : 'off'}`} style={{ width: draft.panelWidth }}>
                <div className="sheet">
                  <div className="bar"><span className="font-semibold">{L('Thả vào một ô để xử lý ngay', 'Drop on a tile to run it')}</span></div>
                  <div className="tiles">
                    {demoTiles.map((a, i) => {
                      const Icon = toolOf(a).icon;
                      return (
                        <div key={a.id} className={`tile ${i === 1 ? 'hot' : ''}`}>
                          <Icon />
                          <b>{actionLabel(a, language)}</b>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Shell>
          </div>
        </div>
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-t border-default">
          <span className="text-[11px] text-muted">{L('Đưa chuột vào hình để xem lúc mở.', 'Point at the picture to see it open.')}</span>
          <Button
            size="sm"
            variant="outline"
            icon={<Play className="w-3 h-3" />}
            onClick={async () => {
              if (!draft.enabled) return toast({ kind: 'info', title: L('Hãy bật vùng tai thỏ trước', 'Turn the notch on first') });
              await (api as any)?.notch.demo();
            }}
          >
            {L('Mở thử trên màn hình', 'Open it on the screen')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <Panel title={L('Giao diện', 'Look')} icon={Palette} right={<Button size="sm" variant="ghost" icon={<RotateCcw className="w-3 h-3" />} onClick={() => { const { enabled, trayHintShown, actions, modules: m, ...look } = NOTCH_DEFAULTS; set({ shape: look.shape, idle: look.idle, width: look.width, height: look.height, radius: look.radius, panelWidth: look.panelWidth, columns: look.columns, bg: look.bg, accent: look.accent, opacity: look.opacity, border: look.border, shadow: look.shadow, motion: look.motion }); }}>{L('Mặc định', 'Reset')}</Button>}>
          <div className="grid grid-cols-6 gap-2">
            {LOOKS.map((l) => {
              const on = Object.entries(l.values).every(([k, v]) => (draft as any)[k] === v);
              return (
                <button key={l.id} aria-pressed={on} title={l.name[language]} onClick={() => set(l.values)} className="text-[10.5px] text-muted hover:text-primary cursor-pointer space-y-1.5">
                  <span className={`flex h-9 rounded-lg items-end p-1.5 border ${on ? 'border-primary' : 'border-default'}`} style={{ background: l.values.bg }}>
                    <span className="h-1.5 w-full rounded-full" style={{ background: l.values.accent }} />
                  </span>
                  <span className="block truncate">{l.name[language]}</span>
                </button>
              );
            })}
          </div>
          <ToolFields
            fields={[
              { key: 'bg', type: 'color', label: { vi: 'Màu nền', en: 'Background' }, def: NOTCH_DEFAULTS.bg },
              { key: 'accent', type: 'color', label: { vi: 'Màu nhấn', en: 'Accent' }, def: NOTCH_DEFAULTS.accent }
            ]}
            values={draft}
            onChange={(k, v) => (/^#[0-9a-f]{6}$/i.test(v) ? set({ [k]: v }) : setDraft({ ...draft }))}
          />
          <Segment label={L('Kiểu dáng', 'Shape')} value={draft.shape} onChange={(shape) => set({ shape })} options={[['notch', L('Tai thỏ', 'Notch')], ['island', L('Đảo nổi', 'Island')], ['line', L('Vạch mảnh', 'Thin line')]]} />
          <Segment label={L('Khi thu gọn hiện', 'Shown when closed')} value={draft.idle} onChange={(idle) => set({ idle })} options={[['clock', L('Giờ', 'Time')], ['date', L('Ngày và giờ', 'Date and time')], ['logo', 'Logo'], ['empty', L('Để trống', 'Nothing')]]} />
          <Segment label={L('Chuyển động', 'Motion')} value={draft.motion} onChange={(motion) => set({ motion })} options={[['spring', L('Đàn hồi', 'Springy')], ['soft', L('Mềm', 'Soft')], ['quick', L('Nhanh gọn', 'Quick')]]} />
          <div className="grid grid-cols-2 gap-x-5 gap-y-3">
            <Slider label={L('Rộng khi thu gọn', 'Closed width')} value={draft.width} range={LIMITS.width} step={5} unit=" px" def={NOTCH_DEFAULTS.width} onChange={(width) => set({ width })} />
            <Slider label={L('Cao khi thu gọn', 'Closed height')} value={draft.height} range={LIMITS.height} unit=" px" def={NOTCH_DEFAULTS.height} onChange={(height) => set({ height })} />
            <Slider label={L('Rộng khi mở', 'Open width')} value={draft.panelWidth} range={LIMITS.panelWidth} step={10} unit=" px" def={NOTCH_DEFAULTS.panelWidth} onChange={(panelWidth) => set({ panelWidth })} />
            <Slider label={L('Số cột ô', 'Tile columns')} value={draft.columns} range={LIMITS.columns} def={NOTCH_DEFAULTS.columns} onChange={(columns) => set({ columns })} />
            <Slider label={L('Bo góc', 'Corner radius')} value={draft.radius} range={LIMITS.radius} unit=" px" def={NOTCH_DEFAULTS.radius} onChange={(radius) => set({ radius })} />
            <Slider label={L('Độ đậm nền', 'Background opacity')} value={draft.opacity} range={LIMITS.opacity} unit="%" def={NOTCH_DEFAULTS.opacity} onChange={(opacity) => set({ opacity })} />
          </div>
          <Check label={L('Viền mảnh', 'Thin border')} value={draft.border} onChange={(border) => set({ border })} />
          <Check label={L('Đổ bóng khi mở', 'Shadow when open')} value={draft.shadow} onChange={(shadow) => set({ shadow })} />
        </Panel>

        <div className="space-y-5">
          <Panel title={L('Cách hoạt động', 'Behavior')} icon={MousePointerClick}>
            <div className="grid grid-cols-2 gap-4">
              <Segment label={L('Mở khi', 'Open on')} value={draft.openOn} onChange={(openOn) => set({ openOn })} options={[['click', L('Nhấp', 'Click')], ['hover', L('Rê chuột', 'Hover')]]} />
              <Segment label={L('Màn hình', 'Display')} value={draft.display} onChange={(display) => set({ display })} options={[['primary', L('Chính', 'Main')], ['cursor', L('Theo chuột', 'Follow pointer')]]} />
              <Slider label={L('Vị trí ngang', 'Horizontal position')} value={draft.offset} range={LIMITS.offset} unit="%" def={0} onChange={(offset) => set({ offset })} />
              <Slider label={L('Nhận tệp từ cách', 'Reacts to files within')} value={draft.reach} range={LIMITS.reach} step={5} unit=" px" def={NOTCH_DEFAULTS.reach} onChange={(reach) => set({ reach })} />
              <Slider label={L('Tự thu lại sau', 'Closes after')} value={draft.closeDelay / 1000} range={[LIMITS.closeDelay[0] / 1000, LIMITS.closeDelay[1] / 1000]} step={0.1} unit={L(' giây', ' s')} def={NOTCH_DEFAULTS.closeDelay / 1000} onChange={(v) => set({ closeDelay: Math.round(v * 1000) })} />
              <div>
                <label className="field-label" htmlFor="notch-hotkey">{L('Phím mở nhanh', 'Shortcut')}</label>
                <select id="notch-hotkey" className="field" value={draft.hotkey} onChange={(e) => set({ hotkey: e.target.value })}>
                  {HOTKEYS.map((k) => (
                    <option key={k} value={k}>{k ? k.replace('Control', 'Ctrl').replace(/\+/g, ' + ') : L('Không dùng', 'None')}</option>
                  ))}
                </select>
              </div>
            </div>
            <Segment label={L('Lưu kết quả vào', 'Save results to')} value={draft.output} onChange={(output) => set({ output })} options={[['source', L('Cạnh tệp gốc', 'Next to the original')], ['default', L('Thư mục mặc định', 'Default folder')]]} />
            <Check label={L('Tự chép kết quả', 'Copy the result')} desc={L('Xong là dán được ngay bằng Ctrl+V', 'Ready to paste with Ctrl+V')} value={draft.copyResult} onChange={(copyResult) => set({ copyResult })} />
            <Check label={L('Âm báo khi xong', 'Sound when done')} value={draft.sound} onChange={(sound) => set({ sound })} />
            <Check label={L('Ẩn khi có ứng dụng toàn màn hình', 'Hide during full-screen apps')} desc={L('Trò chơi, phim, trình chiếu', 'Games, films, presentations')} value={draft.hideFullscreen} onChange={(hideFullscreen) => set({ hideFullscreen })} />
            <Check label={L('Ẩn khi đang ở màn hình desktop', 'Hide on the desktop')} desc={L('Khi không mở cửa sổ nào. Kéo tệp tới gần mép trên thì tự hiện ra', 'When no window is open. Comes back when you drag a file to the top edge')} value={draft.hideOnDesktop} onChange={(hideOnDesktop) => set({ hideOnDesktop })} />
            <Check label={L('Chạy cùng Windows', 'Start with Windows')} desc={L('Chỉ mở tai thỏ, không mở cửa sổ chính. Có tác dụng với bản đã đóng gói.', 'Opens only the notch, not the main window. Works in the packaged app.')} value={draft.launchAtLogin} onChange={(launchAtLogin) => set({ launchAtLogin })} />
          </Panel>

          <Panel title={L('Tiện ích', 'Utilities')} icon={SlidersHorizontal}>
            {modules.map(([id, Icon, name, desc]) => (
              <label key={id} className="flex items-center gap-3 cursor-pointer text-xs text-secondary hover:text-primary">
                <Icon className="w-4 h-4 text-muted shrink-0" />
                <span className="flex-1">
                  {name}
                  <span className="block text-[11px] text-muted mt-0.5">{desc}</span>
                </span>
                <input type="checkbox" role="switch" checked={draft.modules.includes(id)} onChange={(e) => set({ modules: e.target.checked ? [...draft.modules, id] : draft.modules.filter((m) => m !== id) })} className="switch" />
              </label>
            ))}
          </Panel>
        </div>
      </div>

      <Panel
        title={L('Ô thao tác nhanh', 'Quick actions')}
        icon={Layers}
        right={
          <span className="flex gap-1.5">
            <Button size="sm" variant="ghost" icon={<RotateCcw className="w-3 h-3" />} onClick={() => window.confirm(L('Đưa danh sách ô về mặc định?', 'Reset the list of actions?')) && setActions(DEFAULT_ACTIONS)}>
              {L('Mặc định', 'Reset')}
            </Button>
            <Button size="sm" variant="primary" icon={adding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />} onClick={() => setAdding(!adding)}>
              {adding ? L('Đóng', 'Close') : L('Thêm ô', 'Add')}
            </Button>
          </span>
        }
      >
        <p className="text-[11px] text-muted">{L('Khi kéo tệp, chỉ những ô hợp với loại tệp đó hiện ra, theo thứ tự dưới đây. Kéo để sắp xếp, nhấp để đổi tên và tùy chọn.', 'While dragging, only actions that fit the file type appear, in this order. Drag to reorder, click to rename and set options.')}</p>
        {adding && (
          <div className="rounded-xl border border-default bg-subtle p-3 space-y-2 animate-fade-in">
            <input autoFocus className="field" placeholder={L('Tìm công cụ để thêm...', 'Find a tool to add...')} value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-1 max-h-56 overflow-y-auto">
              {found.map((t) => {
                const Icon = t.icon;
                return (
                  <button key={t.id} onClick={() => add(t.id)} className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs text-secondary hover:text-primary hover:bg-surface-hover cursor-pointer min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {t.name[language]}
                      <span className="text-muted"> {TOOL_GROUPS.find((g) => g.id === t.group)?.name[language]}</span>
                    </span>
                  </button>
                );
              })}
              {!found.length && <p className="text-xs text-muted p-2">{L('Không tìm thấy công cụ nào.', 'No tool found.')}</p>}
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 items-start">
          {draft.actions.map((a, i) => {
            const t = toolOf(a);
            const Icon = t.icon;
            const spec = specOf(a);
            const values = { ...defaults(spec), ...a.values };
            const isOpen = editing === a.id;
            return (
              <div
                key={a.id}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  if (dragId !== a.id) move(dragId, i);
                }}
                className={`rounded-xl border bg-subtle ${dragId === a.id ? 'opacity-50 border-strong' : 'border-default'} ${isOpen ? 'lg:col-span-2' : ''}`}
              >
                <div className="flex items-center gap-1 p-1.5">
                  <span draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move'; setDragId(a.id); }} onDragEnd={() => setDragId('')} className="p-1 cursor-grab text-muted hover:text-primary" title={L('Kéo để sắp xếp', 'Drag to reorder')}>
                    <GripVertical className="w-3.5 h-3.5" />
                  </span>
                  <button onClick={() => setEditing(isOpen ? '' : a.id)} aria-expanded={isOpen} className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer py-1">
                    <Icon className="w-4 h-4 shrink-0 text-secondary" />
                    <span className="min-w-0 text-xs">
                      <span className="font-medium text-primary">{actionLabel(a, language)}</span>
                      <span className="text-muted"> {t.name[language]}</span>
                    </span>
                  </button>
                  <button className="icon-btn" disabled={i === 0} aria-label={L('Lên', 'Up')} onClick={() => move(a.id, i - 1)}><ArrowUp className="w-3 h-3" /></button>
                  <button className="icon-btn" disabled={i === draft.actions.length - 1} aria-label={L('Xuống', 'Down')} onClick={() => move(a.id, i + 1)}><ArrowDown className="w-3 h-3" /></button>
                  <button className="icon-btn" aria-label={L('Bỏ ô này', 'Remove')} onClick={() => setActions(draft.actions.filter((x) => x.id !== a.id))}><Trash2 className="w-3 h-3" /></button>
                </div>
                {isOpen && (
                  <div className="border-t border-default p-4 space-y-4 animate-fade-in">
                    <div>
                      <label className="field-label" htmlFor={`l_${a.id}`}>{L('Tên trên ô', 'Tile name')}</label>
                      <input id={`l_${a.id}`} className="field" maxLength={24} value={a.label || ''} placeholder={t.short?.[language] || t.name[language]} onChange={(e) => patchAction(a.id, { label: e.target.value || undefined })} />
                    </div>
                    {spec.fields.length > 0 && <ToolFields fields={spec.fields} values={values} onChange={(k, v) => patchAction(a.id, { values: { ...a.values, [k]: v } })} />}
                    {spec.accepts.length > 0 && <p className="text-[11px] text-muted">{L('Hiện khi kéo', 'Shown for')}: {spec.accepts.map((e) => e.toUpperCase()).join(', ')}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {!draft.actions.length && <p className="text-xs text-muted text-center py-6">{L('Chưa có ô nào. Bấm "Thêm ô" để chọn công cụ.', 'No actions yet. Press "Add" to choose a tool.')}</p>}
      </Panel>
    </div>
  );
};
