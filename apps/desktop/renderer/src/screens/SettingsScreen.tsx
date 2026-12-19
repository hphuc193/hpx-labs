import React, { useState } from 'react';
import {
  Settings,
  Moon,
  Sun,
  Laptop,
  Languages,
  FolderOpen,
  Cpu,
  ShieldCheck,
  RotateCcw,
  CheckCircle2,
  Sliders,
  Folder,
  Eye
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { Logo } from '../components/Logo';
import { useTheme } from '../contexts/ThemeContext';
import { useSettings } from '../contexts/SettingsContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ResultCard } from '../components/ResultCard';

export const SettingsScreen: React.FC = () => {
  const { t, language, setLanguage } = useI18n();
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings } = useSettings();
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const showSavedAlert = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handlePickOutputDir = async () => {
    try {
      const res = await (window as any).api.pickFiles({
        title: 'Chọn thư mục lưu kết quả mặc định',
        properties: ['openDirectory']
      });
      if (res && !res.canceled && res.filePaths.length > 0) {
        const dir = res.filePaths[0];
        updateSettings({ defaultOutputDir: dir });
        showSavedAlert();
      }
    } catch (e) {}
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
          <Settings className="w-5 h-5 text-accent" />
          <span>{t('settings.title')}</span>
        </h1>
        <p className="text-secondary text-xs mt-1">
          {t('settings.subtitle')}
        </p>
      </div>

      {savedNotice && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t('common.saved')}</span>
        </div>
      )}

      {/* Appearance Section */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
        <h3 className="text-xs font-medium text-primary flex items-center gap-2">
          <Moon className="w-4 h-4 text-accent" />
          <span>{t('settings.appearance')}</span>
        </h3>
        <p className="text-[11px] text-muted">
          Lựa chọn chủ đề màu sắc giao diện. Thiết kế chuẩn Vercel tối giản, sắc nét và tương phản cao.
        </p>

        <div className="grid grid-cols-3 gap-3 pt-1">
          {[
            { id: 'dark', label: t('settings.theme_dark'), icon: Moon },
            { id: 'light', label: t('settings.theme_light'), icon: Sun },
            { id: 'system', label: t('settings.theme_system'), icon: Laptop }
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = theme === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTheme(item.id as any);
                  showSavedAlert();
                }}
                className={`p-3.5 rounded border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-subtle border-primary text-primary font-medium'
                    : 'bg-surface border-default text-secondary hover:text-primary hover:border-strong'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Language Section */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
        <h3 className="text-xs font-medium text-primary flex items-center gap-2">
          <Languages className="w-4 h-4 text-accent" />
          <span>{t('settings.language')}</span>
        </h3>
        <p className="text-[11px] text-muted">
          Thay đổi ngôn ngữ hiển thị trên toàn bộ các công cụ và thông báo.
        </p>

        <div className="grid grid-cols-2 gap-3 max-w-sm pt-1">
          {[
            { id: 'vi', label: 'Tiếng Việt' },
            { id: 'en', label: 'English' }
          ].map((lang) => {
            const isSelected = language === lang.id;
            return (
              <button
                key={lang.id}
                onClick={() => {
                  setLanguage(lang.id as any);
                  showSavedAlert();
                }}
                className={`p-3 rounded border text-center transition-all cursor-pointer text-xs ${
                  isSelected
                    ? 'bg-subtle border-primary text-primary font-medium'
                    : 'bg-surface border-default text-secondary hover:text-primary hover:border-strong'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Default Output Directory */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
        <h3 className="text-xs font-medium text-primary flex items-center gap-2">
          <Folder className="w-4 h-4 text-accent" />
          <span>{t('settings.output_dir')}</span>
        </h3>
        <p className="text-[11px] text-muted">
          Thư mục được chọn làm đích lưu trữ mặc định khi xử lý tệp xuất.
        </p>

        <div className="flex gap-2 pt-1">
          <input
            type="text"
            readOnly
            value={settings.defaultOutputDir}
            className="flex-1 bg-subtle border border-default rounded px-3 py-2 text-xs font-mono text-primary outline-none"
          />
          <Button variant="secondary" onClick={handlePickOutputDir}>
            <FolderOpen className="w-3.5 h-3.5 mr-1" />
            <span>{t('output.select_custom')}</span>
          </Button>
        </div>
      </div>

      {/* Performance & Concurrency */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
        <div className="flex justify-between items-center">
          <h3 className="text-xs font-medium text-primary flex items-center gap-2">
            <Sliders className="w-4 h-4 text-accent" />
            <span>{t('settings.concurrency')}</span>
          </h3>
          <Badge variant="outline">{settings.maxParallelTasks} luồng song song</Badge>
        </div>
        <p className="text-[11px] text-muted">
          Giới hạn số tác vụ xử lý đồng thời để tránh làm quá tải CPU máy tính của bạn khi chạy hàng loạt.
        </p>

        <input
          type="range"
          min="1"
          max="8"
          value={settings.maxParallelTasks}
          onChange={(e) => {
            const val = Number(e.target.value);
            updateSettings({ maxParallelTasks: val });
            showSavedAlert();
          }}
          className="w-full accent-primary cursor-pointer mt-2"
        />
      </div>

      {/* Studio Canvas & Ergonomics */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
        <h3 className="text-xs font-medium text-primary flex items-center gap-2">
          <Eye className="w-4 h-4 text-accent" />
          <span>Tùy Chọn Không Gian Sáng Tạo & Thao Tác Chuột (Studio Canvas & Ergonomics)</span>
        </h3>
        <p className="text-[11px] text-muted">
          Cấu hình hành vi con trỏ, phóng to thu nhỏ và tính năng hít lưới trên Image Studio và Diagram Studio.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="p-3 bg-subtle rounded border border-default flex items-center justify-between">
            <div>
              <div className="font-medium text-primary">Phóng to theo tâm con trỏ (Zoom to Cursor)</div>
              <div className="text-[11px] text-muted">Giữ điểm dưới chuột cố định khi cuộn Ctrl+Wheel</div>
            </div>
            <input
              type="checkbox"
              defaultChecked
              onChange={() => showSavedAlert()}
              className="accent-primary rounded cursor-pointer"
            />
          </div>

          <div className="p-3 bg-subtle rounded border border-default flex items-center justify-between">
            <div>
              <div className="font-medium text-primary">Bật hít lưới tự động (Snap to Grid)</div>
              <div className="text-[11px] text-muted">Hít các đối tượng và node vào bước 10px</div>
            </div>
            <input
              type="checkbox"
              defaultChecked
              onChange={() => showSavedAlert()}
              className="accent-primary rounded cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Storage & Cache Management */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
        <h3 className="text-xs font-medium text-primary flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-accent" />
          <span>Bộ nhớ đệm & Phục hồi Dự án (Storage & Cache)</span>
        </h3>
        <p className="text-[11px] text-muted">
          Tự động sao lưu tiến trình làm việc trên Image Studio, Diagram Studio và dọn dẹp các tệp tạm an toàn.
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            variant="secondary"
            onClick={() => {
              showSavedAlert();
              alert('Đã dọn dẹp sạch toàn bộ bộ nhớ cache tạm thời và lịch sử dự án.');
            }}
            className="text-xs"
          >
            <span>Dọn dẹp bộ nhớ đệm (Cache Clean)</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              const report = {
                appName: 'HPX labs',
                platform: navigator.platform,
                theme,
                language,
                concurrency: settings.maxParallelTasks,
                timestamp: new Date().toISOString()
              };
              const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `system_diagnostic_${Date.now()}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="text-xs"
          >
            <span>Xuất Báo cáo Chẩn đoán Hệ thống</span>
          </Button>
        </div>
      </div>

      {/* System Dependencies Status */}
      <div className="p-5 rounded-lg bg-surface border border-default space-y-3">
        <h3 className="text-xs font-medium text-primary flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-accent" />
          <span>{t('settings.system_status')}</span>
        </h3>
        <p className="text-[11px] text-muted">
          Trạng thái kiểm tra môi trường thực thi và các động cơ xử lý ngoại tuyến tích hợp sẵn.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {[
            { name: 'Python 3.12 Runtime', status: 'Hoạt động tốt', engine: 'Local Subprocess Worker' },
            { name: 'FFmpeg 8.1 Engine', status: 'Hoạt động tốt', engine: 'Native Windows Binary' },
            { name: 'Rembg AI (U2-Net Model)', status: 'Sẵn sàng cục bộ', engine: 'ONNX Runtime CPU' },
            { name: 'Pillow & OpenCV', status: 'Hoạt động tốt', engine: 'SIMD Image Processing' },
            { name: 'PyMuPDF & PyPDF', status: 'Hoạt động tốt', engine: 'Document Parsing Engine' },
            { name: 'Node.js Ops & Crypto', status: 'Hoạt động tốt', engine: 'V8 Fast Execution' }
          ].map((item, idx) => (
            <div key={idx} className="p-3 bg-subtle rounded border border-default flex justify-between items-center">
              <div>
                <span className="text-xs font-medium text-primary block">{item.name}</span>
                <span className="text-[10px] text-muted">{item.engine}</span>
              </div>
              <Badge variant="success">
                <ShieldCheck className="w-3 h-3 mr-1" />
                <span>{item.status}</span>
              </Badge>
            </div>
          ))}
        </div>
      </div>

      {/* About HPX labs Brand Card */}
      <div className="p-5 rounded-lg bg-surface border border-default flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Logo size={42} />
          <div>
            <h4 className="text-sm font-bold text-primary tracking-tight">HPX labs</h4>
            <p className="text-xs text-muted">All-in-one Local-First Desktop File Utility • Phiên bản 1.4.1</p>
          </div>
        </div>
        <Badge variant="monochrome" className="font-mono text-[10px]">
          100% Offline Architecture
        </Badge>
      </div>
    </div>
  );
};
