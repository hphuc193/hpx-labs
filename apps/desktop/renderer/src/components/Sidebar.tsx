import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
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
  PanelLeftOpen
} from 'lucide-react';
import { NavItem } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { Logo } from './Logo';

interface SidebarProps {
  currentScreen: NavItem;
  onNavigate: (screen: NavItem) => void;
  onOpenShortcuts: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  onNavigate,
  onOpenShortcuts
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

  const navItems: { id: NavItem; labelKey: string; icon: any; badge?: string; badgeColor?: string }[] = [
    { id: 'home', labelKey: 'nav.home', icon: Home },
    { id: 'all', labelKey: 'nav.all', icon: Grid },
    // Creative Studio
    { id: 'image_studio', labelKey: 'nav.image_studio', icon: Layers, badge: 'Pro', badgeColor: 'bg-primary text-black' },
    // Standard Tools
    { id: 'image', labelKey: 'nav.image', icon: ImageIcon },
    { id: 'pdf', labelKey: 'nav.pdf', icon: FileText },
    { id: 'media', labelKey: 'nav.media', icon: Video },
    { id: 'audio', labelKey: 'nav.audio', icon: Mic },
    { id: 'file', labelKey: 'nav.file', icon: FolderSync },
    { id: 'dev', labelKey: 'nav.dev', icon: Code2 },
    { id: 'batch', labelKey: 'nav.batch', icon: Zap },
    { id: 'workflow', labelKey: 'nav.workflow', icon: Sparkles, badge: 'Workflow' },
    { id: 'history', labelKey: 'nav.history', icon: Clock },
    { id: 'settings', labelKey: 'nav.settings', icon: Settings }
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
              title="Mở rộng thanh bên"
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
              title="Thu gọn thanh bên"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation list */}
        <nav className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                title={t(item.labelKey)}
                className={`w-full flex items-center ${
                  isCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-1.5'
                } rounded-md text-xs transition-all cursor-pointer ${
                  isActive
                    ? 'bg-surface text-primary font-semibold border border-default shadow-xs'
                    : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
              >
                <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5 truncate'}`}>
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary' : 'text-muted'}`} />
                  {!isCollapsed && <span className="truncate">{t(item.labelKey)}</span>}
                </div>
                {!isCollapsed && item.badge && (
                  <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-medium shrink-0 ${
                    item.badgeColor && !isActive
                      ? item.badgeColor
                      : isActive
                      ? 'bg-primary text-black'
                      : 'bg-surface-active text-muted border border-default'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer controls: Shortcuts & Offline Badge */}
      <div className={`${isCollapsed ? 'p-2' : 'p-3'} border-t border-default space-y-2`}>
        <button
          onClick={onOpenShortcuts}
          title="Phím tắt (Ctrl+?)"
          className={`w-full flex items-center ${
            isCollapsed ? 'justify-center p-2' : 'justify-between px-2.5 py-1.5'
          } rounded-md text-xs text-muted hover:text-primary hover:bg-surface-hover transition-colors cursor-pointer`}
        >
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2'}`}>
            <Keyboard className="w-4 h-4" />
            {!isCollapsed && <span className="text-[11px]">Phím tắt</span>}
          </div>
          {!isCollapsed && (
            <kbd className="text-[9px] font-mono px-1 py-0.5 rounded bg-surface border border-default text-muted">
              Ctrl+?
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
          title="Kéo để điều chỉnh chiều rộng menu"
        />
      )}
    </aside>
  );
};
