import React, { useState, useEffect } from 'react';
import {
  Image as ImageIcon,
  Sliders,
  Crop,
  Layers,
  Sparkles,
  Pipette,
  ShieldCheck,
  FileCode,
  ArrowRight,
  Eye,
  Info,
  Trash2
} from 'lucide-react';
import { Tabs, TabItem } from '../components/ui/Tabs';
import { Button } from '../components/ui/Button';
import { FileDropZone } from '../components/FileDropZone';
import { OutputConfig, OutputSettings } from '../components/OutputConfig';
import { ResultCard } from '../components/ResultCard';
import { InteractiveEyedropper } from '../components/InteractiveEyedropper';
import { useNavIntent } from '../contexts/AppStateContext';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';

export const ImageToolsScreen: React.FC = () => {
  const { t } = useI18n();
  const { settings: globalSettings } = useSettings();

  const [activeTab, setActiveTab] = useState<string>('convert');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);

  useNavIntent('image', (intent) => {
    if (intent.tab) setActiveTab(intent.tab as any);
    if (intent.files?.length) setSelectedFiles(intent.files);
  });
  const selectedFile = selectedFiles[0] || '';

  // Output config state
  const [outputSettings, setOutputSettings] = useState<OutputSettings>({
    mode: 'source',
    customDir: '',
    suffix: '_processed',
    prefix: '',
    autoOpen: true
  });

  // Processing & result states
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  // Tool Specific Options
  const [targetFormat, setTargetFormat] = useState<string>('WEBP');
  const [quality, setQuality] = useState<number>(85);

  // Resize & Edit states
  const [resizeWidth, setResizeWidth] = useState<number>(800);
  const [resizeHeight, setResizeHeight] = useState<number>(600);
  const [preserveAspect, setPreserveAspect] = useState<boolean>(true);
  const [rotateAngle, setRotateAngle] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [watermarkText, setWatermarkText] = useState<string>('');

  // Rembg states
  const [rembgBgColor, setRembgBgColor] = useState<string>('#FFFFFF');
  const [useCustomBg, setUseCustomBg] = useState<boolean>(false);

  // Dominant palette for Eyedropper
  const [dominantPalette, setDominantPalette] = useState<{ hex: string; rgb: number[] }[]>([]);

  // EXIF state
  const [exifData, setExifData] = useState<any>(null);
  const [loadingExif, setLoadingExif] = useState<boolean>(false);

  // Base64 states
  const [base64Output, setBase64Output] = useState<string>('');
  const [base64Input, setBase64Input] = useState<string>('');

  const tabs: TabItem[] = [
    { id: 'convert', label: t('image.tab_convert') },
    { id: 'compress', label: t('image.tab_compress') },
    { id: 'resize', label: t('image.tab_resize') },
    { id: 'edit', label: t('image.tab_edit') },
    { id: 'rembg', label: t('image.tab_rembg'), badge: 'AI' },
    { id: 'eyedropper', label: t('image.tab_eyedropper') },
    { id: 'exif', label: t('image.tab_exif') },
    { id: 'base64', label: t('image.tab_base64') }
  ];

  // Auto load image palette / info on selection
  useEffect(() => {
    if (selectedFile) {
      setResult(null);
      setError('');
      // Query image info / palette
      (async () => {
        try {
          const palRes = await (window as any).api.executeTask({
            action: 'image:palette',
            params: { input_path: selectedFile, num_colors: 6 }
          });
          if (palRes.success && Array.isArray(palRes.data)) {
            setDominantPalette(palRes.data);
          }
        } catch (e) {}
      })();
    }
  }, [selectedFile]);

  // Load EXIF if EXIF tab selected
  useEffect(() => {
    if (activeTab === 'exif' && selectedFile) {
      setLoadingExif(true);
      (async () => {
        try {
          const res = await (window as any).api.executeTask({
            action: 'image:get_exif',
            params: { input_path: selectedFile }
          });
          if (res.success) {
            setExifData(res.data);
          }
        } catch (e) {
        } finally {
          setLoadingExif(false);
        }
      })();
    }
  }, [activeTab, selectedFile]);

  // Helper to compute resolved target output filepath
  const computeOutputPath = (ext: string): string => {
    let dir = globalSettings.defaultOutputDir || '.';
    if (outputSettings.mode === 'source' && selectedFile) {
      dir = selectedFile.substring(0, Math.max(selectedFile.lastIndexOf('\\'), selectedFile.lastIndexOf('/')));
    } else if (outputSettings.mode === 'custom' && outputSettings.customDir) {
      dir = outputSettings.customDir;
    }

    const filenameWithoutExt = selectedFile
      ? selectedFile.split('\\').pop()?.split('/').pop()?.replace(/\.[^/.]+$/, '') || 'image'
      : 'image';

    const pfx = outputSettings.prefix || '';
    const sfx = outputSettings.suffix || '';
    return `${dir}\\${pfx}${filenameWithoutExt}${sfx}.${ext.replace(/^\./, '')}`;
  };

  const handleExecute = async () => {
    if (!selectedFile && activeTab !== 'base64') {
      setError('Vui lòng chọn tệp hình ảnh trước.');
      return;
    }

    setIsProcessing(true);
    setError('');
    setResult(null);

    const startTime = Date.now();

    try {
      let action = '';
      let params: any = {};
      const originalExt = selectedFile.split('.').pop() || 'png';

      if (activeTab === 'convert') {
        action = 'image:convert';
        const outExt = targetFormat.toLowerCase() === 'jpeg' ? 'jpg' : targetFormat.toLowerCase();
        const outPath = computeOutputPath(outExt);
        params = {
          input_path: selectedFile,
          output_path: outPath,
          format: targetFormat,
          quality
        };
      } else if (activeTab === 'compress') {
        action = 'image:compress';
        const outPath = computeOutputPath(originalExt);
        params = {
          input_path: selectedFile,
          output_path: outPath,
          quality
        };
      } else if (activeTab === 'resize' || activeTab === 'edit') {
        action = 'image:edit';
        const outPath = computeOutputPath(originalExt);
        params = {
          input_path: selectedFile,
          output_path: outPath,
          options: {
            rotate: rotateAngle,
            flip_horizontal: flipH,
            flip_vertical: flipV,
            resize: activeTab === 'resize' ? {
              mode: 'pixels',
              width: resizeWidth,
              height: resizeHeight,
              preserve_aspect: preserveAspect
            } : undefined,
            watermark_text: watermarkText || undefined
          }
        };
      } else if (activeTab === 'rembg') {
        action = 'image:remove_bg';
        const outPath = computeOutputPath('png');
        params = {
          input_path: selectedFile,
          output_path: outPath,
          bg_color: useCustomBg ? rembgBgColor : undefined
        };
      } else if (activeTab === 'exif') {
        action = 'image:remove_meta';
        const outPath = computeOutputPath(originalExt);
        params = {
          input_path: selectedFile,
          output_path: outPath
        };
      } else if (activeTab === 'base64') {
        if (selectedFile) {
          action = 'image:to_base64';
          params = { input_path: selectedFile };
        } else if (base64Input) {
          action = 'image:from_base64';
          params = {
            base64_data: base64Input,
            output_path: computeOutputPath('png')
          };
        }
      }

      const res = await (window as any).api.executeTask({ action, params });
      const durationMs = Date.now() - startTime;

      if (res.success) {
        setResult({ ...res.data, durationMs });
        if (activeTab === 'base64' && res.data?.data_url) {
          setBase64Output(res.data.data_url);
        }
        if (activeTab === 'exif' && res.data?.output_path) {
          setExifData({ exif: {}, gps: {}, has_exif: false, total_tags: 0 });
        }
        // Auto open folder if requested
        if (outputSettings.autoOpen && res.data?.output_path) {
          (window as any).api.revealFile(res.data.output_path);
        }
      } else {
        setError(res.error || 'Thao tác không thành công.');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-primary" />
          <span>{t('image.title')}</span>
        </h1>
        <p className="text-xs text-muted mt-0.5">
          {t('image.subtitle')}
        </p>
      </div>

      {/* Tabs */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* File Dropzone */}
      {activeTab !== 'base64' && (
        <FileDropZone
          files={selectedFiles}
          onFilesChange={setSelectedFiles}
          acceptLabel="PNG, JPG, WebP, BMP, TIFF, ICO"
          filters={[{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'ico'] }]}
        />
      )}

      {/* Interactive Eyedropper Fullscreen Viewport Tab */}
      {activeTab === 'eyedropper' && (
        <div className="space-y-4">
          {selectedFile ? (
            <InteractiveEyedropper
              imagePath={selectedFile}
              dominantPalette={dominantPalette}
            />
          ) : (
            <p className="p-8 text-center text-xs text-muted border border-dashed border-default rounded-xl bg-subtle">
              Vui lòng chọn một tệp hình ảnh phía trên để bắt đầu soi pixel và trích xuất bảng màu.
            </p>
          )}
        </div>
      )}

      {/* Other Tabs Option Panels */}
      {activeTab !== 'eyedropper' && (
        <div className="p-5 rounded-xl bg-surface border border-default space-y-5">
          {/* Format Converter Tab */}
          {activeTab === 'convert' && (
            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-primary">{t('image.tab_convert')}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-muted mb-1">{t('image.format_label')}</label>
                  <select
                    value={targetFormat}
                    onChange={(e) => setTargetFormat(e.target.value)}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
                  >
                    <option value="WEBP">WebP (Tối ưu web hiện đại)</option>
                    <option value="PNG">PNG (Giữ kênh Alpha trong suốt)</option>
                    <option value="JPG">JPG / JPEG (Phổ biến)</option>
                    <option value="ICO">ICO (Favicon icon)</option>
                    <option value="BMP">BMP (Bitmap)</option>
                    <option value="TIFF">TIFF (Chất lượng in ấn)</option>
                  </select>
                </div>

                {['JPG', 'WEBP'].includes(targetFormat) && (
                  <div>
                    <div className="flex justify-between text-[11px] text-muted mb-1">
                      <span>{t('image.quality_label')}</span>
                      <span className="font-mono font-bold text-primary">{quality}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="w-full accent-primary cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Compress Tab */}
          {activeTab === 'compress' && (
            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-primary">{t('image.tab_compress')}</h3>
              <div>
                <div className="flex justify-between text-[11px] text-muted mb-1">
                  <span>{t('image.quality_label')}</span>
                  <span className="font-mono font-bold text-primary">{quality}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="95"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
                <p className="text-[11px] text-muted mt-2">
                  Mức khuyến nghị 75% - 85% giúp giảm dung lượng tối đa mà mắt thường không nhận biết được sự khác biệt.
                </p>
              </div>
            </div>
          )}

          {/* Resize & Crop Tab */}
          {activeTab === 'resize' && (
            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-primary">{t('image.tab_resize')}</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-muted mb-1">{t('image.width_label')}</label>
                  <input
                    type="number"
                    value={resizeWidth}
                    onChange={(e) => setResizeWidth(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-muted mb-1">{t('image.height_label')}</label>
                  <input
                    type="number"
                    value={resizeHeight}
                    onChange={(e) => setResizeHeight(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary font-mono outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="lock_aspect"
                  checked={preserveAspect}
                  onChange={(e) => setPreserveAspect(e.target.checked)}
                  className="accent-primary cursor-pointer"
                />
                <label htmlFor="lock_aspect" className="text-xs text-secondary cursor-pointer">
                  {t('image.preserve_aspect')}
                </label>
              </div>
            </div>
          )}

          {/* Filters & Watermark Tab */}
          {activeTab === 'edit' && (
            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-primary">{t('image.tab_edit')}</h3>
              <div className="flex flex-wrap gap-4">
                <div>
                  <label className="block text-[11px] text-muted mb-1">{t('image.rotate_label')}</label>
                  <select
                    value={rotateAngle}
                    onChange={(e) => setRotateAngle(Number(e.target.value))}
                    className="bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
                  >
                    <option value="0">0°</option>
                    <option value="90">90°</option>
                    <option value="180">180°</option>
                    <option value="270">270°</option>
                  </select>
                </div>

                <div className="flex items-center gap-4 pt-4">
                  <label className="flex items-center gap-1.5 text-xs text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={flipH}
                      onChange={(e) => setFlipH(e.target.checked)}
                      className="accent-primary"
                    />
                    <span>{t('image.flip_h')}</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={flipV}
                      onChange={(e) => setFlipV(e.target.checked)}
                      className="accent-primary"
                    />
                    <span>{t('image.flip_v')}</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-muted mb-1">{t('image.watermark_label')}</label>
                <input
                  type="text"
                  placeholder="Ví dụ: © HPhuc Toolkit"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
                />
              </div>
            </div>
          )}

          {/* Rembg AI Tab */}
          {activeTab === 'rembg' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-semibold text-primary">{t('image.tab_rembg')}</h3>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                Tự động tách nền vật thể hoặc chân dung người không cần phông xanh bằng mô hình U2-Net ONNX cục bộ.
              </p>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCustomBg}
                    onChange={(e) => setUseCustomBg(e.target.checked)}
                    className="accent-primary"
                  />
                  <span>Thay nền bằng màu đơn sắc (Mặc định: Trong suốt PNG)</span>
                </label>

                {useCustomBg && (
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={rembgBgColor}
                      onChange={(e) => setRembgBgColor(e.target.value)}
                      className="w-8 h-8 rounded border border-default bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-xs text-primary">{rembgBgColor}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* EXIF Inspector & Stripper Tab */}
          {activeTab === 'exif' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary" />
                  <h3 className="text-xs font-semibold text-primary">{t('image.tab_exif')}</h3>
                </div>
                {exifData && (
                  <span className="text-[11px] text-muted">
                    {exifData.total_tags} thẻ metadata được phát hiện
                  </span>
                )}
              </div>

              {loadingExif ? (
                <div className="p-4 text-center text-xs text-muted">Đang quét siêu dữ liệu EXIF...</div>
              ) : exifData && exifData.has_exif ? (
                <div className="space-y-3">
                  <div className="max-h-48 overflow-y-auto border border-default rounded-lg bg-subtle divide-y divide-subtle">
                    {Object.entries(exifData.exif).map(([k, v]: any, idx) => (
                      <div key={idx} className="p-2 px-3 flex justify-between text-xs font-mono">
                        <span className="text-muted">{k}</span>
                        <span className="text-primary truncate max-w-[60%]">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted">
                    Nhấn "Thực thi" bên dưới để tạo bản sao hình ảnh sạch hoàn toàn không chứa bất kỳ siêu dữ liệu nào.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-subtle border border-default text-xs text-muted text-center">
                  {selectedFile ? 'Hình ảnh này không chứa siêu dữ liệu EXIF hoặc đã được làm sạch.' : 'Vui lòng chọn ảnh để soi EXIF.'}
                </div>
              )}
            </div>
          )}

          {/* Base64 Tab */}
          {activeTab === 'base64' && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-primary">{t('image.tab_base64')}</h3>
              {base64Output && (
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[11px] text-muted">
                    <span>Base64 Data URL:</span>
                    <button
                      onClick={() => navigator.clipboard.writeText(base64Output)}
                      className="text-primary hover:underline"
                    >
                      {t('action.copy')}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={4}
                    value={base64Output}
                    className="w-full bg-subtle border border-default rounded-lg p-2.5 text-[11px] font-mono text-secondary outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Output Destination Settings */}
          {activeTab !== 'base64' && (
            <OutputConfig
              settings={outputSettings}
              onChange={setOutputSettings}
              defaultSuffix="_processed"
              sampleSourceFile={selectedFile}
            />
          )}

          {/* Action Trigger Button */}
          <div className="pt-2 flex items-center justify-between">
            <Button
              variant="primary"
              size="lg"
              loading={isProcessing}
              disabled={isProcessing || (!selectedFile && activeTab !== 'base64')}
              onClick={handleExecute}
              icon={<ArrowRight className="w-4 h-4" />}
            >
              {isProcessing ? t('action.processing') : t('action.execute')}
            </Button>
          </div>

          {/* Result Card or Error */}
          {result && (
            <ResultCard
              success={true}
              outputPath={result.output_path}
              inputSize={result.input_size}
              outputSize={result.output_size}
              reductionPercent={result.reduction_percent}
              durationMs={result.durationMs}
            />
          )}

          {error && (
            <ResultCard
              success={false}
              error={error}
            />
          )}
        </div>
      )}
    </div>
  );
};
