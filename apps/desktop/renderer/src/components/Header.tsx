import React from 'react';
import { Search, Sun, Moon, ChevronRight } from 'lucide-react';
import { NavItem } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useI18n } from '../contexts/I18nContext';
import { Logo } from './Logo';
import { TaskCenter } from './TaskCenter';
import { UpdateButton } from './UpdateButton';

interface HeaderProps {
  currentScreen: NavItem;
  onOpenCommand: () => void;
  onNavigate: (screen: NavItem) => void;
}

export const SCREEN_TITLE_KEYS: Record<NavItem, string> = {
  home: 'nav.home',
  all: 'nav.all',
  image_studio: 'nav.image_studio',
  office: 'nav.office',
  image: 'nav.image',
  pdf: 'nav.pdf',
  media: 'nav.media',
  audio: 'nav.audio',
  file: 'nav.file',
  dev: 'nav.dev',
  batch: 'nav.batch',
  workflow: 'nav.workflow',
  notch: 'nav.notch',
  history: 'nav.history',
  settings: 'nav.settings'
};

export const Header: React.FC<HeaderProps> = ({ currentScreen, onOpenCommand, onNavigate }) => {
  const { actualTheme, setTheme } = useTheme();
  const { language, setLanguage, t } = useI18n();

  return (
    <header className="h-12 border-b border-default bg-subtle px-4 flex items-center justify-between shrink-0 select-none transition-colors">
      {/* Left: Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-1.5 text-muted hover:text-primary font-medium cursor-pointer rounded px-1"
        >
          <Logo size={16} />
          <span>{t('app.name')}</span>
        </button>
        {currentScreen !== 'home' && (
          <>
            <ChevronRight className="w-3 h-3 text-muted shrink-0" />
            <span className="text-primary font-medium truncate">{t(SCREEN_TITLE_KEYS[currentScreen])}</span>
          </>
        )}
      </nav>

      {/* Right: Quick Search & Global Switchers */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onOpenCommand}
          className="flex items-center gap-2 h-7 px-2.5 rounded-md bg-surface hover:bg-surface-hover border border-default text-xs text-muted hover:text-primary transition-colors cursor-pointer group w-56 justify-between"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-muted group-hover:text-primary" />
            <span className="hidden sm:inline text-[11px]">{t('app.search_short')}</span>
          </span>
          <kbd className="text-[9px] font-mono bg-subtle border border-default px-1 rounded text-muted">Ctrl K</kbd>
        </button>

        <UpdateButton />
        <TaskCenter />

        <button
          onClick={() => setTheme(actualTheme === 'dark' ? 'light' : 'dark')}
          title={actualTheme === 'dark' ? t('settings.theme_light') : t('settings.theme_dark')}
          aria-label="Toggle theme"
          className="h-7 w-7 flex items-center justify-center rounded-md text-muted hover:text-primary hover:bg-surface-hover border border-default transition-colors cursor-pointer"
        >
          {actualTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={() => setLanguage(language === 'vi' ? 'en' : 'vi')}
          title={`Language: ${language.toUpperCase()}`}
          aria-label="Toggle language"
          className="h-7 px-2 rounded-md text-muted hover:text-primary hover:bg-surface-hover border border-default text-[11px] font-mono font-medium transition-colors cursor-pointer"
        >
          {language.toUpperCase()}
        </button>
      </div>
    </header>
  );
};
