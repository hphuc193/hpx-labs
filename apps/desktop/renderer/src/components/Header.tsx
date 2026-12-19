import React from 'react';
import { Search, Sun, Moon, Languages, Bell } from 'lucide-react';
import { NavItem, TaskRecord } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useI18n } from '../contexts/I18nContext';
import { Logo } from './Logo';

interface HeaderProps {
  currentScreen: NavItem;
  onOpenCommand: () => void;
  onNavigate: (screen: NavItem) => void;
  tasks: TaskRecord[];
}

export const Header: React.FC<HeaderProps> = ({
  currentScreen,
  onOpenCommand,
  onNavigate,
  tasks
}) => {
  const { theme, actualTheme, setTheme } = useTheme();
  const { language, setLanguage, t } = useI18n();

  const screenTitleKeys: Record<NavItem, string> = {
    home: 'nav.home',
    all: 'nav.all',
    image_studio: 'nav.image_studio',
    image: 'nav.image',
    pdf: 'nav.pdf',
    media: 'nav.media',
    audio: 'nav.audio',
    file: 'nav.file',
    dev: 'nav.dev',
    batch: 'nav.batch',
    workflow: 'nav.workflow',
    history: 'nav.history',
    settings: 'nav.settings'
  };

  const toggleTheme = () => {
    setTheme(actualTheme === 'dark' ? 'light' : 'dark');
  };

  const toggleLanguage = () => {
    setLanguage(language === 'vi' ? 'en' : 'vi');
  };

  return (
    <header className="h-12 border-b border-default bg-subtle px-4 flex items-center justify-between shrink-0 select-none transition-colors">
      {/* Left: Breadcrumbs */}
      <div className="flex items-center gap-2 text-xs">
        <Logo size={16} />
        <span className="text-muted font-medium">{t('app.name')}</span>
        <span className="text-muted">/</span>
        <span className="text-primary font-medium">{t(screenTitleKeys[currentScreen])}</span>
      </div>

      {/* Middle/Right: Quick Search & Global Switchers */}
      <div className="flex items-center gap-2">
        {/* Quick search input button */}
        <button
          onClick={onOpenCommand}
          className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-surface hover:bg-surface-hover border border-default text-xs text-muted hover:text-primary transition-colors cursor-pointer group"
        >
          <Search className="w-3.5 h-3.5 text-muted group-hover:text-primary" />
          <span className="hidden sm:inline text-[11px]">{t('app.search_placeholder')}</span>
          <kbd className="text-[9px] font-mono bg-subtle border border-default px-1 py-0.2 rounded text-muted">
            Ctrl+K
          </kbd>
        </button>

        {/* Theme quick toggle */}
        <button
          onClick={toggleTheme}
          title={`Theme: ${actualTheme === 'dark' ? 'Dark' : 'Light'}`}
          className="p-1.5 rounded-md text-muted hover:text-primary hover:bg-surface-hover border border-default transition-colors cursor-pointer"
        >
          {actualTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Language quick toggle */}
        <button
          onClick={toggleLanguage}
          title={`Language: ${language.toUpperCase()}`}
          className="px-2 py-1 rounded-md text-muted hover:text-primary hover:bg-surface-hover border border-default text-[11px] font-mono font-medium transition-colors cursor-pointer"
        >
          {language.toUpperCase()}
        </button>

        {/* Task notifications */}
        <button
          onClick={() => onNavigate('history')}
          title={t('nav.history')}
          className="relative p-1.5 rounded-md text-muted hover:text-primary hover:bg-surface-hover border border-default transition-colors cursor-pointer"
        >
          <Bell className="w-3.5 h-3.5" />
          {tasks.length > 0 && (
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-accent" />
          )}
        </button>
      </div>
    </header>
  );
};
