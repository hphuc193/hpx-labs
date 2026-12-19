import React, { useState } from 'react';
import {
  Sparkles,
  Layers,
  Play,
  ArrowRight,
  CheckCircle2,
  BookmarkCheck,
  Check
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { FileDropZone } from '../components/FileDropZone';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ResultCard } from '../components/ResultCard';

interface WorkflowStepItem {
  id: string;
  name: string;
  action: string;
  desc: string;
}

export const WorkflowsScreen: React.FC = () => {
  const { t } = useI18n();
  const [selectedPreset, setSelectedPreset] = useState<string>('ecommerce');
  const [workflowFiles, setWorkflowFiles] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [completedSteps, setCompletedSteps] = useState<number>(0);
  const [resultMessage, setResultMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const presets: Record<string, { title: string; desc: string; steps: WorkflowStepItem[] }> = {
    ecommerce: {
      title: 'Chuẩn bị ảnh sản phẩm TMĐT (E-commerce Prep)',
      desc: 'Tự động tách nền AI, thay đổi kích thước chuẩn 1000px và nén sang WebP.',
      steps: [
        { id: '1', name: 'Tách nền thông minh AI', action: 'image:remove_bg', desc: 'Xóa phông nền tự động' },
        { id: '2', name: 'Chuẩn hóa kích thước', action: 'image:edit', desc: 'Resize về 1000x1000 px (giữ tỷ lệ)' },
        { id: '3', name: 'Xuất WebP nén cao', action: 'image:convert', desc: 'Chuyển đổi sang WebP chất lượng 85%' }
      ]
    },
    social: {
      title: 'Tối ưu ảnh mạng xã hội & Watermark',
      desc: 'Tự động resize ảnh về 600px và gắn đóng dấu bản quyền góc phải.',
      steps: [
        { id: '1', name: 'Đổi kích thước Avatar', action: 'image:edit', desc: 'Resize về 600x600 px' },
        { id: '2', name: 'Đóng dấu bản quyền', action: 'image:edit', desc: 'Gắn watermark chìm góc ảnh' }
      ]
    },
    pdf_archive: {
      title: 'Lưu trữ tài liệu PDF tối ưu (PDF Archival)',
      desc: 'Tối ưu hóa các luồng tài liệu PDF phục vụ lưu trữ dung lượng thấp.',
      steps: [
        { id: '1', name: 'Nén luồng đối tượng PDF', action: 'pdf:compress', desc: 'Nén deflate streams' }
      ]
    }
  };

  const currentPreset = presets[selectedPreset];

  const handleExecuteWorkflow = async () => {
    if (workflowFiles.length === 0) return;
    setIsProcessing(true);
    setCompletedSteps(0);
    setResultMessage('');
    setErrorMessage('');

    try {
      for (const fp of workflowFiles) {
        let currentFile = fp;
        const baseName = fp.replace(/\.[^/.]+$/, '');

        if (selectedPreset === 'ecommerce') {
          // Step 1: Remove BG
          const step1Out = `${baseName}_step1_nobg.png`;
          await (window as any).api.executeTask({
            action: 'image:remove_bg',
            params: { input_path: currentFile, output_path: step1Out }
          });
          currentFile = step1Out;
          setCompletedSteps(1);

          // Step 2: Resize
          const step2Out = `${baseName}_step2_resized.png`;
          await (window as any).api.executeTask({
            action: 'image:edit',
            params: {
              input_path: currentFile,
              output_path: step2Out,
              options: { resize: { mode: 'pixels', width: 1000, height: 1000, preserve_aspect: true } }
            }
          });
          currentFile = step2Out;
          setCompletedSteps(2);

          // Step 3: Convert to WebP
          const step3Out = `${baseName}_final.webp`;
          await (window as any).api.executeTask({
            action: 'image:convert',
            params: { input_path: currentFile, output_path: step3Out, format: 'WEBP', quality: 85 }
          });
          setCompletedSteps(3);
        } else if (selectedPreset === 'social') {
          const out = `${baseName}_social.png`;
          await (window as any).api.executeTask({
            action: 'image:edit',
            params: {
              input_path: currentFile,
              output_path: out,
              options: {
                resize: { mode: 'pixels', width: 600, height: 600, preserve_aspect: true },
                watermark_text: '© HPhuc Toolkit'
              }
            }
          });
          setCompletedSteps(2);
        } else if (selectedPreset === 'pdf_archive') {
          const out = `${baseName}_archived.pdf`;
          await (window as any).api.executeTask({
            action: 'pdf:compress',
            params: { input_path: currentFile, output_path: out }
          });
          setCompletedSteps(1);
        }
      }

      setResultMessage(`Quy trình hoàn tất thành công cho ${workflowFiles.length} tệp tin!`);
    } catch (e: any) {
      setErrorMessage(`Lỗi quy trình: ${e.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-accent" />
          <span>{t('workflow.title')}</span>
        </h1>
        <p className="text-secondary text-xs mt-1">
          {t('workflow.subtitle')}
        </p>
      </div>

      {/* Preset selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {Object.entries(presets).map(([key, p]) => (
          <div
            key={key}
            onClick={() => {
              setSelectedPreset(key);
              setResultMessage('');
              setErrorMessage('');
            }}
            className={`p-4 rounded-lg border transition-all cursor-pointer ${
              selectedPreset === key
                ? 'bg-subtle border-primary'
                : 'bg-surface border-default hover:border-strong'
            }`}
          >
            <div className="flex items-center gap-2 font-medium text-xs text-primary">
              <BookmarkCheck className={`w-4 h-4 ${selectedPreset === key ? 'text-accent' : 'text-muted'}`} />
              <span className="truncate">{p.title}</span>
            </div>
            <p className="text-[11px] text-muted mt-2 line-clamp-2">{p.desc}</p>
          </div>
        ))}
      </div>

      {/* File Dropzone */}
      <FileDropZone
        files={workflowFiles}
        onFilesChange={(files) => {
          setWorkflowFiles(files);
          setResultMessage('');
          setErrorMessage('');
        }}
        multiple={true}
        title={t('common.choose_file')}
        subtitle="Chọn các tệp cần đưa vào dây chuyền quy trình"
      />

      {/* Workflow Steps Preview */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-xs font-medium text-primary">Các bước thực thi tuần tự trong quy trình:</h3>
          <Badge variant="outline">{currentPreset.steps.length} bước</Badge>
        </div>

        <div className="space-y-2">
          {currentPreset.steps.map((st, i) => (
            <div key={st.id} className="flex items-center gap-3 p-3 bg-subtle rounded border border-default">
              <div className="w-6 h-6 rounded-full bg-surface text-primary font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-default">
                {i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-xs text-primary">{st.name}</p>
                <p className="text-[11px] text-muted truncate">{st.desc}</p>
              </div>
              {completedSteps > i && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
            </div>
          ))}
        </div>

        <div className="pt-2 flex justify-end">
          <Button
            variant="primary"
            onClick={handleExecuteWorkflow}
            disabled={isProcessing || workflowFiles.length === 0}
          >
            <Play className="w-3.5 h-3.5 mr-1.5" />
            <span>{isProcessing ? t('common.processing') : 'Chạy quy trình tự động'}</span>
          </Button>
        </div>

        {resultMessage && <ResultCard success={true} message={resultMessage} />}
        {errorMessage && <ResultCard success={false} error={errorMessage} />}
      </div>
    </div>
  );
};
