import React from 'react';
import { X, Command, Keyboard } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  const { t, language } = useI18n();
  const vi = language === 'vi';

  if (!isOpen) return null;

  const shortcuts = [
    { key: 'Ctrl + K', desc: vi ? 'Mở Bảng lệnh Command Palette / Tìm kiếm công cụ' : 'Open the command palette and search tools' },
    { key: 'Ctrl + 1 ... 9', desc: vi ? 'Mở nhanh 9 mục đầu trong thanh bên' : 'Open the first 9 sidebar items' },
    { key: 'Ctrl + ,', desc: vi ? 'Mở Cài đặt Ứng dụng' : 'Open settings' },
    { key: 'Ctrl + H', desc: vi ? 'Xem Lịch sử Tác vụ' : 'Open activity history' },
    { key: 'Ctrl + Z / Y', desc: vi ? 'Hoàn tác (Undo) / Làm lại (Redo) chỉnh sửa ảnh' : 'Undo / redo image edits' },
    { key: 'Space + Drag', desc: vi ? 'Bàn tay kéo Canvas tự do (Pan) mượt mà' : 'Pan the canvas' },
    { key: 'Ctrl + Wheel', desc: vi ? 'Phóng to / thu nhỏ tập trung tại vị trí con trỏ chuột' : 'Zoom at the pointer' },
    { key: 'V / H / C / B / T / I', desc: vi ? 'Image Studio: Phím tắt công cụ (Move, Pan, Crop, Brush, Text, Eyedropper)' : 'Image Studio tools: move, pan, crop, brush, text, eyedropper' },
    { key: '0 / 1', desc: vi ? 'Canvas: Phím 0 = Vừa màn hình (Fit), Phím 1 = 100%' : 'Canvas: 0 fits the screen, 1 shows 100%' },
    { key: '↑ ↓ ← →', desc: vi ? 'Dịch chuyển đối tượng 1px (Shift + Mũi tên: 10px)' : 'Move the object 1px (10px with Shift)' },
    { key: 'Delete / Backspace', desc: vi ? 'Xóa lớp hoặc đối tượng đang chọn' : 'Delete the selected layer or object' },
    { key: 'Escape', desc: vi ? 'Đóng cửa sổ / hộp thoại hiện tại' : 'Close the current dialog' }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-surface border border-default rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
        <div className="p-4 border-b border-default flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Keyboard className="w-4 h-4 text-secondary" />
            <span>{t('settings.shortcuts_title')}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-muted hover:text-primary hover:bg-surface-hover transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 divide-y divide-subtle">
          {shortcuts.map((s, i) => (
            <div key={i} className="py-2.5 flex items-center justify-between text-xs">
              <span className="text-secondary">{s.desc}</span>
              <kbd className="whitespace-nowrap shrink-0 ml-3 px-2 py-1 rounded bg-subtle border border-default font-mono text-[11px] text-primary font-semibold shadow-xs">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
