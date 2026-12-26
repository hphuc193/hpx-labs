import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  FileType2,
  Grid,
  Image as ImageIcon,
  FileText,
  Video,
  Mic,
  FolderSync,
  Code2,
  Zap,
  Sparkles,
  Clock,
  Settings,
  Keyboard,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PanelTop
} from 'lucide-react';
import { NavItem } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { Logo } from './Logo';

interface SidebarProps {
  currentScreen: NavItem;
  onNavigate: (screen: NavItem) => void;
  onOpenShortcuts: () => void;
  activeTaskCount?: number;
}

export const NAV_ORDER: NavItem[] = ['home', 'all', 'image_studio', 'office', 'image', 'pdf', 'media', 'audio', 'file', 'dev', 'batch', 'workflow', 'notch', 'history', 'settings'];

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  onNavigate,
  onOpenShortcuts,
  activeTaskCount = 0
}) => {
  const { t } = useI18n();

  // Collapsed Sidebar State
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('hphuc_sidebar_collapsed') === 'true';
  });

  // Resizable Sidebar width state (default 230px, min 170px, max 360px)
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = localStorage.getItem('hphuc_sidebar_width');
    return saved ? Number(saved) : 230;
  });
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const resizeStartX = useRef<number>(0);
  const startWidth = useRef<number>(230);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('hphuc_sidebar_collapsed', String(next));
      return next;
    });
  };

  // Drag-to-resize listener
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing || isCollapsed) return;
      const deltaX = e.clientX - resizeStartX.current;
      const newWidth = Math.max(170, Math.min(360, startWidth.current + deltaX));
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        localStorage.setItem('hphuc_sidebar_width', String(sidebarWidth));
      }
    };

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, isCollapsed, sidebarWidth]);

  type NavEntry = { id: NavItem; labelKey: string; icon: any; badge?: string };
  const sections: { titleKey?: string; items: NavEntry[] }[] = [
    {
      items: [
        { id: 'home', labelKey: 'nav.home', icon: Home },
        { id: 'all', labelKey: 'nav.all', icon: Grid }
      ]
    },
    {
      titleKey: 'nav.section_studio',
      items: [{ id: 'image_studio', labelKey: 'nav.image_studio', icon: Layers, badge: 'Pro' }]
    },
    {
      titleKey: 'nav.section_tools',
      items: [
        { id: 'office', labelKey: 'nav.office', icon: FileType2 },
        { id: 'image', labelKey: 'nav.image', icon: ImageIcon },
        { id: 'pdf', labelKey: 'nav.pdf', icon: FileText },
        { id: 'media', labelKey: 'nav.media', icon: Video },
        { id: 'audio', labelKey: 'nav.audio', icon: Mic },
        { id: 'file', labelKey: 'nav.file', icon: FolderSync },
        { id: 'dev', labelKey: 'nav.dev', icon: Code2 }
      ]
    },
    {
      titleKey: 'nav.section_automation',
      items: [
        { id: 'batch', labelKey: 'nav.batch', icon: Zap },
        { id: 'workflow', labelKey: 'nav.workflow', icon: Sparkles },
        { id: 'notch', labelKey: 'nav.notch', icon: PanelTop }
      ]
    },
    {
      titleKey: 'nav.section_system',
      items: [
        { id: 'history', labelKey: 'nav.history', icon: Clock },
        { id: 'settings', labelKey: 'nav.settings', icon: Settings }
      ]
    }
  ];

  const currentWidth = isCollapsed ? 58 : sidebarWidth;

  return (
    <aside
      style={{ width: `${currentWidth}px` }}
      className="relative bg-subtle border-r border-default flex flex-col justify-between shrink-0 select-none transition-[width] duration-150 ease-out"
    >
      <div className={`${isCollapsed ? 'p-2' : 'p-3'} space-y-3 overflow-y-auto overflow-x-hidden`}>
        {/* HPX labs Brand header with Collapse/Expand Toggle */}
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2 py-1 border-b border-default pb-2.5">
            <div title="HPX labs Desktop Suite" className="flex items-center justify-center">
              <Logo size={24} />
            </div>
            <button
              onClick={toggleCollapse}
              className="p-1 rounded-md text-muted hover:text-primary hover:bg-surface-hover transition-colors"
              title={t('nav.expand')}
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-1.5 py-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <Logo size={24} />
              <div className="min-w-0 flex-1">
                <h1 className="font-bold text-primary text-sm tracking-tight leading-none truncate">
                  {t('app.name')}
                </h1>
                <p className="text-[10px] text-muted font-normal mt-0.5 tracking-wide uppercase">Desktop Suite</p>
              </div>
            </div>
            <button
              onClick={toggleCollapse}
              className="p-1 rounded-md text-muted hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
              title={t('nav.collapse')}
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation list */}
        <nav aria-label="Main" className="space-y-3">
          {sections.map((section, si) => (
            <div key={si} className="space-y-0.5">
              {section.titleKey && !isCollapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-disabled">
                  {t(section.titleKey)}
                </p>
              )}
              {section.titleKey && isCollapsed && <div className="mx-2 mb-1 border-t border-default" />}
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = currentScreen === item.id;
                const shortcutIdx = NAV_ORDER.indexOf(item.id);
                const showCount = item.id === 'history' && activeTaskCount > 0;
                return (
                  <button
                    key={item.id}
                    onClick={() => onNavigate(item.id)}
                    title={`${t(item.labelKey)}${shortcutIdx >= 0 && shortcutIdx < 9 ? `  (Ctrl+${shortcutIdx + 1})` : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative w-full flex items-center ${
                      isCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-1.5'
                    } rounded-md text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'bg-surface text-primary font-semibold border border-default shadow-xs'
                        : 'text-secondary hover:text-primary hover:bg-surface-hover border border-transparent'
                    }`}
                  >
                    <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5 truncate'}`}>
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary' : 'text-muted'}`} />
                      {!isCollapsed && <span className="truncate">{t(item.labelKey)}</span>}
                    </div>
                    {!isCollapsed && showCount && (
                      <span className="text-[9px] min-w-4 h-4 px-1 rounded-full bg-accent text-[var(--bg-canvas)] font-mono font-bold flex items-center justify-center">
                        {activeTaskCount}
                      </span>
                    )}
                    {isCollapsed && showCount && (
                      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-accent" />
                    )}
                    {!isCollapsed && !showCount && item.badge && (
                      <span className="text-[9px] px-1.5 rounded font-mono font-medium shrink-0 bg-surface-active text-muted border border-default">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Footer controls: Shortcuts & Offline Badge */}
      <div className={`${isCollapsed ? 'p-2' : 'p-3'} border-t border-default space-y-2`}>
        <button
          onClick={onOpenShortcuts}
          title={`${t('nav.shortcuts')} (Ctrl+/)`}
          className={`w-full flex items-center ${
            isCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-1.5'
          } rounded-md text-xs text-muted hover:text-primary hover:bg-surface-hover transition-colors cursor-pointer`}
        >
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2'}`}>
            <Keyboard className="w-4 h-4" />
            {!isCollapsed && <span className="text-[11px]">{t('nav.shortcuts')}</span>}
          </div>
          {!isCollapsed && (
            <kbd className="text-[9px] font-mono px-1 py-0.5 rounded bg-surface border border-default text-muted">
              Ctrl /
            </kbd>
          )}
        </button>

        <div
          title={t('app.offline_badge')}
          className={`${
            isCollapsed ? 'p-1.5 justify-center' : 'px-2.5 py-1.5'
          } rounded-md bg-surface border border-default flex items-center gap-2 text-muted text-[10px]`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          {!isCollapsed && <span className="truncate">{t('app.offline_badge')}</span>}
        </div>
      </div>

      {/* Drag-to-resize border handle on right edge (disabled when collapsed) */}
      {!isCollapsed && (
        <div
          onMouseDown={(e) => {
            setIsResizing(true);
            resizeStartX.current = e.clientX;
            startWidth.current = sidebarWidth;
          }}
          className={`absolute right-0 top-0 bottom-0 w-1.5 hover:w-2 bg-transparent hover:bg-border-strong cursor-col-resize transition-all z-20 ${
            isResizing ? 'bg-border-strong w-2' : ''
          }`}
          title={t('nav.resize')}
        />
      )}
    </aside>
  );
};
