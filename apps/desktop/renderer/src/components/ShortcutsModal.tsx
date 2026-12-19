import React from 'react';
import { X, Command, Keyboard } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  const { t } = useI18n();

  if (!isOpen) return null;

  const shortcuts = [
    { key: 'Ctrl + K', desc: 'Mở Bảng lệnh Command Palette / Tìm kiếm công cụ' },
    { key: 'Ctrl + ,', desc: 'Mở Cài đặt Ứng dụng' },
    { key: 'Ctrl + H', desc: 'Xem Lịch sử Tác vụ' },
    { key: 'Ctrl + Z / Y', desc: 'Hoàn tác (Undo) / Làm lại (Redo) chỉnh sửa ảnh' },
    { key: 'Space + Drag', desc: 'Bàn tay kéo Canvas tự do (Pan) mượt mà' },
    { key: 'Ctrl + Wheel', desc: 'Phóng to / thu nhỏ tập trung tại vị trí con trỏ chuột' },
    { key: 'V / H / C / B / T / I', desc: 'Image Studio: Phím tắt công cụ (Move, Pan, Crop, Brush, Text, Eyedropper)' },
    { key: '0 / 1', desc: 'Canvas: Phím 0 = Vừa màn hình (Fit), Phím 1 = 100%' },
    { key: 'Mũi tên ↑↓←→', desc: 'Dịch chuyển đối tượng 1px (Shift + Mũi tên: 10px)' },
    { key: 'Delete / Backspace', desc: 'Xóa lớp hoặc đối tượng đang chọn' },
    { key: 'Escape', desc: 'Đóng cửa sổ / hộp thoại hiện tại' }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface border border-default rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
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
              <kbd className="px-2 py-1 rounded bg-subtle border border-default font-mono text-[11px] text-primary font-semibold shadow-xs">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
