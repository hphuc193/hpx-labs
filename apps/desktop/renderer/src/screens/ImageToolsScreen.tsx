import React, { useEffect, useState } from 'react';
import { Check, Copy, Image as ImageIcon } from 'lucide-react';
import { FileDropZone } from '../components/FileDropZone';
import { InteractiveEyedropper } from '../components/InteractiveEyedropper';
import { ResultCard } from '../components/ResultCard';
import { ToolCtx, ToolScreen } from '../components/ToolScreen';
import { Button } from '../components/ui/Button';
import { useI18n } from '../contexts/I18nContext';
import { api } from '../lib/api';
import { extname, formatBytes } from '../lib/format';
import { EXT } from '../lib/toolSpecs';

const FILTER = [{ name: 'Images', extensions: EXT.img }];
const firstImage = (files: string[]) => files.find((f) => EXT.img.includes(extname(f))) || '';

const Eyedropper: React.FC<ToolCtx> = ({ files, setFiles }) => {
  const file = firstImage(files);
  const [palette, setPalette] = useState<{ hex: string; rgb: number[] }[]>([]);
  useEffect(() => {
    setPalette([]);
    if (!file) return;
    let alive = true;
    api?.executeTask({ action: 'image:palette', params: { input_path: file, num_colors: 8 }, silent: true }).then((r) => alive && r.success && Array.isArray(r.data) && setPalette(r.data));
    return () => {
      alive = false;
    };
  }, [file]);
  return (
    <div className="space-y-4">
      <FileDropZone files={file ? [file] : []} onFilesChange={setFiles} filters={FILTER} subtitle="PNG, JPG, WEBP, BMP, TIFF" />
      {file && <InteractiveEyedropper imagePath={file} dominantPalette={palette} />}
    </div>
  );
};

/** Location and device details found in a photo, before stripping them. */
const ExifTable: React.FC<{ file: string }> = ({ file }) => {
  const { language } = useI18n();
  const vi = language === 'vi';
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    setData(null);
    let alive = true;
    api?.executeTask({ action: 'image:get_exif', params: { input_path: file }, silent: true }).then((r) => alive && setData(r.success ? r.data : { error: r.error }));
    return () => {
      alive = false;
    };
  }, [file]);
  if (!data) return <div className="h-24 rounded-xl skeleton" />;
  const rows = [...Object.entries(data.gps || {}).map(([k, v]) => [`GPS ${k}`, v]), ...Object.entries(data.exif || {})] as [string, any][];
  const hasGps = Object.keys(data.gps || {}).length > 0;
  return (
    <section className="panel overflow-hidden">
      <p className={`px-4 py-3 text-xs ${hasGps ? 'text-[var(--warning)]' : 'text-secondary'}`}>
        {data.error ||
          (hasGps
            ? vi ? 'Ảnh này có lưu tọa độ nơi chụp.' : 'This photo stores the place it was taken.'
            : rows.length
            ? vi ? `Tìm thấy ${rows.length} thông tin ẩn.` : `${rows.length} hidden details found.`
            : vi ? 'Ảnh không chứa thông tin ẩn.' : 'No hidden details in this image.')}
      </p>
      {rows.length > 0 && (
        <div className="max-h-52 overflow-y-auto border-t border-default divide-y divide-subtle text-[11px] selectable">
          {rows.map(([k, v]) => (
            <div key={k} className="px-4 py-1.5 flex justify-between gap-4">
              <span className="text-muted shrink-0">{k}</span>
              <span className="text-primary text-right break-all">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

const Base64Tool: React.FC<ToolCtx> = ({ files, setFiles }) => {
  const { language, t } = useI18n();
  const vi = language === 'vi';
  const file = firstImage(files);
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [url, setUrl] = useState('');
  const [format, setFormat] = useState<'url' | 'html' | 'css'>('url');
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl('');
    setError('');
    if (!file) return;
    let alive = true;
    api?.executeTask({ action: 'image:to_base64', params: { input_path: file }, silent: true }).then((r) => {
      if (!alive) return;
      if (r.success) setUrl(r.data.data_url);
      else setError(r.error || 'Error');
    });
    return () => {
      alive = false;
    };
  }, [file]);

  const code = format === 'html' ? `<img src="${url}" alt="">` : format === 'css' ? `background-image: url("${url}");` : url;
  const cleaned = input.replace(/\s/g, '');
  const src = cleaned.startsWith('data:') ? cleaned : cleaned ? `data:image/png;base64,${cleaned}` : '';

  const save = async () => {
    setError('');
    setSaved('');
    const ext = (/^data:image\/([a-z0-9]+)/i.exec(cleaned)?.[1] || 'png').replace('jpeg', 'jpg');
    const r = await api?.saveDialog({ defaultPath: `image.${ext}`, filters: [{ name: 'Image', extensions: [ext] }] });
    if (!r || r.canceled || !r.filePath) return;
    const res = await api!.executeTask({ action: 'image:from_base64', params: { base64_data: cleaned, output_path: r.filePath } });
    if (res.success) setSaved(res.data?.output_path || r.filePath);
    else setError(res.error || 'Error');
  };

  return (
    <div className="space-y-4">
      <div className="segment max-w-sm">
        {(['encode', 'decode'] as const).map((m) => (
          <button key={m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setError(''); }}>
            {m === 'encode' ? (vi ? 'Ảnh thành Base64' : 'Image to Base64') : vi ? 'Base64 thành ảnh' : 'Base64 to image'}
          </button>
        ))}
      </div>
      {mode === 'encode' ? (
        <>
          <FileDropZone files={file ? [file] : []} onFilesChange={setFiles} filters={FILTER} subtitle="PNG, JPG, WEBP, GIF, ICO" />
          {url && (
            <div className="panel p-4 grid md:grid-cols-[180px_minmax(0,1fr)] gap-4">
              <img src={url} alt="" className="max-h-44 m-auto rounded bg-canvas-checker" />
              <div className="space-y-3 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="segment">
                    {(['url', 'html', 'css'] as const).map((f) => (
                      <button key={f} className={format === f ? 'on' : ''} onClick={() => setFormat(f)}>
                        {f === 'url' ? 'Data URL' : f.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <Button
                    variant="primary"
                    icon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    onClick={() => {
                      navigator.clipboard.writeText(code);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                  >
                    {copied ? t('action.copied') : t('action.copy')}
                  </Button>
                </div>
                <textarea readOnly rows={5} value={code.length > 6000 ? code.slice(0, 6000) + '...' : code} className="field font-mono" aria-label="Base64" />
                <p className="text-[11px] text-muted">
                  {vi ? 'Độ dài' : 'Length'}: {formatBytes(code.length)}
                  {code.length > 100_000 && (vi ? '. Ảnh lớn nên để thành tệp riêng, nhúng vào trang sẽ làm trang chậm.' : '. Large images load faster as separate files.')}
                </p>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="panel p-4 space-y-3">
          <textarea rows={6} value={input} onChange={(e) => setInput(e.target.value)} placeholder="data:image/png;base64,..." className="field font-mono" aria-label="Base64" />
          {src && <img src={src} alt="" onError={() => setError(vi ? 'Chuỗi này không phải ảnh hợp lệ.' : 'This is not a valid image.')} onLoad={() => setError('')} className="max-h-56 rounded bg-canvas-checker" />}
          <Button variant="primary" disabled={!src || !!error} onClick={save}>
            {vi ? 'Lưu thành tệp ảnh' : 'Save as image file'}
          </Button>
          {saved && <ResultCard success outputPath={saved} />}
        </div>
      )}
      {error && <ResultCard success={false} error={error} />}
    </div>
  );
};

export const ImageToolsScreen: React.FC = () => {
  const { t } = useI18n();
  return (
    <ToolScreen
      screen="image"
      title={t('image.title')}
      subtitle={t('image.subtitle')}
      icon={ImageIcon}
      custom={{ eyedropper: (c) => <Eyedropper {...c} />, base64: (c) => <Base64Tool {...c} /> }}
      extras={{ exif: ({ file }) => <ExifTable file={file} /> }}
    />
  );
};
