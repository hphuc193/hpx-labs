import React from 'react';
import { Crosshair, FolderOpen, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { api } from '../lib/api';
import { basename } from '../lib/format';
import { Field, Values, fromSeconds } from '../lib/toolSpecs';
import { FileBadge } from './FileBadge';

interface Props {
  fields: Field[];
  values: Values;
  onChange: (key: string, value: any) => void;
  /** Current position of the source player, for time fields */
  playhead?: number;
}

export const ToolFields: React.FC<Props> = ({ fields, values, onChange, playhead }) => {
  const { language } = useI18n();
  const vi = language === 'vi';
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
      {fields
        .filter((f) => !f.show || f.show(values))
        .map((f) => {
          const id = `f_${f.key}`;
          const v = values[f.key];
          const label = f.label[language];
          const hint = f.hint && <p className="text-[11px] text-muted mt-1.5 leading-relaxed">{f.hint[language]}</p>;
          if (f.type === 'check')
            return (
              <label key={f.key} htmlFor={id} className="col-span-2 flex items-center justify-between gap-3 text-xs text-secondary cursor-pointer hover:text-primary">
                <span>{label}</span>
                <input id={id} type="checkbox" role="switch" checked={!!v} onChange={(e) => onChange(f.key, e.target.checked)} className="switch" />
              </label>
            );
          if (f.type === 'range')
            return (
              <div key={f.key} className="col-span-2">
                <div className="flex items-baseline justify-between">
                  <label htmlFor={id} className="field-label">{label}</label>
                  <span className="flex items-baseline gap-1 text-[11px] text-muted">
                    <input
                      aria-label={label}
                      type="number"
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={v}
                      onChange={(e) => e.target.value !== '' && onChange(f.key, Math.max(f.min!, Math.min(f.max!, Number(e.target.value))))}
                      className="w-12 text-right bg-transparent text-primary font-medium outline-none border-b border-transparent hover:border-hover focus:border-strong tabular-nums no-spin"
                    />
                    {f.unit}
                  </span>
                </div>
                <input id={id} type="range" min={f.min} max={f.max} step={f.step} value={v} onChange={(e) => onChange(f.key, Number(e.target.value))} onDoubleClick={() => onChange(f.key, f.def)} title={vi ? 'Nhấp đúp để về mặc định' : 'Double-click to reset'} className="slider-minimal" style={{ ['--fill' as any]: `${((v - f.min!) / (f.max! - f.min!)) * 100}%` }} />
                {hint}
              </div>
            );
          if (f.type === 'segment')
            return (
              <div key={f.key} className="col-span-2">
                <span className="field-label">{label}</span>
                <div role="radiogroup" aria-label={label} className="segment">
                  {f.options!.map((o) => (
                    <button key={String(o.v)} type="button" role="radio" aria-checked={v === o.v} onClick={() => onChange(f.key, o.v)} className={v === o.v ? 'on' : ''}>
                      {o.label[language]}
                    </button>
                  ))}
                </div>
                {hint}
              </div>
            );
          if (f.type === 'file')
            return (
              <div key={f.key} className="col-span-2">
                <span className="field-label">{label}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="field flex items-center gap-2 text-left cursor-pointer min-w-0"
                    onClick={async () => {
                      const r = await api?.pickFiles({ title: label, properties: ['openFile'], filters: [{ name: label, extensions: f.exts || ['*'] }] });
                      if (r && !r.canceled && r.filePaths[0]) onChange(f.key, r.filePaths[0]);
                    }}
                  >
                    {v ? <FileBadge path={v} size={18} /> : <FolderOpen className="w-4 h-4 text-muted shrink-0" />}
                    <span className={`truncate ${v ? 'text-primary' : 'text-muted'}`}>{v ? basename(v) : vi ? 'Chọn tệp...' : 'Choose a file...'}</span>
                  </button>
                  {v && (
                    <button type="button" aria-label={vi ? 'Bỏ tệp' : 'Clear'} onClick={() => onChange(f.key, '')} className="icon-btn !w-8 !h-8">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {hint}
              </div>
            );
          if (f.type === 'color')
            return (
              <div key={f.key}>
                <label htmlFor={id} className="field-label">{label}</label>
                <div className="field flex items-center gap-2 !py-1">
                  <input id={id} type="color" value={v} onChange={(e) => onChange(f.key, e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0 shrink-0" />
                  <input aria-label={`${label} HEX`} value={v} maxLength={7} onChange={(e) => /^#[0-9a-f]{0,6}$/i.test(e.target.value) && onChange(f.key, e.target.value)} onBlur={() => !/^#[0-9a-f]{6}$/i.test(v) && onChange(f.key, f.def)} className="bg-transparent outline-none w-full text-xs text-primary uppercase" />
                </div>
              </div>
            );
          if (f.type === 'textarea')
            return (
              <div key={f.key} className="col-span-2">
                <label htmlFor={id} className="field-label">{label}</label>
                <textarea id={id} rows={4} value={v} placeholder={f.placeholder?.[language]} onChange={(e) => onChange(f.key, e.target.value)} className="field resize-y" />
                {hint}
              </div>
            );
          if (f.type === 'select') {
            const wide = f.options!.some((o) => o.label[language].length > 20);
            return (
              <div key={f.key} className={wide ? 'col-span-2' : ''}>
                <label htmlFor={id} className="field-label">{label}</label>
                <select id={id} value={String(v)} onChange={(e) => onChange(f.key, f.options!.find((o) => String(o.v) === e.target.value)!.v)} className="field">
                  {f.options!.map((o) => (
                    <option key={String(o.v)} value={String(o.v)}>
                      {o.label[language]}
                    </option>
                  ))}
                </select>
                {hint}
              </div>
            );
          }
          if (f.type === 'time')
            return (
              <div key={f.key}>
                <label htmlFor={id} className="field-label">{label}</label>
                <div className="flex gap-1.5">
                  <input id={id} value={v} onChange={(e) => onChange(f.key, e.target.value)} placeholder="0:00" className="field tabular-nums" />
                  <button type="button" disabled={playhead === undefined} title={vi ? 'Lấy vị trí đang phát' : 'Use the player position'} aria-label={vi ? 'Lấy vị trí đang phát' : 'Use the player position'} onClick={() => onChange(f.key, fromSeconds(playhead || 0))} className="icon-btn !w-8 !h-8">
                    <Crosshair className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          return (
            <div key={f.key} className={f.type === 'number' ? '' : 'col-span-2'}>
              <label htmlFor={id} className="field-label">{label}</label>
              <input
                id={id}
                type={f.type}
                autoComplete={f.type === 'password' ? 'new-password' : 'off'}
                min={f.min}
                max={f.max}
                value={v}
                placeholder={f.placeholder?.[language]}
                onChange={(e) => onChange(f.key, f.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
                onBlur={() => f.type === 'number' && onChange(f.key, v === '' ? f.def : Math.max(f.min ?? -Infinity, Math.min(f.max ?? Infinity, Number(v))))}
                className="field"
              />
              {hint}
            </div>
          );
        })}
    </div>
  );
};
