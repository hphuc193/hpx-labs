import React, { useMemo, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { makePassword, slugify, stripDiacritics } from '../lib/textTools';
import { Button } from './ui/Button';

const CopyButton: React.FC<{ text: string }> = ({ text }) => {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <Button
      size="sm"
      disabled={!text}
      icon={done ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      onClick={() => {
        navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? t('action.copied') : t('action.copy')}
    </Button>
  );
};

const SETS = { upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?' };
const AMBIGUOUS = /[O0Il1|]/g;

export const PasswordTool: React.FC = () => {
  const { language } = useI18n();
  const vi = language === 'vi';
  const [length, setLength] = useState(18);
  const [use, setUse] = useState({ upper: true, lower: true, digits: true, symbols: true });
  const [clear, setClear] = useState(true);
  const [seed, setSeed] = useState(0);
  const sets = (Object.keys(SETS) as (keyof typeof SETS)[]).filter((k) => use[k]).map((k) => (clear ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]));
  const list = useMemo(() => Array.from({ length: 5 }, () => makePassword(length, sets)), [length, sets.join(), seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const bits = Math.round(length * Math.log2(Math.max(1, sets.join('').length)));
  const level = bits < 50 ? 0 : bits < 80 ? 1 : 2;
  const names = { upper: vi ? 'Chữ hoa' : 'Uppercase', lower: vi ? 'Chữ thường' : 'Lowercase', digits: vi ? 'Chữ số' : 'Digits', symbols: vi ? 'Ký hiệu' : 'Symbols' };
  return (
    <div className="grid lg:grid-cols-2 gap-5 items-start">
      <div className="panel p-4 space-y-4">
        <div>
          <div className="flex justify-between">
            <label htmlFor="pw_len" className="field-label">{vi ? 'Độ dài' : 'Length'}</label>
            <span className="text-[11px] text-primary tabular-nums">{length}</span>
          </div>
          <input id="pw_len" type="range" min={6} max={64} value={length} onChange={(e) => setLength(Number(e.target.value))} className="slider-minimal" style={{ ['--fill' as any]: `${((length - 6) / 58) * 100}%` }} />
        </div>
        {(Object.keys(SETS) as (keyof typeof SETS)[]).map((k) => (
          <label key={k} className="flex justify-between items-center text-xs text-secondary cursor-pointer">
            {names[k]}
            <input type="checkbox" role="switch" className="switch" checked={use[k]} onChange={(e) => setUse({ ...use, [k]: e.target.checked })} />
          </label>
        ))}
        <label className="flex justify-between items-center text-xs text-secondary cursor-pointer">
          {vi ? 'Bỏ ký tự dễ nhầm (O, 0, I, l, 1)' : 'Skip look-alikes (O, 0, I, l, 1)'}
          <input type="checkbox" role="switch" className="switch" checked={clear} onChange={(e) => setClear(e.target.checked)} />
        </label>
      </div>
      <div className="panel p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-secondary">
            {[vi ? 'Yếu' : 'Weak', vi ? 'Khá' : 'Fair', vi ? 'Mạnh' : 'Strong'][level]}, {bits} bit
          </p>
          <Button size="sm" icon={<RefreshCw className="w-3 h-3" />} onClick={() => setSeed(seed + 1)}>
            {vi ? 'Tạo lại' : 'Regenerate'}
          </Button>
        </div>
        <div className="h-1.5 rounded-full bg-surface-active overflow-hidden">
          <div className="h-full" style={{ width: `${Math.min(100, (bits / 128) * 100)}%`, backgroundColor: ['var(--danger)', 'var(--warning)', 'var(--success)'][level] }} />
        </div>
        {list[0] ? (
          list.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <code className="field font-mono break-all selectable">{p}</code>
              <CopyButton text={p} />
            </div>
          ))
        ) : (
          <p className="text-xs text-muted">{vi ? 'Hãy bật ít nhất một loại ký tự.' : 'Turn on at least one character type.'}</p>
        )}
        <p className="text-[11px] text-muted">{vi ? 'Mật khẩu chỉ hiện ở đây, không được lưu lại.' : 'Passwords are shown here only and never stored.'}</p>
      </div>
    </div>
  );
};

export const TextTool: React.FC = () => {
  const { language } = useI18n();
  const vi = language === 'vi';
  const [text, setText] = useState('');
  const [undo, setUndo] = useState<string[]>([]);
  const apply = (fn: (s: string) => string) => {
    setUndo((u) => [...u.slice(-19), text]);
    setText(fn(text));
  };
  const lines = (fn: (l: string[]) => string[]) => (s: string) => fn(s.split(/\r?\n/)).join('\n');
  const locale = vi ? 'vi' : 'en';
  const ops: [string, string, (s: string) => string][] = [
    ['IN HOA', 'UPPERCASE', (s) => s.toLocaleUpperCase(locale)],
    ['chữ thường', 'lowercase', (s) => s.toLocaleLowerCase(locale)],
    ['Hoa Đầu Từ', 'Title Case', (s) => s.toLocaleLowerCase(locale).replace(/(^|[\s([{"'-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase(locale))],
    ['Hoa đầu câu', 'Sentence case', (s) => s.toLocaleLowerCase(locale).replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase(locale))],
    ['Bỏ dấu', 'Remove accents', stripDiacritics],
    ['Đường dẫn (slug)', 'URL slug', lines((l) => l.map(slugify))],
    ['Bỏ dòng trùng', 'Unique lines', lines((l) => [...new Set(l)])],
    ['Sắp xếp dòng', 'Sort lines', lines((l) => l.slice().sort((a, b) => a.localeCompare(b, locale, { numeric: true })))],
    ['Bỏ dòng trống', 'Remove blank lines', lines((l) => l.filter((x) => x.trim()))],
    ['Gọn khoảng trắng', 'Trim spaces', lines((l) => l.map((x) => x.replace(/[ \t\u00a0]+/g, ' ').trim()))],
    ['Nối thành một dòng', 'Join lines', (s) => s.split(/\s*\r?\n\s*/).filter(Boolean).join(' ')]
  ];
  const words = (text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).length;
  const stats = [
    [vi ? 'Từ' : 'Words', words],
    [vi ? 'Ký tự' : 'Characters', [...text].length],
    [vi ? 'Không tính cách' : 'Without spaces', [...text.replace(/\s/g, '')].length],
    [vi ? 'Dòng' : 'Lines', text ? text.split('\n').length : 0],
    [vi ? 'Phút đọc' : 'Minutes to read', Math.ceil(words / 220)]
  ];
  return (
    <div className="panel p-4 space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {ops.map(([a, b, fn]) => (
          <button key={b} disabled={!text} onClick={() => apply(fn)} className="chip disabled:opacity-40">
            {vi ? a : b}
          </button>
        ))}
      </div>
      <textarea rows={14} value={text} onChange={(e) => setText(e.target.value)} placeholder={vi ? 'Dán văn bản vào đây...' : 'Paste text here...'} aria-label={vi ? 'Văn bản' : 'Text'} className="field !text-[13px] leading-relaxed resize-y" />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted">
        {stats.map(([k, v]) => (
          <span key={k}>
            {k}: <strong className="text-primary font-medium tabular-nums">{v}</strong>
          </span>
        ))}
        <span className="ml-auto flex gap-1.5">
          <Button size="sm" variant="ghost" disabled={!undo.length} onClick={() => { setText(undo[undo.length - 1]); setUndo(undo.slice(0, -1)); }}>
            {vi ? 'Hoàn tác' : 'Undo'}
          </Button>
          <CopyButton text={text} />
        </span>
      </div>
    </div>
  );
};
