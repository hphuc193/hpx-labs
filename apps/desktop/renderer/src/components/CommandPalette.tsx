import React, { useState, useEffect } from 'react';
import { Search, X, ArrowRight, Grid, Zap, Sparkles } from 'lucide-react';
import { NavItem } from '../types';
import { useI18n } from '../contexts/I18nContext';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (screen: NavItem) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState<string>('');

  const commands = [
    { name: t('nav.home'), screen: 'home' as NavItem, cat: 'Navigate' },
    { name: t('nav.all'), screen: 'all' as NavItem, cat: 'Navigate' },
    { name: 'Image Editor Studio (Canvas, Layers, Watermark)', screen: 'image_studio' as NavItem, cat: 'Studio' },
    { name: t('image.tab_convert'), screen: 'image' as NavItem, cat: t('nav.image') },
    { name: t('image.tab_compress'), screen: 'image' as NavItem, cat: t('nav.image') },
    { name: t('image.tab_resize'), screen: 'image' as NavItem, cat: t('nav.image') },
    { name: t('image.tab_rembg'), screen: 'image' as NavItem, cat: t('nav.image') },
    { name: t('image.tab_eyedropper'), screen: 'image' as NavItem, cat: t('nav.image') },
    { name: t('pdf.tab_merge'), screen: 'pdf' as NavItem, cat: t('nav.pdf') },
    { name: t('pdf.tab_split'), screen: 'pdf' as NavItem, cat: t('nav.pdf') },
    { name: t('pdf.tab_img_to_pdf'), screen: 'pdf' as NavItem, cat: t('nav.pdf') },
    { name: t('media.tab_convert'), screen: 'media' as NavItem, cat: t('nav.media') },
    { name: t('media.tab_trim'), screen: 'media' as NavItem, cat: t('nav.media') },
    { name: t('media.tab_audio'), screen: 'media' as NavItem, cat: t('nav.media') },
    { name: 'Chuyển âm thanh thành văn bản (Speech to Text)', screen: 'audio' as NavItem, cat: t('nav.audio') },
    { name: 'Chuyển văn bản thành giọng nói (Text to Speech)', screen: 'audio' as NavItem, cat: t('nav.audio') },
    { name: 'Chuyển đổi & Trích xuất Âm thanh', screen: 'audio' as NavItem, cat: t('nav.audio') },
    { name: 'Cắt & Nối Âm thanh', screen: 'audio' as NavItem, cat: t('nav.audio') },
    { name: 'Tăng âm lượng & Lọc tạp âm (Audio Denoiser)', screen: 'audio' as NavItem, cat: t('nav.audio') },
    { name: t('file.tab_rename'), screen: 'file' as NavItem, cat: t('nav.file') },
    { name: t('file.tab_hash'), screen: 'file' as NavItem, cat: t('nav.file') },
    { name: t('file.tab_duplicate'), screen: 'file' as NavItem, cat: t('nav.file') },
    { name: t('dev.tab_json'), screen: 'dev' as NavItem, cat: t('nav.dev') },
    { name: t('dev.tab_jwt'), screen: 'dev' as NavItem, cat: t('nav.dev') },
    { name: t('dev.tab_qr'), screen: 'dev' as NavItem, cat: t('nav.dev') },
    { name: t('dev.tab_regex'), screen: 'dev' as NavItem, cat: t('nav.dev') },
    { name: t('dev.tab_markdown'), screen: 'dev' as NavItem, cat: t('nav.dev') },
    { name: t('nav.batch'), screen: 'batch' as NavItem, cat: 'Batch' },
    { name: t('nav.workflow'), screen: 'workflow' as NavItem, cat: 'Workflows' },
    { name: t('nav.history'), screen: 'history' as NavItem, cat: 'History' },
    { name: t('nav.settings'), screen: 'settings' as NavItem, cat: 'Settings' }
  ];

  const filtered = commands.filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase()) ||
    c.cat.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-20 p-4">
      <div className="w-full max-w-lg bg-surface border border-default rounded-xl shadow-2xl overflow-hidden divide-y divide-default animate-in fade-in zoom-in-95 duration-100">
        <div className="p-3 px-4 flex items-center gap-3">
          <Search className="w-4 h-4 text-muted shrink-0" />
          <input
            autoFocus
            type="text"
            placeholder={t('app.search_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-xs text-primary placeholder-muted outline-none"
          />
          <button
            onClick={onClose}
            className="p-1 rounded text-muted hover:text-primary hover:bg-surface-hover transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 ? (
            <p className="p-4 text-xs text-muted text-center">No matching tools found.</p>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={idx}
                onClick={() => {
                  onNavigate(item.screen);
                  onClose();
                }}
                className="px-3 py-2 rounded-lg hover:bg-surface-hover flex items-center justify-between text-xs text-secondary hover:text-primary cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-[10px] text-muted uppercase font-mono px-1.5 py-0.2 rounded bg-subtle border border-default">
                    {item.cat}
                  </span>
                  <span className="font-medium">{item.name}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-primary transition-opacity" />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
