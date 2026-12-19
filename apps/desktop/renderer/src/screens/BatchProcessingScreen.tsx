import React, { useState } from 'react';
import {
  Zap,
  CheckCircle2,
  AlertCircle,
  Play,
  RotateCcw,
  XCircle,
  ArrowRight,
  Layers
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { FileDropZone } from '../components/FileDropZone';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ResultCard } from '../components/ResultCard';

export const BatchProcessingScreen: React.FC = () => {
  const { t } = useI18n();
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [selectedTool, setSelectedTool] = useState<string>('image_webp');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [processedCount, setProcessedCount] = useState<number>(0);
  const [fileStatuses, setFileStatuses] = useState<{ path: string; status: 'pending' | 'success' | 'failed'; error?: string }[]>([]);

  const handleFilesChange = (files: string[]) => {
    setSelectedFiles(files);
    setFileStatuses(files.map((p: string) => ({ path: p, status: 'pending' })));
    setProgress(0);
    setProcessedCount(0);
  };

  const handleStartBatch = async () => {
    if (selectedFiles.length === 0) return;
    setIsProcessing(true);
    setProgress(0);
    setProcessedCount(0);

    const updatedStatuses = [...fileStatuses];

    for (let i = 0; i < selectedFiles.length; i++) {
      const fp = selectedFiles[i];
      const baseName = fp.replace(/\.[^/.]+$/, '');
      let action = '';
      let params: any = {};

      if (selectedTool === 'image_webp') {
        action = 'image:convert';
        params = { input_path: fp, output_path: `${baseName}_converted.webp`, format: 'WEBP', quality: 80 };
      } else if (selectedTool === 'image_png') {
        action = 'image:convert';
        params = { input_path: fp, output_path: `${baseName}_converted.png`, format: 'PNG' };
      } else if (selectedTool === 'image_compress') {
        action = 'image:compress';
        params = { input_path: fp, output_path: `${baseName}_compressed.jpg`, quality: 75 };
      } else if (selectedTool === 'image_rembg') {
        action = 'image:remove_bg';
        params = { input_path: fp, output_path: `${baseName}_nobg.png` };
      } else if (selectedTool === 'hash_sha256') {
        action = 'file:hashes';
        params = { input_path: fp };
      }

      try {
        const res = await (window as any).api.executeTask({ action, params });
        if (res.success) {
          updatedStatuses[i] = { path: fp, status: 'success' };
        } else {
          updatedStatuses[i] = { path: fp, status: 'failed', error: res.error };
        }
      } catch (e: any) {
        updatedStatuses[i] = { path: fp, status: 'failed', error: e.message };
      }

      setFileStatuses([...updatedStatuses]);
      setProcessedCount(i + 1);
      setProgress(Math.round(((i + 1) / selectedFiles.length) * 100));
    }

    setIsProcessing(false);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
          <Zap className="w-5 h-5 text-accent" />
          <span>{t('batch.title')}</span>
        </h1>
        <p className="text-secondary text-xs mt-1">
          {t('batch.subtitle')}
        </p>
      </div>

      {/* Drop Zone */}
      <FileDropZone
        files={selectedFiles}
        onFilesChange={handleFilesChange}
        multiple={true}
        title={t('common.choose_file')}
        subtitle="Kéo thả danh sách tệp tin cần áp dụng xử lý hàng loạt"
      />

      {/* Batch Options */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="w-full sm:w-80 space-y-1.5">
            <label className="text-xs text-muted block">Chọn thao tác xử lý:</label>
            <select
              value={selectedTool}
              onChange={(e) => setSelectedTool(e.target.value)}
              className="w-full bg-subtle border border-default rounded px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
            >
              <option value="image_webp">Chuyển đổi hình ảnh sang WebP (Chất lượng 80%)</option>
              <option value="image_png">Chuyển đổi hình ảnh sang PNG không nén</option>
              <option value="image_compress">Nén tối ưu dung lượng ảnh (JPEG 75%)</option>
              <option value="image_rembg">Tách nền thông minh AI (rembg)</option>
              <option value="hash_sha256">Tính toán mã băm SHA-256 toàn vẹn</option>
            </select>
          </div>

          <div className="pt-4 sm:pt-0">
            <Button
              variant="primary"
              onClick={handleStartBatch}
              disabled={isProcessing || selectedFiles.length === 0}
            >
              <Play className="w-3.5 h-3.5 mr-1.5" />
              <span>{isProcessing ? t('common.processing') : 'Bắt đầu xử lý hàng loạt'}</span>
            </Button>
          </div>
        </div>

        {/* Progress bar */}
        {selectedFiles.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-default">
            <div className="flex justify-between text-xs text-secondary">
              <span>Tiến độ xử lý hàng đợi:</span>
              <span className="font-mono font-medium text-primary">
                {processedCount} / {selectedFiles.length} ({progress}%)
              </span>
            </div>
            <div className="w-full h-2 bg-subtle rounded-full overflow-hidden border border-default">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Files queue status */}
        {fileStatuses.length > 0 && (
          <div className="max-h-60 overflow-y-auto border border-default rounded bg-subtle divide-y divide-default font-mono text-xs">
            {fileStatuses.map((item, idx) => (
              <div key={idx} className="p-2.5 flex justify-between items-center">
                <span className="text-secondary truncate max-w-[70%]">{item.path}</span>
                {item.status === 'success' && (
                  <Badge variant="success">Hoàn thành</Badge>
                )}
                {item.status === 'failed' && (
                  <Badge variant="error">{item.error || 'Thất bại'}</Badge>
                )}
                {item.status === 'pending' && (
                  <Badge variant="outline">Chờ lượt</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
