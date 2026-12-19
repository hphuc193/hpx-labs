import React, { useState } from 'react';
import {
  FileText,
  Layers,
  Scissors,
  Image as ImageIcon,
  Minimize2,
  Lock,
  Unlock,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Trash2
} from 'lucide-react';
import { Tabs, TabItem } from '../components/ui/Tabs';
import { Button } from '../components/ui/Button';
import { FileDropZone } from '../components/FileDropZone';
import { OutputConfig, OutputSettings } from '../components/OutputConfig';
import { ResultCard } from '../components/ResultCard';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';

export const PdfToolsScreen: React.FC = () => {
  const { t } = useI18n();
  const { settings: globalSettings } = useSettings();

  const [activeTab, setActiveTab] = useState<string>('merge');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const selectedFile = selectedFiles[0] || '';

  // Output config
  const [outputSettings, setOutputSettings] = useState<OutputSettings>({
    mode: 'source',
    customDir: '',
    suffix: '_document',
    prefix: '',
    autoOpen: true
  });

  const [pageRanges, setPageRanges] = useState<string>('1-3, 5');
  const [password, setPassword] = useState<string>('');
  const [dpi, setDpi] = useState<number>(150);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  const tabs: TabItem[] = [
    { id: 'merge', label: t('pdf.tab_merge') },
    { id: 'split', label: t('pdf.tab_split') },
    { id: 'img_to_pdf', label: t('pdf.tab_img_to_pdf') },
    { id: 'pdf_to_img', label: t('pdf.tab_pdf_to_img') },
    { id: 'compress', label: t('pdf.tab_compress') },
    { id: 'password', label: t('pdf.tab_password') },
    { id: 'extract_text', label: t('pdf.tab_extract_text') }
  ];

  // Helper to compute resolved target output filepath
  const computeOutputPath = (ext: string): string => {
    let dir = globalSettings.defaultOutputDir || '.';
    const firstFile = selectedFiles[0];
    if (outputSettings.mode === 'source' && firstFile) {
      dir = firstFile.substring(0, Math.max(firstFile.lastIndexOf('\\'), firstFile.lastIndexOf('/')));
    } else if (outputSettings.mode === 'custom' && outputSettings.customDir) {
      dir = outputSettings.customDir;
    }

    const filenameWithoutExt = firstFile
      ? firstFile.split('\\').pop()?.split('/').pop()?.replace(/\.[^/.]+$/, '') || 'document'
      : 'document';

    const pfx = outputSettings.prefix || '';
    const sfx = outputSettings.suffix || '';
    return `${dir}\\${pfx}${filenameWithoutExt}${sfx}.${ext.replace(/^\./, '')}`;
  };

  // Move file in merge queue
  const moveFile = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= selectedFiles.length) return;
    const copy = [...selectedFiles];
    const temp = copy[index];
    copy[index] = copy[newIndex];
    copy[newIndex] = temp;
    setSelectedFiles(copy);
  };

  const handleExecute = async () => {
    if (['merge', 'img_to_pdf'].includes(activeTab) && selectedFiles.length === 0) {
      setError('Vui lòng chọn các tệp tin.');
      return;
    }
    if (!['merge', 'img_to_pdf'].includes(activeTab) && !selectedFile) {
      setError('Vui lòng chọn tệp PDF.');
      return;
    }

    setIsProcessing(true);
    setError('');
    setResult(null);

    const startTime = Date.now();

    try {
      let action = '';
      let params: any = {};

      if (activeTab === 'merge') {
        if (selectedFiles.length < 2) throw new Error('Cần chọn ít nhất 2 tệp PDF để ghép.');
        action = 'pdf:merge';
        params = {
          file_list: selectedFiles,
          output_path: computeOutputPath('pdf')
        };
      } else if (activeTab === 'split') {
        action = 'pdf:split';
        let dir = globalSettings.defaultOutputDir;
        if (outputSettings.mode === 'source') {
          dir = selectedFile.substring(0, Math.max(selectedFile.lastIndexOf('\\'), selectedFile.lastIndexOf('/')));
        } else if (outputSettings.mode === 'custom' && outputSettings.customDir) {
          dir = outputSettings.customDir;
        }
        params = {
          input_path: selectedFile,
          output_dir: `${dir}\\split_output`,
          page_ranges: pageRanges || undefined
        };
      } else if (activeTab === 'img_to_pdf') {
        action = 'pdf:images_to_pdf';
        params = {
          image_paths: selectedFiles,
          output_path: computeOutputPath('pdf')
        };
      } else if (activeTab === 'pdf_to_img') {
        action = 'pdf:pdf_to_images';
        let dir = globalSettings.defaultOutputDir;
        if (outputSettings.mode === 'source') {
          dir = selectedFile.substring(0, Math.max(selectedFile.lastIndexOf('\\'), selectedFile.lastIndexOf('/')));
        } else if (outputSettings.mode === 'custom' && outputSettings.customDir) {
          dir = outputSettings.customDir;
        }
        params = {
          input_path: selectedFile,
          output_dir: `${dir}\\pdf_images`,
          dpi,
          format: 'PNG'
        };
      } else if (activeTab === 'compress') {
        action = 'pdf:compress';
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath('pdf')
        };
      } else if (activeTab === 'password') {
        if (!password) throw new Error('Vui lòng nhập mật khẩu bảo vệ.');
        action = 'pdf:protect';
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath('pdf'),
          password
        };
      } else if (activeTab === 'extract_text') {
        action = 'pdf:extract_text';
        params = {
          input_path: selectedFile,
          output_path: computeOutputPath('txt')
        };
      }

      const res = await (window as any).api.executeTask({ action, params });
      const durationMs = Date.now() - startTime;

      if (res.success) {
        setResult({ ...res.data, durationMs });
        if (outputSettings.autoOpen && res.data?.output_path) {
          (window as any).api.revealFile(res.data.output_path);
        }
      } else {
        setError(res.error || 'Có lỗi xảy ra.');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary" />
          <span>{t('pdf.title')}</span>
        </h1>
        <p className="text-xs text-muted mt-0.5">
          {t('pdf.subtitle')}
        </p>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* File Dropzone */}
      <FileDropZone
        files={selectedFiles}
        onFilesChange={setSelectedFiles}
        multiple={['merge', 'img_to_pdf'].includes(activeTab)}
        acceptLabel={activeTab === 'img_to_pdf' ? 'PNG, JPG, WebP, JPEG' : 'PDF Document (*.pdf)'}
        filters={activeTab === 'img_to_pdf'
          ? [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
          : [{ name: 'PDF Documents', extensions: ['pdf'] }]}
      />

      {/* Merge Reorder Queue */}
      {activeTab === 'merge' && selectedFiles.length > 1 && (
        <div className="p-4 bg-surface rounded-xl border border-default space-y-2">
          <p className="text-xs text-muted font-medium">{t('pdf.merge_queue_desc')}</p>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {selectedFiles.map((fp, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-subtle border border-default text-xs">
                <span className="font-mono text-primary truncate max-w-[70%]">{i + 1}. {fp.split('\\').pop()}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    disabled={i === 0}
                    onClick={() => moveFile(i, 'up')}
                    className="p-1 rounded text-muted hover:text-primary disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={i === selectedFiles.length - 1}
                    onClick={() => moveFile(i, 'down')}
                    className="p-1 rounded text-muted hover:text-primary disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Options Panel */}
      <div className="p-5 rounded-xl bg-surface border border-default space-y-4">
        {activeTab === 'split' && (
          <div>
            <label className="block text-[11px] text-muted mb-1">{t('pdf.split_ranges_label')}</label>
            <input
              type="text"
              value={pageRanges}
              onChange={(e) => setPageRanges(e.target.value)}
              placeholder="VD: 1-3, 5, 7-10 (Để trống sẽ tách từng trang)"
              className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary font-mono outline-none"
            />
          </div>
        )}

        {activeTab === 'password' && (
          <div>
            <label className="block text-[11px] text-muted mb-1">{t('pdf.password_label')}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu mã hóa..."
              className="w-full bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
            />
          </div>
        )}

        {activeTab === 'pdf_to_img' && (
          <div>
            <label className="block text-[11px] text-muted mb-1">Độ phân giải DPI:</label>
            <select
              value={dpi}
              onChange={(e) => setDpi(Number(e.target.value))}
              className="bg-subtle border border-default rounded-lg px-3 py-1.5 text-xs text-primary outline-none"
            >
              <option value="150">150 DPI (Tiêu chuẩn)</option>
              <option value="200">200 DPI (Sắc nét)</option>
              <option value="300">300 DPI (Bản in cao cấp)</option>
            </select>
          </div>
        )}

        {/* Output Settings */}
        <OutputConfig
          settings={outputSettings}
          onChange={setOutputSettings}
          defaultSuffix="_pdf"
          sampleSourceFile={selectedFile}
        />

        {/* Execute Button */}
        <div className="pt-1">
          <Button
            variant="primary"
            size="lg"
            loading={isProcessing}
            disabled={isProcessing || selectedFiles.length === 0}
            onClick={handleExecute}
            icon={<ArrowRight className="w-4 h-4" />}
          >
            {isProcessing ? t('action.processing') : t('action.execute')}
          </Button>
        </div>

        {/* Results */}
        {result && (
          <ResultCard
            success={true}
            outputPath={result.output_path || (result.output_files ? result.output_files[0] : undefined)}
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
    </div>
  );
};
