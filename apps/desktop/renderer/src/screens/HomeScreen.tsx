import React, { useState } from 'react';
import {
  Sparkles,
  Image as ImageIcon,
  FileText,
  Video,
  Mic,
  FolderSync,
  Code2,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
  Zap,
  HardDrive
} from 'lucide-react';
import { NavItem, TaskRecord } from '../types';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { useI18n } from '../contexts/I18nContext';
import { Logo } from '../components/Logo';

interface HomeScreenProps {
  onNavigate: (screen: NavItem) => void;
  recentTasks: TaskRecord[];
  onReveal: (path: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigate,
  recentTasks,
  onReveal
}) => {
  const { t } = useI18n();
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const ext = files[0].name.split('.').pop()?.toLowerCase();
      if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico', 'tiff'].includes(ext || '')) {
        onNavigate('image');
      } else if (ext === 'pdf') {
        onNavigate('pdf');
      } else if (['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg'].includes(ext || '')) {
        onNavigate('audio');
      } else if (['mp4', 'mkv', 'webm', 'mov', 'avi'].includes(ext || '')) {
        onNavigate('media');
      } else {
        onNavigate('file');
      }
    }
  };

  const categories = [
    { id: 'image' as NavItem, title: t('nav.image'), desc: 'Convert, compress, resize, crop, eyedropper, EXIF, AI background removal', icon: ImageIcon },
    { id: 'pdf' as NavItem, title: t('nav.pdf'), desc: 'Merge, split page ranges, compress, images to PDF, encrypt, extract text', icon: FileText },
    { id: 'media' as NavItem, title: t('nav.media'), desc: 'FFmpeg convert, CRF compression, trim timelines, extract audio, create GIFs', icon: Video },
    { id: 'audio' as NavItem, title: t('nav.audio'), desc: 'Speech-to-Text transcribe, natural TTS, convert, denoise, and trim audio', icon: Mic },
    { id: 'file' as NavItem, title: t('nav.file'), desc: 'Batch rename preview, secure ZIP extraction, SHA-256 hashes, duplicate finder', icon: FolderSync },
    { id: 'dev' as NavItem, title: t('nav.dev'), desc: 'JSON Studio, YAML, CSV, SQL, JWT, Regex sandbox, Markdown preview, QR Code', icon: Code2 },
    { id: 'batch' as NavItem, title: t('nav.batch'), desc: 'Apply batch conversion, compression or hashing across hundreds of files', icon: Zap }
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* HPX labs Hero Banner - Ultra-Clean Monochrome Design */}
      <div className="p-6 rounded-2xl bg-surface border border-default shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-subtle border border-default shadow-xs flex items-center justify-center shrink-0 aspect-square">
            <Logo size={36} />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
                HPX labs
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-subtle border border-default text-[10px] font-mono text-muted font-medium">
                v1.4.1
              </span>
            </div>
            <p className="text-secondary text-xs sm:text-sm font-medium leading-snug">
              {t('home.hero_line1')}
            </p>
            <p className="text-muted text-[11px] sm:text-xs leading-snug">
              {t('home.hero_line2')}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto">
          <Button
            variant="primary"
            size="md"
            onClick={() => onNavigate('batch')}
            icon={<Zap className="w-3.5 h-3.5" />}
            className="flex-1 sm:flex-none justify-center font-semibold"
          >
            {t('home.quick_batch')}
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={() => onNavigate('workflow')}
            icon={<Sparkles className="w-3.5 h-3.5" />}
            className="flex-1 sm:flex-none justify-center border-default text-primary hover:bg-surface-hover"
          >
            {t('home.quick_workflow')}
          </Button>
        </div>
      </div>

      {/* Quick Drag & Drop Target */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`border border-dashed rounded-xl p-8 text-center transition-all select-none ${
          dragOver
            ? 'border-primary bg-surface-hover scale-[1.005]'
            : 'border-default hover:border-hover bg-subtle'
        }`}
      >
        <div className="max-w-md mx-auto space-y-2.5">
          <div className="w-10 h-10 rounded-lg bg-surface border border-default flex items-center justify-center mx-auto text-secondary">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-primary">
              {t('dropzone.title')}
            </h3>
            <p className="text-[11px] text-muted mt-0.5">
              {t('dropzone.subtitle')}
            </p>
          </div>
          <div className="flex justify-center gap-2 pt-1">
            <Button size="sm" variant="outline" onClick={() => onNavigate('image')}>
              {t('nav.image')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate('pdf')}>
              {t('nav.pdf')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate('media')}>
              {t('nav.media')}
            </Button>
          </div>
        </div>
      </div>

      {/* Tool Categories Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-muted uppercase tracking-wider">
            {t('home.categories_title')}
          </h2>
          <button
            onClick={() => onNavigate('all')}
            className="text-xs text-primary hover:text-muted flex items-center gap-1 font-medium cursor-pointer"
          >
            <span>{t('action.view_all')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.id}
                onClick={() => onNavigate(cat.id)}
                className="group p-4 rounded-xl bg-surface hover:bg-surface-hover border border-default hover:border-hover transition-all cursor-pointer flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-subtle border border-default flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-primary">
                      {cat.title}
                    </h3>
                    <p className="text-[11px] text-muted line-clamp-2 mt-1 leading-relaxed">
                      {cat.desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[11px] text-secondary group-hover:text-primary pt-2 border-t border-subtle">
                  <span>Open workspace</span>
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Tasks */}
      {recentTasks.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-muted uppercase tracking-wider">
              {t('home.recent_tasks')}
            </h2>
            <button
              onClick={() => onNavigate('history')}
              className="text-xs text-primary hover:text-muted font-medium cursor-pointer"
            >
              {t('action.view_all')}
            </button>
          </div>

          <div className="bg-surface rounded-xl border border-default divide-y divide-subtle overflow-hidden">
            {recentTasks.slice(0, 4).map((task) => (
              <div key={task.id} className="p-3 px-4 flex items-center justify-between gap-3 text-xs hover:bg-surface-hover transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  {task.status === 'succeeded' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : task.status === 'failed' ? (
                    <span className="w-4 h-4 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center text-[10px] font-bold shrink-0">!</span>
                  ) : (
                    <div className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-primary truncate font-medium">{task.action}</p>
                    <p className="text-[11px] text-muted">
                      {new Date(task.startTime).toLocaleTimeString()} • {task.durationMs ? `${task.durationMs}ms` : 'Running...'}
                    </p>
                  </div>
                </div>

                {task.outputFiles && task.outputFiles.length > 0 && (
                  <Button size="sm" variant="outline" onClick={() => onReveal(task.outputFiles![0])}>
                    {t('action.open_folder')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
